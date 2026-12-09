using System.Net;
using System.Text;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Exceptions;
using CineRent.Infrastructure.Persistence;
using CineRent.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace CineRent.Tests.Infrastructure;

[TestFixture]
public class TmdbAndPlaybackTests
{
    private sealed class StubHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _responder;

        public StubHandler(Func<HttpRequestMessage, HttpResponseMessage> responder)
        {
            _responder = responder;
        }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            return Task.FromResult(_responder(request));
        }
    }

    private sealed class DummyStorage : IMediaStorage
    {
        public string? ResolveVideoPhysicalPath(string videoAssetKey) => null;
    }

    [Test]
    public async Task TmdbSearch_FiltersOutPersonResultsAndParsesReleaseDate()
    {
        var handler = new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(
                """
                {
                  "results": [
                    { "id": 10, "media_type": "person", "name": "Christopher Nolan" },
                    { "id": 157336, "media_type": "movie", "title": "Интерстеллар", "release_date": "2014-11-05", "vote_average": 8.4, "poster_path": "/p1.jpg" },
                    { "id": 1399, "media_type": "tv", "name": "Игра престолов", "first_air_date": "2011-04-17", "vote_average": 8.5, "poster_path": "/p2.jpg" }
                  ]
                }
                """,
                Encoding.UTF8,
                "application/json")
        });

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Tmdb:ReadAccessToken"] = "test-token",
                ["Tmdb:ImageBaseUrl"] = "https://image.tmdb.org/t/p"
            })
            .Build();

        using var http = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var svc = new TmdbCatalogService(http, cache, config, NullLogger<TmdbCatalogService>.Instance);

        var items = await svc.SearchAsync("интерстеллар");

        Assert.That(items, Has.Count.EqualTo(2));
        Assert.That(items.Any(i => i.MediaType == "person"), Is.False);
        Assert.That(items[0].TmdbId, Is.EqualTo(157336));
        Assert.That(items[0].ReleaseDate, Is.EqualTo(new DateOnly(2014, 11, 5)));
        Assert.That(items[1].MediaType, Is.EqualTo("tv"));
    }

    [Test]
    public async Task TmdbDetails_FallsBackToEnglishOverviewWhenRussianIsEmpty()
    {
        var handler = new StubHandler(req =>
        {
            string url = req.RequestUri?.ToString() ?? "";
            string body = url.Contains("language=en-US")
                ? """{ "id": 1399, "name": "Game of Thrones", "overview": "English fallback summary.", "first_air_date": "2011-04-17" }"""
                : """{ "id": 1399, "name": "Игра престолов", "overview": "", "first_air_date": "2011-04-17", "number_of_seasons": 8, "episode_run_time": [55], "vote_average": 8.5, "credits": { "cast": [], "crew": [] }, "external_ids": { "imdb_id": "tt0944947" }, "genres": [] }""";

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json")
            };
        });

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Tmdb:ReadAccessToken"] = "test-token"
            })
            .Build();

        using var http = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var svc = new TmdbCatalogService(http, cache, config, NullLogger<TmdbCatalogService>.Instance);

        var details = await svc.GetDetailsAsync(1399, "tv");

        Assert.That(details, Is.Not.Null);
        Assert.That(details!.Overview, Is.EqualTo("English fallback summary."));
        Assert.That(details.SeasonsCount, Is.EqualTo(8));
        Assert.That(details.ImdbId, Is.EqualTo("tt0944947"));
    }

    [Test]
    public async Task PlaybackSources_BuildsConfiguredUrlsForMovieAndTvAndBlocksUnauthorizedUsers()
    {
        string dbPath = Path.Combine(Path.GetTempPath(), $"cinerent-playback-{Guid.NewGuid():N}.db");
        try
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseSqlite($"Data Source={dbPath}")
                .Options;

            await using var db = new AppDbContext(options);
            await db.Database.EnsureCreatedAsync();

            var user = new User { Email = "viewer@test.local", PasswordHash = "x", DisplayName = "Viewer" };
            var series = new Movie
            {
                Title = "Severance",
                Slug = "severance",
                Description = "Sci-fi thriller series.",
                Director = "Ben Stiller",
                ReleaseYear = 2022,
                DurationMinutes = 50,
                TmdbId = 95396,
                MediaType = "tv",
                SeasonsCount = 2,
                RentalPrice = 199m,
                PurchasePrice = 499m
            };

            var order = new Order
            {
                UserId = user.Id,
                MovieId = series.Id,
                TotalAmount = 199m
            };

            db.Users.Add(user);
            db.Movies.Add(series);
            db.Orders.Add(order);
            db.RentalEntitlements.Add(new RentalEntitlement
            {
                UserId = user.Id,
                MovieId = series.Id,
                OrderId = order.Id,
                IsPermanent = false,
                GrantedAtUtc = DateTimeOffset.UtcNow,
                ExpiresAtUtc = DateTimeOffset.UtcNow.AddHours(24)
            });
            await db.SaveChangesAsync();

            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Playback:VidSrcBaseUrl"] = "https://vidsrc.example/embed",
                    ["Playback:SuperEmbedBaseUrl"] = "https://super.example"
                })
                .Build();

            var playback = new PlaybackService(db, new DummyStorage(), config);

            var sources = await playback.GetPlaybackSourcesAsync(user.Id, series.Id, season: 2, episode: 3);
            Assert.That(sources.VidSrcUrl, Is.EqualTo("https://vidsrc.example/embed/tv/95396/2-3"));
            Assert.That(sources.SuperEmbedUrl, Is.EqualTo("https://super.example/directstream.php?video_id=95396&tmdb=1&s=2&e=3"));
            Assert.That(sources.IsExternalDemo, Is.True);

            Assert.ThrowsAsync<ForbiddenException>(() =>
                playback.GetPlaybackSourcesAsync(Guid.NewGuid(), series.Id));
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
            {
                File.Delete(dbPath);
            }
        }
    }
}
