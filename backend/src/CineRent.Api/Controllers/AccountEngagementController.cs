using CineRent.Api.Extensions;
using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineRent.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/v1")]
public sealed class AccountEngagementController : ControllerBase
{
    private readonly IPlaybackService _playback;
    private readonly IEngagementService _engagement;

    public AccountEngagementController(IPlaybackService playback, IEngagementService engagement)
    {
        _playback = playback;
        _engagement = engagement;
    }

    [HttpGet("me/history")]
    public async Task<ActionResult<IReadOnlyList<WatchHistoryDto>>> GetHistory(CancellationToken ct)
    {
        return Ok(await _playback.GetMyHistoryAsync(User.GetUserId(), ct));
    }

    [HttpGet("me/collections")]
    public async Task<ActionResult<IReadOnlyList<CollectionDto>>> GetCollections(CancellationToken ct)
    {
        return Ok(await _engagement.GetMyCollectionsAsync(User.GetUserId(), ct));
    }

    [HttpPost("me/collections")]
    public async Task<ActionResult<CollectionDto>> CreateCollection([FromBody] CreateCollectionRequest request, CancellationToken ct)
    {
        var created = await _engagement.CreateCollectionAsync(User.GetUserId(), request, ct);
        return CreatedAtAction(nameof(GetCollections), new { id = created.Id }, created);
    }

    [HttpDelete("me/collections/{collectionId:guid}")]
    public async Task<IActionResult> DeleteCollection(Guid collectionId, CancellationToken ct)
    {
        await _engagement.DeleteCollectionAsync(User.GetUserId(), collectionId, ct);
        return NoContent();
    }

    [HttpPost("me/collections/{collectionId:guid}/movies/{movieId:guid}")]
    public async Task<IActionResult> AddToCollection(Guid collectionId, Guid movieId, CancellationToken ct)
    {
        await _engagement.AddMovieToCollectionAsync(User.GetUserId(), collectionId, movieId, ct);
        return NoContent();
    }

    [HttpDelete("me/collections/{collectionId:guid}/movies/{movieId:guid}")]
    public async Task<IActionResult> RemoveFromCollection(Guid collectionId, Guid movieId, CancellationToken ct)
    {
        await _engagement.RemoveMovieFromCollectionAsync(User.GetUserId(), collectionId, movieId, ct);
        return NoContent();
    }

    [HttpPost("me/watchlist/{movieId:guid}")]
    public async Task<IActionResult> AddToWatchlist(Guid movieId, CancellationToken ct)
    {
        await _engagement.ToggleWatchlistAsync(User.GetUserId(), movieId, true, ct);
        return NoContent();
    }

    [HttpDelete("me/watchlist/{movieId:guid}")]
    public async Task<IActionResult> RemoveFromWatchlist(Guid movieId, CancellationToken ct)
    {
        await _engagement.ToggleWatchlistAsync(User.GetUserId(), movieId, false, ct);
        return NoContent();
    }

    [HttpPost("reviews/{reviewId:guid}/report")]
    public async Task<IActionResult> ReportReview(Guid reviewId, [FromBody] ReportReviewRequest request, CancellationToken ct)
    {
        await _engagement.ReportReviewAsync(User.GetUserId(), reviewId, request, ct);
        return Ok(new { message = "Жалоба отправлена на модерацию." });
    }

    [HttpGet("me/notifications")]
    public async Task<ActionResult<IReadOnlyList<NotificationDto>>> GetNotifications(CancellationToken ct)
    {
        return Ok(await _engagement.GetNotificationsAsync(User.GetUserId(), ct));
    }

    [HttpPatch("me/notifications/{notificationId:guid}/read")]
    public async Task<IActionResult> MarkNotificationRead(Guid notificationId, CancellationToken ct)
    {
        await _engagement.MarkNotificationReadAsync(User.GetUserId(), notificationId, ct);
        return NoContent();
    }
}
