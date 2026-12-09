using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;
using CineRent.Domain.Services;
using CineRent.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CineRent.Infrastructure.Services;

public sealed class CatalogService : ICatalogService
{
    private readonly AppDbContext _db;
    private readonly RentalAccessPolicy _accessPolicy = new();
    private readonly RecommendationScorer _scorer = new();

    public CatalogService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PagedResult<MovieListItemDto>> GetMoviesAsync(MovieFilterQuery query, CancellationToken cancellationToken = default)
    {
        int page = Math.Max(1, query.Page);
        int pageSize = Math.Clamp(query.PageSize, 1, 60);

        IQueryable<Movie> q = _db.Movies
            .AsNoTracking()
            .Include(m => m.MovieGenres)
            .ThenInclude(mg => mg.Genre)
            .Where(m => m.IsPublished);

        if (!string.IsNullOrWhiteSpace(query.Search) && query.Search.Trim().Length >= 2)
        {
            string pattern = $"%{query.Search.Trim()}%";
            q = q.Where(m =>
                EF.Functions.Like(m.Title, pattern) ||
                EF.Functions.Like(m.Director, pattern) ||
                EF.Functions.Like(m.CastCsv, pattern) ||
                EF.Functions.Like(m.Description, pattern));
        }

        if (query.GenreIds is { Length: > 0 })
        {
            var ids = query.GenreIds;
            q = q.Where(m => m.MovieGenres.Any(mg => ids.Contains(mg.GenreId)));
        }

        if (query.YearFrom.HasValue)
        {
            q = q.Where(m => m.ReleaseYear >= query.YearFrom.Value);
        }

        if (query.YearTo.HasValue)
        {
            q = q.Where(m => m.ReleaseYear <= query.YearTo.Value);
        }

        if (query.MinRating.HasValue)
        {
            decimal minR = query.MinRating.Value;
            q = q.Where(m => m.AverageRating >= minR);
        }

        if (!string.IsNullOrWhiteSpace(query.DurationBucket))
        {
            q = query.DurationBucket.ToLowerInvariant() switch
            {
                "short" => q.Where(m => m.DurationMinutes < 90),
                "medium" => q.Where(m => m.DurationMinutes >= 90 && m.DurationMinutes <= 150),
                "long" => q.Where(m => m.DurationMinutes > 150),
                _ => q
            };
        }

        if (!string.IsNullOrWhiteSpace(query.CollectionType))
        {
            if (string.Equals(query.CollectionType, "new", StringComparison.OrdinalIgnoreCase))
            {
                int minYear = DateTimeOffset.UtcNow.Year - 2;
                q = q.Where(m => m.ReleaseYear >= minYear);
            }
            else if (string.Equals(query.CollectionType, "popular", StringComparison.OrdinalIgnoreCase))
            {
                q = q.OrderByDescending(m => m.ViewsCount);
            }
        }

        q = (query.SortBy ?? "popular").ToLowerInvariant() switch
        {
            "rating" => q.OrderByDescending(m => m.AverageRating).ThenByDescending(m => m.ReviewsCount),
            "newest" => q.OrderByDescending(m => m.ReleaseYear).ThenByDescending(m => m.CreatedAtUtc),
            "oldest" => q.OrderBy(m => m.ReleaseYear),
            "price_asc" => q.OrderBy(m => m.RentalPrice),
            "price_desc" => q.OrderByDescending(m => m.RentalPrice),
            _ => q.OrderByDescending(m => m.ViewsCount).ThenByDescending(m => m.AverageRating)
        };

        int totalCount = await q.CountAsync(cancellationToken);
        var items = await q
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<MovieListItemDto>(
            items.Select(MapListItem).ToList(),
            totalCount,
            page,
            pageSize);
    }

    public async Task<MovieDetailDto> GetMovieBySlugAsync(string slug, Guid? currentUserId, CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies
            .AsNoTracking()
            .Include(m => m.MovieGenres).ThenInclude(mg => mg.Genre)
            .Include(m => m.Reviews.Where(r => r.Status == ReviewStatus.Published)).ThenInclude(r => r.User)
            .FirstOrDefaultAsync(m => m.Slug == slug && m.IsPublished, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        MovieAccessDto? userAccess = null;
        bool isInWatchlist = false;

        if (currentUserId.HasValue)
        {
            var entitlements = await _db.RentalEntitlements
                .AsNoTracking()
                .Where(e => e.UserId == currentUserId.Value && e.MovieId == movie.Id)
                .ToListAsync(cancellationToken);

            var check = _accessPolicy.EvaluateWatchAccess(entitlements, DateTimeOffset.UtcNow);
            userAccess = new MovieAccessDto(
                check.HasAccess,
                check.IsPermanent,
                check.ExpiresAtUtc,
                check.RemainingTime.HasValue ? (int)Math.Ceiling(check.RemainingTime.Value.TotalMinutes) : null,
                check.DenialCode);

            isInWatchlist = await _db.CollectionItems
                .AsNoTracking()
                .AnyAsync(
                    ci => ci.MovieId == movie.Id &&
                          ci.Collection != null &&
                          ci.Collection.OwnerUserId == currentUserId.Value &&
                          ci.Collection.Type == CollectionType.Watchlist,
                    cancellationToken);
        }

        var actors = movie.CastCsv
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();

        var genres = movie.MovieGenres
            .Where(mg => mg.Genre is not null)
            .Select(mg => new GenreDto(mg.Genre!.Id, mg.Genre.Name, mg.Genre.Slug))
            .ToList();

        var reviews = movie.Reviews
            .OrderByDescending(r => r.CreatedAtUtc)
            .Select(r => new ReviewDto(
                r.Id,
                r.UserId,
                r.User?.DisplayName ?? "Пользователь",
                r.Rating,
                r.Comment,
                r.CreatedAtUtc,
                r.UpdatedAtUtc))
            .ToList();

        return new MovieDetailDto(
            movie.Id,
            movie.Title,
            movie.Slug,
            movie.Description,
            movie.Director,
            actors,
            movie.ReleaseYear,
            movie.DurationMinutes,
            movie.AgeRating,
            movie.PosterUrl,
            movie.TrailerUrl,
            movie.RentalPrice,
            movie.PurchasePrice,
            movie.RentalDurationHours,
            movie.AverageRating,
            movie.ReviewsCount,
            movie.ViewsCount,
            genres,
            userAccess,
            isInWatchlist,
            reviews,
            movie.TmdbId,
            movie.ImdbId,
            movie.MediaType,
            movie.BackdropUrl,
            movie.ReleaseDate,
            movie.SeasonsCount);
    }

    public async Task<IReadOnlyList<MovieListItemDto>> GetSimilarMoviesAsync(Guid movieId, CancellationToken cancellationToken = default)
    {
        var allMovies = await _db.Movies
            .AsNoTracking()
            .Include(m => m.MovieGenres).ThenInclude(mg => mg.Genre)
            .Where(m => m.IsPublished)
            .ToListAsync(cancellationToken);

        var targetEntity = allMovies.FirstOrDefault(m => m.Id == movieId)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        var candidates = allMovies.Select(ToCandidate).ToList();
        var targetCandidate = ToCandidate(targetEntity);

        var rankedIds = _scorer.RankSimilar(targetCandidate, candidates, 6).Select(r => r.MovieId).ToList();
        var byId = allMovies.ToDictionary(m => m.Id);

        return rankedIds.Select(id => MapListItem(byId[id])).ToList();
    }

    public async Task<IReadOnlyList<MovieListItemDto>> GetRecommendationsAsync(Guid? currentUserId, CancellationToken cancellationToken = default)
    {
        var allMovies = await _db.Movies
            .AsNoTracking()
            .Include(m => m.MovieGenres).ThenInclude(mg => mg.Genre)
            .Where(m => m.IsPublished)
            .ToListAsync(cancellationToken);

        var genreWeights = new Dictionary<int, double>();
        var directorWeights = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);
        var excludedIds = new HashSet<Guid>();

        if (currentUserId.HasValue)
        {
            var now = DateTimeOffset.UtcNow;
            var entitlements = await _db.RentalEntitlements
                .AsNoTracking()
                .Where(e => e.UserId == currentUserId.Value && (e.IsPermanent || (e.ExpiresAtUtc != null && e.ExpiresAtUtc > now)))
                .Select(e => e.MovieId)
                .ToListAsync(cancellationToken);

            foreach (var id in entitlements)
            {
                excludedIds.Add(id);
            }

            var watchedMovieIds = await _db.WatchHistory
                .AsNoTracking()
                .Where(w => w.UserId == currentUserId.Value)
                .Select(w => new { w.MovieId, w.IsCompleted })
                .ToListAsync(cancellationToken);

            var reviews = await _db.Reviews
                .AsNoTracking()
                .Where(r => r.UserId == currentUserId.Value && r.Status == ReviewStatus.Published)
                .ToDictionaryAsync(r => r.MovieId, r => r.Rating, cancellationToken);

            var movieById = allMovies.ToDictionary(m => m.Id);

            foreach (var watched in watchedMovieIds)
            {
                if (watched.IsCompleted)
                {
                    excludedIds.Add(watched.MovieId);
                }

                if (!movieById.TryGetValue(watched.MovieId, out var m))
                {
                    continue;
                }

                double boost = reviews.TryGetValue(m.Id, out int r) ? (r >= 7 ? 2.0 : 0.4) : 1.0;
                foreach (var mg in m.MovieGenres)
                {
                    genreWeights[mg.GenreId] = genreWeights.GetValueOrDefault(mg.GenreId) + boost;
                }

                if (!string.IsNullOrWhiteSpace(m.Director))
                {
                    directorWeights[m.Director] = directorWeights.GetValueOrDefault(m.Director) + boost;
                }
            }
        }

        var profile = new UserPreferenceProfile(genreWeights, directorWeights, excludedIds);
        var ranked = _scorer.RankForUser(allMovies.Select(ToCandidate), profile, 12);
        var dict = allMovies.ToDictionary(m => m.Id);

        return ranked.Select(r => MapListItem(dict[r.MovieId])).ToList();
    }

    public async Task<IReadOnlyList<GenreDto>> GetGenresAsync(CancellationToken cancellationToken = default)
    {
        return await _db.Genres
            .AsNoTracking()
            .OrderBy(g => g.Name)
            .Select(g => new GenreDto(g.Id, g.Name, g.Slug))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CollectionDto>> GetEditorialCollectionsAsync(CancellationToken cancellationToken = default)
    {
        var collections = await _db.Collections
            .AsNoTracking()
            .Include(c => c.Items).ThenInclude(i => i.Movie!).ThenInclude(m => m.MovieGenres).ThenInclude(mg => mg.Genre)
            .Where(c => c.Type == CollectionType.Editorial)
            .OrderBy(c => c.Title)
            .ToListAsync(cancellationToken);

        return collections.Select(c => new CollectionDto(
            c.Id,
            c.Title,
            c.Type,
            c.Description,
            c.Items
                .Where(i => i.Movie is not null && i.Movie.IsPublished)
                .OrderBy(i => i.SortOrder)
                .Select(i => MapListItem(i.Movie!))
                .ToList())).ToList();
    }

    internal static MovieListItemDto MapListItem(Movie m) => new(
        m.Id,
        m.Title,
        m.Slug,
        m.Director,
        m.ReleaseYear,
        m.DurationMinutes,
        m.AgeRating,
        m.PosterUrl,
        m.RentalPrice,
        m.PurchasePrice,
        m.AverageRating,
        m.ReviewsCount,
        m.ViewsCount,
        m.MovieGenres
            .Where(mg => mg.Genre is not null)
            .Select(mg => new GenreDto(mg.Genre!.Id, mg.Genre.Name, mg.Genre.Slug))
            .ToList(),
        m.TmdbId,
        m.MediaType,
        m.BackdropUrl,
        m.ReleaseDate);

    private static MovieCandidate ToCandidate(Movie m) => new(
        m.Id,
        m.Title,
        m.Director,
        m.ReleaseYear,
        m.AverageRating,
        m.ViewsCount,
        m.IsPublished,
        m.MovieGenres.Select(mg => mg.GenreId).ToArray());
}
