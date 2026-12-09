using System.Globalization;
using System.Text;
using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;
using CineRent.Domain.Services;
using CineRent.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CineRent.Infrastructure.Services;

public sealed class AdminService : IAdminService
{
    private readonly AppDbContext _db;
    private readonly ICatalogService _catalog;
    private readonly IPosterLookupService _posterLookup;
    private readonly ITmdbService _tmdb;
    private readonly ReviewRatingCalculator _ratingCalculator = new();

    public AdminService(AppDbContext db, ICatalogService catalog, IPosterLookupService posterLookup, ITmdbService tmdb)
    {
        _db = db;
        _catalog = catalog;
        _posterLookup = posterLookup;
        _tmdb = tmdb;
    }

    public async Task<MovieDetailDto> CreateMovieAsync(UpsertMovieRequest request, CancellationToken cancellationToken = default)
    {
        string baseSlug = Slugify(request.Title);
        string slug = baseSlug;
        int suffix = 1;
        while (await _db.Movies.AnyAsync(m => m.Slug == slug, cancellationToken))
        {
            slug = $"{baseSlug}-{++suffix}";
        }

        var genreIds = request.GenreIds.Distinct().ToList();
        var validGenreCount = await _db.Genres.CountAsync(g => genreIds.Contains(g.Id), cancellationToken);
        if (validGenreCount != genreIds.Count)
        {
            throw new DomainException("Указаны несуществующие жанры.", "INVALID_GENRES");
        }

        string resolvedPoster = request.PosterUrl.Trim();
        if (request.TmdbId is > 0 && resolvedPoster.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            resolvedPoster = await _tmdb.CachePosterLocallyAsync(request.TmdbId.Value, resolvedPoster, cancellationToken) ?? resolvedPoster;
        }
        else if (string.IsNullOrWhiteSpace(resolvedPoster) || resolvedPoster == "/posters/default.svg")
        {
            resolvedPoster = await _posterLookup.FindPosterUrlAsync(request.Title, cancellationToken) ?? "/posters/default.svg";
        }

        string normalizedMediaType = string.Equals(request.MediaType, "tv", StringComparison.OrdinalIgnoreCase) ? "tv" : "movie";

        var movie = new Movie
        {
            Title = request.Title.Trim(),
            Slug = slug,
            Description = request.Description.Trim(),
            Director = request.Director.Trim(),
            CastCsv = string.Join(", ", request.Actors.Select(a => a.Trim()).Where(a => a.Length > 0)),
            ReleaseYear = request.ReleaseYear,
            ReleaseDate = request.ReleaseDate,
            DurationMinutes = request.DurationMinutes,
            AgeRating = request.AgeRating.Trim(),
            PosterUrl = resolvedPoster,
            BackdropUrl = request.BackdropUrl?.Trim(),
            TrailerUrl = request.TrailerUrl?.Trim(),
            VideoAssetKey = request.VideoAssetKey.Trim(),
            TmdbId = request.TmdbId,
            ImdbId = request.ImdbId?.Trim(),
            MediaType = normalizedMediaType,
            SeasonsCount = request.SeasonsCount,
            RentalPrice = request.RentalPrice,
            PurchasePrice = request.PurchasePrice,
            RentalDurationHours = request.RentalDurationHours,
            IsPublished = request.IsPublished
        };

        movie.ValidateInvariants();

        foreach (int genreId in genreIds)
        {
            movie.MovieGenres.Add(new MovieGenre { MovieId = movie.Id, GenreId = genreId });
        }

        _db.Movies.Add(movie);
        await _db.SaveChangesAsync(cancellationToken);

        return await _catalog.GetMovieBySlugAsync(movie.Slug, null, cancellationToken);
    }

    public async Task<MovieDetailDto> UpdateMovieAsync(Guid movieId, UpsertMovieRequest request, CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies
            .Include(m => m.MovieGenres)
            .FirstOrDefaultAsync(m => m.Id == movieId, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        var genreIds = request.GenreIds.Distinct().ToList();
        var validGenreCount = await _db.Genres.CountAsync(g => genreIds.Contains(g.Id), cancellationToken);
        if (validGenreCount != genreIds.Count)
        {
            throw new DomainException("Указаны несуществующие жанры.", "INVALID_GENRES");
        }

        string resolvedPoster = request.PosterUrl.Trim();
        if (request.TmdbId is > 0 && resolvedPoster.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            resolvedPoster = await _tmdb.CachePosterLocallyAsync(request.TmdbId.Value, resolvedPoster, cancellationToken) ?? resolvedPoster;
        }

        movie.Title = request.Title.Trim();
        movie.Description = request.Description.Trim();
        movie.Director = request.Director.Trim();
        movie.CastCsv = string.Join(", ", request.Actors.Select(a => a.Trim()).Where(a => a.Length > 0));
        movie.ReleaseYear = request.ReleaseYear;
        movie.ReleaseDate = request.ReleaseDate;
        movie.DurationMinutes = request.DurationMinutes;
        movie.AgeRating = request.AgeRating.Trim();
        movie.PosterUrl = resolvedPoster;
        movie.BackdropUrl = request.BackdropUrl?.Trim();
        movie.TrailerUrl = request.TrailerUrl?.Trim();
        movie.VideoAssetKey = request.VideoAssetKey.Trim();
        movie.TmdbId = request.TmdbId;
        movie.ImdbId = request.ImdbId?.Trim();
        movie.MediaType = string.Equals(request.MediaType, "tv", StringComparison.OrdinalIgnoreCase) ? "tv" : "movie";
        movie.SeasonsCount = request.SeasonsCount;
        movie.RentalPrice = request.RentalPrice;
        movie.PurchasePrice = request.PurchasePrice;
        movie.RentalDurationHours = request.RentalDurationHours;
        movie.IsPublished = request.IsPublished;

        movie.ValidateInvariants();

        movie.MovieGenres.Clear();
        foreach (int genreId in genreIds)
        {
            movie.MovieGenres.Add(new MovieGenre { MovieId = movie.Id, GenreId = genreId });
        }

        await _db.SaveChangesAsync(cancellationToken);
        return await _catalog.GetMovieBySlugAsync(movie.Slug, null, cancellationToken);
    }

    public async Task DeleteMovieAsync(Guid movieId, CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies.FirstOrDefaultAsync(m => m.Id == movieId, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        bool hasOrders = await _db.Orders.AnyAsync(o => o.MovieId == movieId, cancellationToken);
        if (hasOrders)
        {
            movie.IsPublished = false;
        }
        else
        {
            _db.Movies.Remove(movie);
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<PromoCodeDto>> GetPromoCodesAsync(CancellationToken cancellationToken = default)
    {
        return await _db.PromoCodes
            .AsNoTracking()
            .OrderByDescending(p => p.ValidUntilUtc)
            .Select(p => new PromoCodeDto(
                p.Id,
                p.Code,
                p.DiscountType,
                p.DiscountValue,
                p.MinOrderAmount,
                p.MaxUses,
                p.UsedCount,
                p.ValidFromUtc,
                p.ValidUntilUtc,
                p.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<PromoCodeDto> CreatePromoCodeAsync(CreatePromoCodeRequest request, CancellationToken cancellationToken = default)
    {
        string normalized = request.Code.Trim().ToUpperInvariant();
        if (await _db.PromoCodes.AnyAsync(p => p.Code == normalized, cancellationToken))
        {
            throw new ConflictException("Промокод с таким кодом уже существует.", "PROMO_EXISTS");
        }

        var promo = new PromoCode
        {
            Code = normalized,
            DiscountType = request.DiscountType,
            DiscountValue = request.DiscountValue,
            MinOrderAmount = request.MinOrderAmount,
            MaxUses = request.MaxUses,
            ValidFromUtc = request.ValidFromUtc,
            ValidUntilUtc = request.ValidUntilUtc,
            IsActive = request.IsActive
        };

        promo.ValidateInvariants();

        _db.PromoCodes.Add(promo);
        await _db.SaveChangesAsync(cancellationToken);

        return new PromoCodeDto(
            promo.Id,
            promo.Code,
            promo.DiscountType,
            promo.DiscountValue,
            promo.MinOrderAmount,
            promo.MaxUses,
            promo.UsedCount,
            promo.ValidFromUtc,
            promo.ValidUntilUtc,
            promo.IsActive);
    }

    public async Task<PromoCodeDto> UpdatePromoCodeAsync(Guid promoId, UpdatePromoCodeRequest request, CancellationToken cancellationToken = default)
    {
        var promo = await _db.PromoCodes.FirstOrDefaultAsync(p => p.Id == promoId, cancellationToken)
            ?? throw new NotFoundException("Промокод не найден.", "PROMO_NOT_FOUND");

        promo.IsActive = request.IsActive;
        promo.MaxUses = request.MaxUses;
        promo.ValidUntilUtc = request.ValidUntilUtc;
        promo.ValidateInvariants();

        await _db.SaveChangesAsync(cancellationToken);

        return new PromoCodeDto(
            promo.Id,
            promo.Code,
            promo.DiscountType,
            promo.DiscountValue,
            promo.MinOrderAmount,
            promo.MaxUses,
            promo.UsedCount,
            promo.ValidFromUtc,
            promo.ValidUntilUtc,
            promo.IsActive);
    }

    public async Task<IReadOnlyList<AdminReportComplaintDto>> GetComplaintsAsync(CancellationToken cancellationToken = default)
    {
        var reports = await _db.ReviewReports
            .AsNoTracking()
            .Include(rr => rr.ReporterUser)
            .Include(rr => rr.Review!).ThenInclude(r => r.User)
            .Include(rr => rr.Review!).ThenInclude(r => r.Movie)
            .OrderBy(rr => rr.Status)
            .ThenByDescending(rr => rr.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return reports.Select(rr => new AdminReportComplaintDto(
            rr.Id,
            rr.ReviewId,
            rr.Review?.Movie?.Title ?? string.Empty,
            rr.Review?.User?.DisplayName ?? string.Empty,
            rr.Review?.Rating ?? 0,
            rr.Review?.Comment ?? string.Empty,
            rr.Review?.Status ?? ReviewStatus.Published,
            rr.ReporterUser?.Email ?? string.Empty,
            rr.Reason,
            rr.Status,
            rr.CreatedAtUtc)).ToList();
    }

    public async Task ResolveComplaintAsync(Guid reportId, ResolveComplaintRequest request, CancellationToken cancellationToken = default)
    {
        var report = await _db.ReviewReports
            .Include(rr => rr.Review)
            .FirstOrDefaultAsync(rr => rr.Id == reportId, cancellationToken)
            ?? throw new NotFoundException("Жалоба не найдена.", "REPORT_NOT_FOUND");

        if (request.HideReview && report.Review is not null)
        {
            report.Review.Status = ReviewStatus.Hidden;
            report.Status = ReportStatus.ResolvedHidden;

            var movie = await _db.Movies.FirstOrDefaultAsync(m => m.Id == report.Review.MovieId, cancellationToken);
            if (movie is not null)
            {
                await _db.SaveChangesAsync(cancellationToken);
                var reviews = await _db.Reviews.AsNoTracking().Where(r => r.MovieId == movie.Id).ToListAsync(cancellationToken);
                var summary = _ratingCalculator.Recalculate(reviews);
                movie.AverageRating = summary.AverageRating;
                movie.ReviewsCount = summary.PublishedReviewsCount;
            }
        }
        else
        {
            report.Status = ReportStatus.Dismissed;
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<AdminUserDto>> GetUsersAsync(CancellationToken cancellationToken = default)
    {
        return await _db.Users
            .AsNoTracking()
            .OrderByDescending(u => u.CreatedAtUtc)
            .Select(u => new AdminUserDto(
                u.Id,
                u.Email,
                u.DisplayName,
                u.Role,
                u.IsEmailVerified,
                u.TwoFactorEnabled,
                u.IsBlocked,
                u.CreatedAtUtc))
            .ToListAsync(cancellationToken);
    }

    public async Task<AdminUserDto> UpdateUserAsync(Guid userId, UpdateUserAdminRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        user.Role = request.Role;
        user.IsBlocked = request.IsBlocked;
        await _db.SaveChangesAsync(cancellationToken);

        return new AdminUserDto(
            user.Id,
            user.Email,
            user.DisplayName,
            user.Role,
            user.IsEmailVerified,
            user.TwoFactorEnabled,
            user.IsBlocked,
            user.CreatedAtUtc);
    }

    public async Task<AdminAnalyticsDto> GetAnalyticsAsync(DateTimeOffset? fromUtc, DateTimeOffset? toUtc, CancellationToken cancellationToken = default)
    {
        var to = toUtc ?? DateTimeOffset.UtcNow;
        var from = fromUtc ?? to.AddDays(-30);

        var paidOrders = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Movie)
            .Where(o => o.Status == OrderStatus.Paid && o.CreatedAtUtc >= from && o.CreatedAtUtc <= to)
            .ToListAsync(cancellationToken);

        decimal totalRevenue = paidOrders.Sum(o => o.TotalAmount);
        int totalRentals = paidOrders.Count(o => o.AccessType == AccessType.Rent);
        int totalPurchases = paidOrders.Count(o => o.AccessType == AccessType.Purchase);
        int totalUsers = await _db.Users.CountAsync(cancellationToken);
        int totalViews = await _db.Movies.SumAsync(m => m.ViewsCount, cancellationToken);

        var topMovies = paidOrders
            .GroupBy(o => new { o.MovieId, Title = o.Movie?.Title ?? "Фильм", Views = o.Movie?.ViewsCount ?? 0 })
            .Select(g => new TopMovieRevenueDto(
                g.Key.MovieId,
                g.Key.Title,
                g.Count(x => x.AccessType == AccessType.Rent),
                g.Count(x => x.AccessType == AccessType.Purchase),
                g.Key.Views,
                g.Sum(x => x.TotalAmount)))
            .OrderByDescending(x => x.Revenue)
            .Take(5)
            .ToList();

        var daily = paidOrders
            .GroupBy(o => o.CreatedAtUtc.UtcDateTime.Date)
            .OrderBy(g => g.Key)
            .Select(g => new DailyRevenueDto(
                g.Key.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                g.Count(),
                g.Sum(x => x.TotalAmount)))
            .ToList();

        return new AdminAnalyticsDto(from, to, totalRevenue, totalRentals, totalPurchases, totalUsers, totalViews, topMovies, daily);
    }

    public async Task<byte[]> ExportAnalyticsCsvAsync(DateTimeOffset? fromUtc, DateTimeOffset? toUtc, CancellationToken cancellationToken = default)
    {
        var analytics = await GetAnalyticsAsync(fromUtc, toUtc, cancellationToken);
        var sb = new StringBuilder();
        sb.AppendLine("Фильм;Аренды;Покупки;Просмотры;Выручка");

        foreach (var item in analytics.TopMovies)
        {
            string title = $"\"{item.Title.Replace("\"", "\"\"")}\"";
            sb.AppendLine(string.Create(
                CultureInfo.InvariantCulture,
                $"{title};{item.RentalsCount};{item.PurchasesCount};{item.ViewsCount};{item.Revenue:0.00}"));
        }

        byte[] preamble = Encoding.UTF8.GetPreamble();
        byte[] content = Encoding.UTF8.GetBytes(sb.ToString());
        byte[] result = new byte[preamble.Length + content.Length];
        Buffer.BlockCopy(preamble, 0, result, 0, preamble.Length);
        Buffer.BlockCopy(content, 0, result, preamble.Length, content.Length);
        return result;
    }

    private static string Slugify(string title)
    {
        var map = new Dictionary<char, string>
        {
            ['а'] = "a", ['б'] = "b", ['в'] = "v", ['г'] = "g", ['д'] = "d", ['е'] = "e", ['ё'] = "yo",
            ['ж'] = "zh", ['з'] = "z", ['и'] = "i", ['й'] = "y", ['к'] = "k", ['л'] = "l", ['м'] = "m",
            ['н'] = "n", ['о'] = "o", ['п'] = "p", ['р'] = "r", ['с'] = "s", ['т'] = "t", ['у'] = "u",
            ['ф'] = "f", ['х'] = "h", ['ц'] = "ts", ['ч'] = "ch", ['ш'] = "sh", ['щ'] = "sch", ['ъ'] = "",
            ['ы'] = "y", ['ь'] = "", ['э'] = "e", ['ю'] = "yu", ['я'] = "ya"
        };

        var sb = new StringBuilder();
        bool prevDash = false;
        foreach (char ch in title.Trim().ToLowerInvariant())
        {
            if (map.TryGetValue(ch, out string? translit))
            {
                sb.Append(translit);
                prevDash = false;
            }
            else if (char.IsAsciiLetterOrDigit(ch))
            {
                sb.Append(ch);
                prevDash = false;
            }
            else if (!prevDash && sb.Length > 0)
            {
                sb.Append('-');
                prevDash = true;
            }
        }

        string res = sb.ToString().Trim('-');
        return string.IsNullOrEmpty(res) ? $"movie-{Guid.NewGuid().ToString("N")[..6]}" : res;
    }
}
