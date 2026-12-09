using CineRent.Api.Extensions;
using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineRent.Api.Controllers;

[ApiController]
[Route("api/v1")]
public sealed class MoviesController : ControllerBase
{
    private readonly ICatalogService _catalog;
    private readonly IPlaybackService _playback;
    private readonly IEngagementService _engagement;
    private readonly ITmdbService _tmdb;

    public MoviesController(
        ICatalogService catalog,
        IPlaybackService playback,
        IEngagementService engagement,
        ITmdbService tmdb)
    {
        _catalog = catalog;
        _playback = playback;
        _engagement = engagement;
        _tmdb = tmdb;
    }

    [HttpGet("movies")]
    public async Task<ActionResult<PagedResult<MovieListItemDto>>> GetMovies([FromQuery] MovieFilterQuery query, CancellationToken ct)
    {
        return Ok(await _catalog.GetMoviesAsync(query, ct));
    }

    [HttpGet("movies/{slug}")]
    public async Task<ActionResult<MovieDetailDto>> GetMovieBySlug(string slug, CancellationToken ct)
    {
        return Ok(await _catalog.GetMovieBySlugAsync(slug, User.TryGetUserId(), ct));
    }

    [HttpGet("movies/{id:guid}/similar")]
    public async Task<ActionResult<IReadOnlyList<MovieListItemDto>>> GetSimilar(Guid id, CancellationToken ct)
    {
        return Ok(await _catalog.GetSimilarMoviesAsync(id, ct));
    }

    [HttpGet("recommendations")]
    public async Task<ActionResult<IReadOnlyList<MovieListItemDto>>> GetRecommendations(CancellationToken ct)
    {
        return Ok(await _catalog.GetRecommendationsAsync(User.TryGetUserId(), ct));
    }

    [HttpGet("genres")]
    public async Task<ActionResult<IReadOnlyList<GenreDto>>> GetGenres(CancellationToken ct)
    {
        return Ok(await _catalog.GetGenresAsync(ct));
    }

    [HttpGet("collections/editorial")]
    public async Task<ActionResult<IReadOnlyList<CollectionDto>>> GetEditorialCollections(CancellationToken ct)
    {
        return Ok(await _catalog.GetEditorialCollectionsAsync(ct));
    }

    [HttpGet("movies/upcoming")]
    public async Task<ActionResult<IReadOnlyList<TmdbSearchResultDto>>> GetUpcoming(CancellationToken ct)
    {
        return Ok(await _tmdb.GetUpcomingAsync(ct));
    }

    [Authorize]
    [HttpGet("movies/{id:guid}/playback")]
    public async Task<ActionResult<PlaybackSourceDto>> GetPlaybackSources(
        Guid id,
        [FromQuery] int season = 1,
        [FromQuery] int episode = 1,
        CancellationToken ct = default)
    {
        return Ok(await _playback.GetPlaybackSourcesAsync(User.GetUserId(), id, season, episode, ct));
    }

    [Authorize]
    [HttpGet("movies/{id:guid}/stream")]
    public async Task<IActionResult> StreamMovie(Guid id, CancellationToken ct)
    {
        string physicalPath = await _playback.AuthorizeAndResolveStreamAsync(User.GetUserId(), id, ct);
        return PhysicalFile(physicalPath, "video/mp4", enableRangeProcessing: true);
    }

    [Authorize]
    [HttpPut("movies/{id:guid}/progress")]
    public async Task<ActionResult<WatchHistoryDto>> UpdateProgress(Guid id, [FromBody] UpdateProgressRequest request, CancellationToken ct)
    {
        return Ok(await _playback.UpdateProgressAsync(User.GetUserId(), id, request.PositionSeconds, ct));
    }

    [Authorize]
    [HttpPost("movies/{id:guid}/reviews")]
    public async Task<ActionResult<ReviewDto>> UpsertReview(Guid id, [FromBody] CreateReviewRequest request, CancellationToken ct)
    {
        return Ok(await _engagement.UpsertReviewAsync(User.GetUserId(), id, request, ct));
    }
}
