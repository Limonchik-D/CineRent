namespace CineRent.Domain.Services;

public sealed record MovieCandidate(
    Guid MovieId,
    string Title,
    string Director,
    int ReleaseYear,
    decimal AverageRating,
    int ViewsCount,
    bool IsPublished,
    IReadOnlyCollection<int> GenreIds);

public sealed record UserPreferenceProfile(
    IReadOnlyDictionary<int, double> GenreWeights,
    IReadOnlyDictionary<string, double> DirectorWeights,
    IReadOnlySet<Guid> ExcludedMovieIds);

public sealed record MovieRecommendationScore(Guid MovieId, double Score);

public sealed class RecommendationScorer
{
    public IReadOnlyList<MovieRecommendationScore> RankForUser(
        IEnumerable<MovieCandidate> catalog,
        UserPreferenceProfile profile,
        int limit = 12)
    {
        ArgumentNullException.ThrowIfNull(catalog);
        ArgumentNullException.ThrowIfNull(profile);

        if (limit <= 0)
        {
            return Array.Empty<MovieRecommendationScore>();
        }

        bool hasHistory = profile.GenreWeights.Count > 0 || profile.DirectorWeights.Count > 0;
        var scored = new List<MovieRecommendationScore>();

        foreach (var movie in catalog)
        {
            if (!movie.IsPublished || profile.ExcludedMovieIds.Contains(movie.MovieId))
            {
                continue;
            }

            double score = (double)movie.AverageRating * 1.5 + Math.Log10(Math.Max(1, movie.ViewsCount + 1)) * 0.8;

            if (hasHistory)
            {
                double genreScore = 0;
                foreach (int genreId in movie.GenreIds)
                {
                    if (profile.GenreWeights.TryGetValue(genreId, out double weight))
                    {
                        genreScore += weight;
                    }
                }

                double directorScore = 0;
                if (!string.IsNullOrWhiteSpace(movie.Director) &&
                    profile.DirectorWeights.TryGetValue(movie.Director.Trim(), out double dirWeight))
                {
                    directorScore = dirWeight;
                }

                score += genreScore * 4.0 + directorScore * 3.0;
            }
            else
            {
                score += movie.ReleaseYear >= DateTimeOffset.UtcNow.Year - 2 ? 2.0 : 0.0;
            }

            scored.Add(new MovieRecommendationScore(movie.MovieId, Math.Round(score, 4)));
        }

        return scored
            .OrderByDescending(s => s.Score)
            .ThenBy(s => s.MovieId)
            .Take(limit)
            .ToList();
    }

    public IReadOnlyList<MovieRecommendationScore> RankSimilar(
        MovieCandidate target,
        IEnumerable<MovieCandidate> catalog,
        int limit = 6)
    {
        ArgumentNullException.ThrowIfNull(target);
        ArgumentNullException.ThrowIfNull(catalog);

        if (limit <= 0)
        {
            return Array.Empty<MovieRecommendationScore>();
        }

        var targetGenres = new HashSet<int>(target.GenreIds);
        var scored = new List<MovieRecommendationScore>();

        foreach (var movie in catalog)
        {
            if (!movie.IsPublished || movie.MovieId == target.MovieId)
            {
                continue;
            }

            int sharedGenres = 0;
            foreach (int genreId in movie.GenreIds)
            {
                if (targetGenres.Contains(genreId))
                {
                    sharedGenres++;
                }
            }

            if (sharedGenres == 0 && !string.Equals(movie.Director, target.Director, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            double directorBonus = string.Equals(movie.Director, target.Director, StringComparison.OrdinalIgnoreCase)
                ? 3.5
                : 0.0;

            double ratingProximity = Math.Max(0.0, 2.0 - (double)Math.Abs(movie.AverageRating - target.AverageRating) * 0.4);
            double score = sharedGenres * 5.0 + directorBonus + ratingProximity + (double)movie.AverageRating * 0.25;

            scored.Add(new MovieRecommendationScore(movie.MovieId, Math.Round(score, 4)));
        }

        return scored
            .OrderByDescending(s => s.Score)
            .ThenBy(s => s.MovieId)
            .Take(limit)
            .ToList();
    }
}
