using System.Diagnostics;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Services;

namespace CineRent.Tests.Domain;

[TestFixture]
public class ReviewAndRecommendationTests
{
    private ReviewRatingCalculator _ratingCalc = null!;
    private RecommendationScorer _scorer = null!;

    [SetUp]
    public void Setup()
    {
        _ratingCalc = new ReviewRatingCalculator();
        _scorer = new RecommendationScorer();
    }

    [Test]
    public void Recalculate_EmptyOrHiddenReviews_ReturnsZeroWithoutDivideByZero()
    {
        var empty = _ratingCalc.Recalculate(Array.Empty<Review>());
        var onlyHidden = _ratingCalc.Recalculate(new[]
        {
            new Review { Rating = 9, Status = ReviewStatus.Hidden },
            new Review { Rating = 1, Status = ReviewStatus.Deleted }
        });

        Assert.That(empty.AverageRating, Is.EqualTo(0m));
        Assert.That(empty.PublishedReviewsCount, Is.EqualTo(0));
        Assert.That(onlyHidden.AverageRating, Is.EqualTo(0m));
        Assert.That(onlyHidden.PublishedReviewsCount, Is.EqualTo(0));
    }

    [Test]
    public void Recalculate_MixedReviews_IgnoresHiddenAndRoundsToOneDecimal()
    {
        var reviews = new[]
        {
            new Review { Rating = 10, Status = ReviewStatus.Published },
            new Review { Rating = 8, Status = ReviewStatus.Published },
            new Review { Rating = 9, Status = ReviewStatus.Published },
            new Review { Rating = 1, Status = ReviewStatus.Hidden }
        };

        var result = _ratingCalc.Recalculate(reviews);

        Assert.That(result.PublishedReviewsCount, Is.EqualTo(3));
        Assert.That(result.AverageRating, Is.EqualTo(9.0m));
    }

    [Test]
    public void RankForUser_EmptyCatalog_ReturnsEmptyList()
    {
        var profile = new UserPreferenceProfile(
            new Dictionary<int, double> { [1] = 2.0 },
            new Dictionary<string, double>(),
            new HashSet<Guid>());

        var ranked = _scorer.RankForUser(Array.Empty<MovieCandidate>(), profile, 12);

        Assert.That(ranked, Is.Empty);
    }

    [Test]
    public void RankForUser_PrioritizesPreferredGenresAndExcludesWatched()
    {
        var watchedId = Guid.NewGuid();
        var sciFiId = Guid.NewGuid();
        var comedyId = Guid.NewGuid();

        var catalog = new[]
        {
            new MovieCandidate(watchedId, "Watched Sci-Fi", "Nolan", 2020, 9.0m, 100, true, new[] { 1 }),
            new MovieCandidate(sciFiId, "Recommended Sci-Fi", "Nolan", 2022, 8.2m, 50, true, new[] { 1 }),
            new MovieCandidate(comedyId, "Random Comedy", "Other", 2024, 8.5m, 50, true, new[] { 2 })
        };

        var profile = new UserPreferenceProfile(
            new Dictionary<int, double> { [1] = 3.0 },
            new Dictionary<string, double> { ["Nolan"] = 2.0 },
            new HashSet<Guid> { watchedId });

        var ranked = _scorer.RankForUser(catalog, profile, 5);

        Assert.That(ranked.Count, Is.EqualTo(2));
        Assert.That(ranked[0].MovieId, Is.EqualTo(sciFiId));
        Assert.That(ranked.Any(x => x.MovieId == watchedId), Is.False);
    }

    [Test]
    public void RankSimilar_ExcludesTargetAndRanksMatchingGenreAndDirectorHigher()
    {
        var target = new MovieCandidate(Guid.NewGuid(), "Target", "Villeneuve", 2021, 8.4m, 300, true, new[] { 1, 3 });
        var closeMatch = new MovieCandidate(Guid.NewGuid(), "Close", "Villeneuve", 2017, 8.1m, 200, true, new[] { 1, 3 });
        var partialMatch = new MovieCandidate(Guid.NewGuid(), "Partial", "Other", 2020, 7.5m, 100, true, new[] { 1 });
        var unrelated = new MovieCandidate(Guid.NewGuid(), "Unrelated", "Other2", 2023, 9.0m, 500, true, new[] { 4 });

        var similar = _scorer.RankSimilar(target, new[] { target, unrelated, partialMatch, closeMatch }, 6);

        Assert.That(similar.Count, Is.EqualTo(2));
        Assert.That(similar[0].MovieId, Is.EqualTo(closeMatch.MovieId));
        Assert.That(similar[1].MovieId, Is.EqualTo(partialMatch.MovieId));
    }

    [Test]
    public void RankForUser_5000MoviesBenchmark_CompletesUnder100Ms()
    {
        var catalog = Enumerable.Range(1, 5000)
            .Select(i => new MovieCandidate(
                Guid.NewGuid(),
                $"Movie {i}",
                $"Director {i % 100}",
                2000 + (i % 26),
                5.0m + (i % 50) / 10m,
                i * 10,
                true,
                new[] { (i % 8) + 1, ((i + 3) % 8) + 1 }))
            .ToList();

        var profile = new UserPreferenceProfile(
            new Dictionary<int, double> { [1] = 2.5, [4] = 1.5 },
            new Dictionary<string, double> { ["Director 7"] = 2.0 },
            new HashSet<Guid>());

        var sw = Stopwatch.StartNew();
        var result = _scorer.RankForUser(catalog, profile, 12);
        sw.Stop();

        Assert.That(result.Count, Is.EqualTo(12));
        Assert.That(sw.ElapsedMilliseconds, Is.LessThan(100), $"Scoring took {sw.ElapsedMilliseconds} ms");
    }
}
