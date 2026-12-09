using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;

namespace CineRent.Tests.Domain;

[TestFixture]
public class EntityInvariantTests
{
    [Test]
    public void MovieValidateInvariants_InvalidPriceOrDuration_ThrowsDomainException()
    {
        var badPrice = new Movie
        {
            Title = "Test",
            ReleaseYear = 2024,
            DurationMinutes = 120,
            RentalPrice = -10m,
            PurchasePrice = 200m
        };

        var badDuration = new Movie
        {
            Title = "Test",
            ReleaseYear = 2024,
            DurationMinutes = 0,
            RentalPrice = 100m,
            PurchasePrice = 200m
        };

        Assert.Throws<DomainException>(() => badPrice.ValidateInvariants());
        Assert.Throws<DomainException>(() => badDuration.ValidateInvariants());
    }

    [Test]
    public void WatchHistoryUpdateProgress_AtNinetyPercent_MarksCompleted()
    {
        var item = new WatchHistoryItem();

        item.UpdateProgress(5399, 100); // 6000s total -> 89.98%
        Assert.That(item.IsCompleted, Is.False);

        item.UpdateProgress(5400, 100); // 90.0%
        Assert.That(item.IsCompleted, Is.True);
        Assert.That(item.PositionSeconds, Is.EqualTo(5400));
    }

    [Test]
    public void ReviewSetRatingAndComment_OutOfRangeRating_ThrowsDomainException()
    {
        var review = new Review();

        Assert.Throws<DomainException>(() => review.SetRatingAndComment(0, "Bad"));
        Assert.Throws<DomainException>(() => review.SetRatingAndComment(11, "Too high"));

        review.SetRatingAndComment(8, "  Хороший фильм  ");
        Assert.That(review.Rating, Is.EqualTo(8));
        Assert.That(review.Comment, Is.EqualTo("Хороший фильм"));
    }

    [Test]
    public void PromoCodeValidateInvariants_PercentOver100_ThrowsDomainException()
    {
        var promo = new PromoCode
        {
            Code = "MEGA150",
            DiscountType = DiscountType.Percent,
            DiscountValue = 150m,
            MaxUses = 10,
            ValidFromUtc = DateTimeOffset.UtcNow,
            ValidUntilUtc = DateTimeOffset.UtcNow.AddDays(1)
        };

        Assert.Throws<DomainException>(() => promo.ValidateInvariants());
    }
}
