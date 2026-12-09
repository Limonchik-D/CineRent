using CineRent.Domain.Exceptions;

namespace CineRent.Domain.Entities;

public class Genre
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;

    public ICollection<MovieGenre> MovieGenres { get; set; } = new List<MovieGenre>();
}

public class Movie
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Director { get; set; } = string.Empty;
    public string CastCsv { get; set; } = string.Empty;
    public int ReleaseYear { get; set; }
    public int DurationMinutes { get; set; }
    public string AgeRating { get; set; } = "12+";
    public string PosterUrl { get; set; } = string.Empty;
    public string? BackdropUrl { get; set; }
    public string? TrailerUrl { get; set; }
    public string VideoAssetKey { get; set; } = "sample.mp4";
    public int? TmdbId { get; set; }
    public string? ImdbId { get; set; }
    public string MediaType { get; set; } = "movie";
    public DateOnly? ReleaseDate { get; set; }
    public int? SeasonsCount { get; set; }
    public decimal RentalPrice { get; set; }
    public decimal PurchasePrice { get; set; }
    public int RentalDurationHours { get; set; } = 48;
    public decimal AverageRating { get; set; }
    public int ReviewsCount { get; set; }
    public int ViewsCount { get; set; }
    public bool IsPublished { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<MovieGenre> MovieGenres { get; set; } = new List<MovieGenre>();
    public ICollection<Review> Reviews { get; set; } = new List<Review>();

    public void ValidateInvariants()
    {
        if (string.IsNullOrWhiteSpace(Title))
        {
            throw new DomainException("Название фильма обязательно.", "INVALID_TITLE");
        }

        if (ReleaseYear is < 1895 or > 2100)
        {
            throw new DomainException("Некорректный год выпуска.", "INVALID_YEAR");
        }

        if (DurationMinutes <= 0)
        {
            throw new DomainException("Длительность фильма должна быть больше 0.", "INVALID_DURATION");
        }

        if (RentalPrice < 0 || PurchasePrice < 0)
        {
            throw new DomainException("Цена аренды и покупки не может быть отрицательной.", "INVALID_PRICE");
        }

        if (RentalDurationHours <= 0)
        {
            throw new DomainException("Срок аренды должен быть положительным.", "INVALID_RENTAL_DURATION");
        }
    }
}

public class MovieGenre
{
    public Guid MovieId { get; set; }
    public int GenreId { get; set; }

    public Movie? Movie { get; set; }
    public Genre? Genre { get; set; }
}
