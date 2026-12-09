using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;
using CineRent.Domain.Services;
using CineRent.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CineRent.Infrastructure.Services;

public sealed class EngagementService : IEngagementService
{
    private readonly AppDbContext _db;
    private readonly ReviewRatingCalculator _ratingCalculator = new();

    public EngagementService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ReviewDto> UpsertReviewAsync(Guid userId, Guid movieId, CreateReviewRequest request, CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies.FirstOrDefaultAsync(m => m.Id == movieId && m.IsPublished, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        bool hasEntitlement = await _db.RentalEntitlements
            .AsNoTracking()
            .AnyAsync(e => e.UserId == userId && e.MovieId == movieId, cancellationToken);

        if (!hasEntitlement)
        {
            throw new ForbiddenException(
                "Оставлять отзыв можно только после аренды или покупки фильма.",
                "REVIEW_REQUIRES_PURCHASE");
        }

        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == userId, cancellationToken);

        var review = await _db.Reviews
            .FirstOrDefaultAsync(r => r.UserId == userId && r.MovieId == movieId, cancellationToken);

        if (review is null)
        {
            review = new Review
            {
                UserId = userId,
                MovieId = movieId,
                Status = ReviewStatus.Published
            };
            _db.Reviews.Add(review);
        }

        review.SetRatingAndComment(request.Rating, request.Comment);
        if (review.Status == ReviewStatus.Deleted)
        {
            review.Status = ReviewStatus.Published;
        }

        await _db.SaveChangesAsync(cancellationToken);

        var allReviews = await _db.Reviews
            .AsNoTracking()
            .Where(r => r.MovieId == movieId)
            .ToListAsync(cancellationToken);

        var summary = _ratingCalculator.Recalculate(allReviews);
        movie.AverageRating = summary.AverageRating;
        movie.ReviewsCount = summary.PublishedReviewsCount;
        await _db.SaveChangesAsync(cancellationToken);

        return new ReviewDto(
            review.Id,
            review.UserId,
            user.DisplayName,
            review.Rating,
            review.Comment,
            review.CreatedAtUtc,
            review.UpdatedAtUtc);
    }

    public async Task ReportReviewAsync(Guid userId, Guid reviewId, ReportReviewRequest request, CancellationToken cancellationToken = default)
    {
        var review = await _db.Reviews.FirstOrDefaultAsync(r => r.Id == reviewId, cancellationToken)
            ?? throw new NotFoundException("Отзыв не найден.", "REVIEW_NOT_FOUND");

        if (review.UserId == userId)
        {
            throw new DomainException("Нельзя пожаловаться на собственный отзыв.", "SELF_REPORT_FORBIDDEN");
        }

        _db.ReviewReports.Add(new ReviewReport
        {
            ReviewId = reviewId,
            ReporterUserId = userId,
            Reason = request.Reason.Trim(),
            Status = ReportStatus.Open
        });

        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CollectionDto>> GetMyCollectionsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var collections = await _db.Collections
            .AsNoTracking()
            .Include(c => c.Items).ThenInclude(i => i.Movie!).ThenInclude(m => m.MovieGenres).ThenInclude(mg => mg.Genre)
            .Where(c => c.OwnerUserId == userId)
            .OrderBy(c => c.Type)
            .ThenByDescending(c => c.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return collections.Select(MapCollection).ToList();
    }

    public async Task<CollectionDto> CreateCollectionAsync(Guid userId, CreateCollectionRequest request, CancellationToken cancellationToken = default)
    {
        int customCount = await _db.Collections
            .CountAsync(c => c.OwnerUserId == userId && c.Type == CollectionType.Custom, cancellationToken);

        if (customCount >= 20)
        {
            throw new DomainException("Достигнут лимит пользовательских подборок (20).", "COLLECTIONS_LIMIT_REACHED");
        }

        var collection = new Collection
        {
            OwnerUserId = userId,
            Title = request.Title.Trim(),
            Description = request.Description?.Trim(),
            Type = CollectionType.Custom
        };

        _db.Collections.Add(collection);
        await _db.SaveChangesAsync(cancellationToken);

        return MapCollection(collection);
    }

    public async Task DeleteCollectionAsync(Guid userId, Guid collectionId, CancellationToken cancellationToken = default)
    {
        var collection = await _db.Collections
            .FirstOrDefaultAsync(c => c.Id == collectionId && c.OwnerUserId == userId, cancellationToken)
            ?? throw new NotFoundException("Подборка не найдена.", "COLLECTION_NOT_FOUND");

        if (collection.Type == CollectionType.Watchlist)
        {
            throw new DomainException("Системную подборку «Избранное» нельзя удалить.", "CANNOT_DELETE_WATCHLIST");
        }

        _db.Collections.Remove(collection);
        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task AddMovieToCollectionAsync(Guid userId, Guid collectionId, Guid movieId, CancellationToken cancellationToken = default)
    {
        var collection = await _db.Collections
            .Include(c => c.Items)
            .FirstOrDefaultAsync(c => c.Id == collectionId && c.OwnerUserId == userId, cancellationToken)
            ?? throw new NotFoundException("Подборка не найдена.", "COLLECTION_NOT_FOUND");

        bool movieExists = await _db.Movies.AnyAsync(m => m.Id == movieId && m.IsPublished, cancellationToken);
        if (!movieExists)
        {
            throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");
        }

        if (collection.Items.Any(i => i.MovieId == movieId))
        {
            return;
        }

        int nextOrder = collection.Items.Count > 0 ? collection.Items.Max(i => i.SortOrder) + 1 : 0;
        _db.CollectionItems.Add(new CollectionItem
        {
            CollectionId = collectionId,
            MovieId = movieId,
            SortOrder = nextOrder
        });
        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveMovieFromCollectionAsync(Guid userId, Guid collectionId, Guid movieId, CancellationToken cancellationToken = default)
    {
        var collection = await _db.Collections
            .FirstOrDefaultAsync(c => c.Id == collectionId && c.OwnerUserId == userId, cancellationToken)
            ?? throw new NotFoundException("Подборка не найдена.", "COLLECTION_NOT_FOUND");

        var item = await _db.CollectionItems
            .FirstOrDefaultAsync(i => i.CollectionId == collection.Id && i.MovieId == movieId, cancellationToken);

        if (item is not null)
        {
            _db.CollectionItems.Remove(item);
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task ToggleWatchlistAsync(Guid userId, Guid movieId, bool add, CancellationToken cancellationToken = default)
    {
        var watchlist = await _db.Collections
            .FirstOrDefaultAsync(c => c.OwnerUserId == userId && c.Type == CollectionType.Watchlist, cancellationToken);

        if (watchlist is null)
        {
            watchlist = new Collection
            {
                OwnerUserId = userId,
                Title = "Избранное",
                Type = CollectionType.Watchlist
            };
            _db.Collections.Add(watchlist);
            await _db.SaveChangesAsync(cancellationToken);
        }

        if (add)
        {
            await AddMovieToCollectionAsync(userId, watchlist.Id, movieId, cancellationToken);
        }
        else
        {
            await RemoveMovieFromCollectionAsync(userId, watchlist.Id, movieId, cancellationToken);
        }
    }

    public async Task<IReadOnlyList<NotificationDto>> GetNotificationsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        return await _db.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAtUtc)
            .Take(50)
            .Select(n => new NotificationDto(n.Id, n.Type, n.Title, n.Message, n.IsRead, n.CreatedAtUtc))
            .ToListAsync(cancellationToken);
    }

    public async Task MarkNotificationReadAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default)
    {
        var notification = await _db.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Уведомление не найдено.", "NOTIFICATION_NOT_FOUND");

        notification.IsRead = true;
        await _db.SaveChangesAsync(cancellationToken);
    }

    private static CollectionDto MapCollection(Collection c) => new(
        c.Id,
        c.Title,
        c.Type,
        c.Description,
        c.Items
            .Where(i => i.Movie is not null && i.Movie.IsPublished)
            .OrderBy(i => i.SortOrder)
            .Select(i => CatalogService.MapListItem(i.Movie!))
            .ToList());
}
