using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;

namespace CineRent.Domain.Entities;

public class Collection
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? OwnerUserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public CollectionType Type { get; set; }
    public string? Description { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public User? OwnerUser { get; set; }
    public ICollection<CollectionItem> Items { get; set; } = new List<CollectionItem>();
}

public class CollectionItem
{
    public Guid CollectionId { get; set; }
    public Guid MovieId { get; set; }
    public int SortOrder { get; set; }

    public Collection? Collection { get; set; }
    public Movie? Movie { get; set; }
}

public class WatchHistoryItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid MovieId { get; set; }
    public int PositionSeconds { get; set; }
    public bool IsCompleted { get; set; }
    public DateTimeOffset LastWatchedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public User? User { get; set; }
    public Movie? Movie { get; set; }

    public void UpdateProgress(int positionSeconds, int movieDurationMinutes)
    {
        if (positionSeconds < 0)
        {
            throw new DomainException("Позиция просмотра не может быть отрицательной.", "INVALID_POSITION");
        }

        int maxSeconds = Math.Max(1, movieDurationMinutes * 60);
        PositionSeconds = Math.Min(positionSeconds, maxSeconds);
        LastWatchedAtUtc = DateTimeOffset.UtcNow;

        if (PositionSeconds >= maxSeconds * 0.9)
        {
            IsCompleted = true;
        }
    }
}

public class Review
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid MovieId { get; set; }
    public int Rating { get; set; }
    public string Comment { get; set; } = string.Empty;
    public ReviewStatus Status { get; set; } = ReviewStatus.Published;
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public User? User { get; set; }
    public Movie? Movie { get; set; }
    public ICollection<ReviewReport> Reports { get; set; } = new List<ReviewReport>();

    public void SetRatingAndComment(int rating, string comment)
    {
        if (rating is < 1 or > 10)
        {
            throw new DomainException("Оценка должна быть целым числом от 1 до 10.", "INVALID_RATING");
        }

        Rating = rating;
        Comment = comment?.Trim() ?? string.Empty;
        UpdatedAtUtc = DateTimeOffset.UtcNow;
    }
}

public class ReviewReport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ReviewId { get; set; }
    public Guid ReporterUserId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public ReportStatus Status { get; set; } = ReportStatus.Open;
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public Review? Review { get; set; }
    public User? ReporterUser { get; set; }
}

public class Notification
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public NotificationType Type { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public User? User { get; set; }
}
