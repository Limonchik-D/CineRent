using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using CineRent.Application.DTOs;
using CineRent.Domain.Enums;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace CineRent.Tests.Api;

[TestFixture]
public class ApiIntegrationTests
{
    private string _tempDbPath = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;
    private JsonSerializerOptions _jsonOptions = null!;

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        _tempDbPath = Path.Combine(Path.GetTempPath(), $"cinerent-test-{Guid.NewGuid():N}.db");
        _jsonOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        _jsonOptions.Converters.Add(new JsonStringEnumConverter());

        _factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Development");
                builder.UseSetting("Database:Provider", "Sqlite");
                builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={_tempDbPath}");
                builder.ConfigureAppConfiguration((_, config) =>
                {
                    config.AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        ["Database:Provider"] = "Sqlite",
                        ["ConnectionStrings:DefaultConnection"] = $"Data Source={_tempDbPath}"
                    });
                });
            });

        _client = _factory.CreateClient();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        if (File.Exists(_tempDbPath))
        {
            File.Delete(_tempDbPath);
        }
    }

    private async Task<string> LoginAndGetTokenAsync(string email, string password)
    {
        var resp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var body = await resp.Content.ReadFromJsonAsync<LoginResponse>(_jsonOptions);
        Assert.That(body, Is.Not.Null);
        Assert.That(body!.AccessToken, Is.Not.Null.And.Not.Empty);
        return body.AccessToken!;
    }

    private HttpClient CreateAuthenticatedClient(string token)
    {
        var c = _factory.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return c;
    }

    [Test]
    public async Task HealthAndCatalog_ReturnSeededMoviesWithFilters()
    {
        var health = await _client.GetAsync("/health");
        Assert.That(health.StatusCode, Is.EqualTo(HttpStatusCode.OK));

        var catalogResp = await _client.GetAsync("/api/v1/movies?search=Интерстеллар&sortBy=rating");
        catalogResp.EnsureSuccessStatusCode();
        var catalog = await catalogResp.Content.ReadFromJsonAsync<PagedResult<MovieListItemDto>>(_jsonOptions);

        Assert.That(catalog, Is.Not.Null);
        Assert.That(catalog!.TotalCount, Is.EqualTo(1));
        Assert.That(catalog.Items[0].Slug, Is.EqualTo("interstellar"));
    }

    [Test]
    public async Task Auth_RegisterVerifyLoginAnd2FaToggle_WorksEndToEnd()
    {
        string email = $"student-{Guid.NewGuid():N}@cinerent.local";
        var regResp = await _client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest(email, "Pass1234!", "Тест Студент"));
        Assert.That(regResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var reg = await regResp.Content.ReadFromJsonAsync<RegisterResponse>(_jsonOptions);
        Assert.That(reg?.DevVerificationCode, Is.Not.Null);

        var verifyResp = await _client.PostAsJsonAsync("/api/v1/auth/verify-email", new VerifyEmailRequest(email, reg!.DevVerificationCode!));
        verifyResp.EnsureSuccessStatusCode();

        string token = await LoginAndGetTokenAsync(email, "Pass1234!");
        using var authed = CreateAuthenticatedClient(token);

        var toggleResp = await authed.PostAsync("/api/v1/me/2fa/toggle", null);
        toggleResp.EnsureSuccessStatusCode();
        var toggled = await toggleResp.Content.ReadFromJsonAsync<ToggleTwoFactorResponse>(_jsonOptions);
        Assert.That(toggled?.TwoFactorEnabled, Is.True);

        var login2FaResp = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, "Pass1234!"));
        login2FaResp.EnsureSuccessStatusCode();
        var login2Fa = await login2FaResp.Content.ReadFromJsonAsync<LoginResponse>(_jsonOptions);
        Assert.That(login2Fa?.RequiresTwoFactor, Is.True);
        Assert.That(login2Fa?.DevTwoFactorCode, Is.Not.Null);

        var verify2FaResp = await _client.PostAsJsonAsync("/api/v1/auth/2fa/verify", new VerifyTwoFactorRequest(email, login2Fa!.DevTwoFactorCode!));
        verify2FaResp.EnsureSuccessStatusCode();
        var finalSession = await verify2FaResp.Content.ReadFromJsonAsync<LoginResponse>(_jsonOptions);
        Assert.That(finalSession?.AccessToken, Is.Not.Null.And.Not.Empty);
    }

    [Test]
    public async Task CheckoutAndStreaming_SupportsRange206AndBlocksExpiredOrUnrented()
    {
        string token = await LoginAndGetTokenAsync("oleg@cinerent.local", "User1234!");
        using var authed = CreateAuthenticatedClient(token);

        // Seeded active rental: dyuna-chast-vtoraya -> Range stream should return 206 Partial Content
        var activeMovie = await authed.GetFromJsonAsync<MovieDetailDto>("/api/v1/movies/dyuna-chast-vtoraya", _jsonOptions);
        Assert.That(activeMovie?.UserAccess?.HasAccess, Is.True);

        using var rangeReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/movies/{activeMovie!.Id}/stream");
        rangeReq.Headers.Range = new RangeHeaderValue(0, 1023);
        var streamResp = await authed.SendAsync(rangeReq);
        Assert.That(streamResp.StatusCode, Is.EqualTo(HttpStatusCode.PartialContent));
        byte[] bytes = await streamResp.Content.ReadAsByteArrayAsync();
        Assert.That(bytes.Length, Is.EqualTo(1024));

        // Verify <video src="...?access_token=..."> query token authentication for browser HTML5 video Range streaming
        using var queryStreamReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/movies/{activeMovie.Id}/stream?access_token={Uri.EscapeDataString(token)}");
        queryStreamReq.Headers.Range = new RangeHeaderValue(0, 511);
        var queryStreamResp = await _client.SendAsync(queryStreamReq);
        Assert.That(queryStreamResp.StatusCode, Is.EqualTo(HttpStatusCode.PartialContent));

        // Seeded expired rental: blade-runner-2049 -> stream should return 403 RENTAL_EXPIRED
        var expiredMovie = await authed.GetFromJsonAsync<MovieDetailDto>("/api/v1/movies/blade-runner-2049", _jsonOptions);
        var expiredStream = await authed.GetAsync($"/api/v1/movies/{expiredMovie!.Id}/stream");
        Assert.That(expiredStream.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
        string expiredBody = await expiredStream.Content.ReadAsStringAsync();
        Assert.That(expiredBody, Does.Contain("RENTAL_EXPIRED"));

        // Progress tracking marks completed at >= 90%
        int ninetyPercent = (int)Math.Ceiling(activeMovie.DurationMinutes * 60 * 0.91);
        var progressResp = await authed.PutAsJsonAsync($"/api/v1/movies/{activeMovie.Id}/progress", new UpdateProgressRequest(ninetyPercent));
        progressResp.EnsureSuccessStatusCode();
        var progress = await progressResp.Content.ReadFromJsonAsync<WatchHistoryDto>(_jsonOptions);
        Assert.That(progress?.IsCompleted, Is.True);

        // Checkout with WELCOME20 promo on unrented movie (parazity)
        var targetMovie = await authed.GetFromJsonAsync<MovieDetailDto>("/api/v1/movies/parazity", _jsonOptions);

        // Simulated failure must NOT grant access
        var failResp = await authed.PostAsJsonAsync(
            "/api/v1/orders/checkout",
            new CheckoutRequest(targetMovie!.Id, AccessType.Rent, PaymentProvider.DemoCard, "WELCOME20", SimulatePaymentFailure: true));
        string failRaw = await failResp.Content.ReadAsStringAsync();
        Assert.That(failResp.StatusCode, Is.EqualTo(HttpStatusCode.OK), failRaw);
        var failBody = JsonSerializer.Deserialize<CheckoutResponse>(failRaw, _jsonOptions);
        Assert.That(failBody?.Status, Is.EqualTo(OrderStatus.Failed));

        // Real checkout succeeds & produces receipt
        var okResp = await authed.PostAsJsonAsync(
            "/api/v1/orders/checkout",
            new CheckoutRequest(targetMovie.Id, AccessType.Rent, PaymentProvider.DemoCard, "WELCOME20", SimulatePaymentFailure: false));
        string okRaw = await okResp.Content.ReadAsStringAsync();
        Assert.That(okResp.StatusCode, Is.EqualTo(HttpStatusCode.OK), okRaw);
        var okBody = JsonSerializer.Deserialize<CheckoutResponse>(okRaw, _jsonOptions);
        Assert.That(okBody?.Status, Is.EqualTo(OrderStatus.Paid));
        Assert.That(okBody?.ReceiptNumber, Does.StartWith("REC-"));

        var receiptResp = await authed.GetAsync($"/api/v1/me/orders/{okBody!.OrderId}/receipt");
        receiptResp.EnsureSuccessStatusCode();

        // Duplicate rent returns 409 Conflict
        var dupResp = await authed.PostAsJsonAsync(
            "/api/v1/orders/checkout",
            new CheckoutRequest(targetMovie.Id, AccessType.Rent, PaymentProvider.DemoCard, null, false));
        Assert.That(dupResp.StatusCode, Is.EqualTo(HttpStatusCode.Conflict));
    }

    [Test]
    public async Task AdminRbac_BlocksRegularUserAndAllowsAdminCrudAndCsvExport()
    {
        string userToken = await LoginAndGetTokenAsync("oleg@cinerent.local", "User1234!");
        using var userClient = CreateAuthenticatedClient(userToken);

        var unauthResp = await _client.GetAsync("/api/v1/admin/analytics");
        Assert.That(unauthResp.StatusCode, Is.EqualTo(HttpStatusCode.Unauthorized));

        var forbiddenResp = await userClient.GetAsync("/api/v1/admin/analytics");
        Assert.That(forbiddenResp.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        string adminToken = await LoginAndGetTokenAsync("admin@cinerent.local", "Admin123!");
        using var adminClient = CreateAuthenticatedClient(adminToken);

        var genres = await adminClient.GetFromJsonAsync<List<GenreDto>>("/api/v1/genres", _jsonOptions);
        Assert.That(genres, Is.Not.Null.And.Not.Empty);

        var newMovieResp = await adminClient.PostAsJsonAsync("/api/v1/admin/movies", new UpsertMovieRequest(
            "Новый авторский фильм",
            "Описание тестового авторского фильма для проверки админки.",
            "Андрей Тарковский",
            ["Актёр 1", "Актёр 2"],
            2025,
            115,
            "16+",
            "/posters/test.svg",
            null,
            "sample.mp4",
            179m,
            429m,
            48,
            [genres![0].Id],
            true));
        Assert.That(newMovieResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));

        var csvResp = await adminClient.GetAsync("/api/v1/admin/analytics/export");
        csvResp.EnsureSuccessStatusCode();
        byte[] csvBytes = await csvResp.Content.ReadAsByteArrayAsync();
        Assert.That(csvBytes.Length, Is.GreaterThan(10));
        // UTF-8 BOM check
        Assert.That(csvBytes[0], Is.EqualTo(0xEF));
        Assert.That(csvBytes[1], Is.EqualTo(0xBB));
        Assert.That(csvBytes[2], Is.EqualTo(0xBF));
    }

    [Test]
    public async Task Engagement_ReviewsModerationCollectionsWatchlistAndRecommendations_WorkCorrectly()
    {
        string userToken = await LoginAndGetTokenAsync("oleg@cinerent.local", "User1234!");
        using var userClient = CreateAuthenticatedClient(userToken);

        // Watchlist & custom collection
        var movie = await userClient.GetFromJsonAsync<MovieDetailDto>("/api/v1/movies/interstellar", _jsonOptions);
        Assert.That(movie, Is.Not.Null);

        var addWatchlist = await userClient.PostAsync($"/api/v1/me/watchlist/{movie!.Id}", null);
        Assert.That(addWatchlist.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        var createColResp = await userClient.PostAsJsonAsync(
            "/api/v1/me/collections",
            new CreateCollectionRequest("Космос на выходные", "Любимая научная фантастика"));
        Assert.That(createColResp.StatusCode, Is.EqualTo(HttpStatusCode.Created));
        var col = await createColResp.Content.ReadFromJsonAsync<CollectionDto>(_jsonOptions);

        var addColItem = await userClient.PostAsync($"/api/v1/me/collections/{col!.Id}/movies/{movie.Id}", null);
        Assert.That(addColItem.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        // Upsert review (oleg already owns interstellar from seed)
        var reviewResp = await userClient.PostAsJsonAsync(
            $"/api/v1/movies/{movie.Id}/reviews",
            new CreateReviewRequest(10, "Шедевр научной фантастики!"));
        reviewResp.EnsureSuccessStatusCode();
        var createdReview = await reviewResp.Content.ReadFromJsonAsync<ReviewDto>(_jsonOptions);
        Assert.That(createdReview?.Rating, Is.EqualTo(10));

        // Unrented user cannot review
        string newEmail = $"reviewer-{Guid.NewGuid():N}@cinerent.local";
        var reg = await (await _client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest(newEmail, "Pass1234!", "Новый Зритель")))
            .Content.ReadFromJsonAsync<RegisterResponse>(_jsonOptions);
        await _client.PostAsJsonAsync("/api/v1/auth/verify-email", new VerifyEmailRequest(newEmail, reg!.DevVerificationCode!));
        string secondToken = await LoginAndGetTokenAsync(newEmail, "Pass1234!");
        using var secondClient = CreateAuthenticatedClient(secondToken);

        var forbiddenReview = await secondClient.PostAsJsonAsync(
            $"/api/v1/movies/{movie.Id}/reviews",
            new CreateReviewRequest(5, "Не смотрел"));
        Assert.That(forbiddenReview.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));

        // Second user reports Oleg's review -> Admin hides it
        var reportResp = await secondClient.PostAsJsonAsync(
            $"/api/v1/reviews/{createdReview!.Id}/report",
            new ReportReviewRequest("Спойлер в комментарии"));
        reportResp.EnsureSuccessStatusCode();

        string adminToken = await LoginAndGetTokenAsync("admin@cinerent.local", "Admin123!");
        using var adminClient = CreateAuthenticatedClient(adminToken);

        var complaints = await adminClient.GetFromJsonAsync<List<AdminReportComplaintDto>>("/api/v1/admin/reports/complaints", _jsonOptions);
        var targetReport = complaints!.First(c => c.ReviewId == createdReview.Id);

        var resolveResp = await adminClient.PatchAsJsonAsync(
            $"/api/v1/admin/reports/complaints/{targetReport.ReportId}",
            new ResolveComplaintRequest(HideReview: true));
        Assert.That(resolveResp.StatusCode, Is.EqualTo(HttpStatusCode.NoContent));

        // Recommendations & similar movies
        var recs = await userClient.GetFromJsonAsync<List<MovieListItemDto>>("/api/v1/recommendations", _jsonOptions);
        var similar = await userClient.GetFromJsonAsync<List<MovieListItemDto>>($"/api/v1/movies/{movie.Id}/similar", _jsonOptions);
        Assert.That(recs, Is.Not.Null.And.Not.Empty);
        Assert.That(similar, Is.Not.Null.And.Not.Empty);
    }
}
