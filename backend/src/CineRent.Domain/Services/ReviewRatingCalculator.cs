using CineRent.Domain.Entities;
using CineRent.Domain.Enums;

namespace CineRent.Domain.Services;

public sealed record RatingSummary(decimal AverageRating, int PublishedReviewsCount);

public sealed class ReviewRatingCalculator
{
    public RatingSummary Recalculate(IEnumerable<Review>? reviews)
    {
        if (reviews is null)
        {
            return new RatingSummary(0m, 0);
        }

        long sum = 0;
        int count = 0;
        foreach (var review in reviews)
        {
            if (review is not null && review.Status == ReviewStatus.Published)
            {
                sum += review.Rating;
                count++;
            }
        }

        if (count == 0)
        {
            return new RatingSummary(0m, 0);
        }

        decimal average = Math.Round((decimal)sum / count, 1, MidpointRounding.AwayFromZero);
        return new RatingSummary(average, count);
    }
}
