using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineRent.Api.Controllers;

[Authorize(Roles = "Admin")]
[ApiController]
[Route("api/v1/admin")]
public sealed class AdminController : ControllerBase
{
    private readonly IAdminService _admin;
    private readonly IPosterLookupService _posterLookup;
    private readonly ITmdbService _tmdb;

    public AdminController(IAdminService admin, IPosterLookupService posterLookup, ITmdbService tmdb)
    {
        _admin = admin;
        _posterLookup = posterLookup;
        _tmdb = tmdb;
    }

    [HttpGet("movies/lookup-poster")]
    public async Task<ActionResult<object>> LookupPoster([FromQuery] string title, CancellationToken ct)
    {
        string? posterUrl = await _posterLookup.FindPosterUrlAsync(title, ct);
        return Ok(new { posterUrl });
    }

    [HttpGet("tmdb/search")]
    public async Task<ActionResult<IReadOnlyList<TmdbSearchResultDto>>> SearchTmdb([FromQuery] string q, CancellationToken ct)
    {
        return Ok(await _tmdb.SearchAsync(q ?? string.Empty, ct));
    }

    [HttpGet("tmdb/details/{mediaType}/{tmdbId:int}")]
    public async Task<ActionResult<TmdbMovieDetailsDto>> GetTmdbDetails(string mediaType, int tmdbId, CancellationToken ct)
    {
        var details = await _tmdb.GetDetailsAsync(tmdbId, mediaType, ct);
        return details is null ? NotFound() : Ok(details);
    }

    [HttpPost("movies")]
    public async Task<ActionResult<MovieDetailDto>> CreateMovie([FromBody] UpsertMovieRequest request, CancellationToken ct)
    {
        var created = await _admin.CreateMovieAsync(request, ct);
        return Created($"/api/v1/movies/{created.Slug}", created);
    }

    [HttpPut("movies/{id:guid}")]
    public async Task<ActionResult<MovieDetailDto>> UpdateMovie(Guid id, [FromBody] UpsertMovieRequest request, CancellationToken ct)
    {
        return Ok(await _admin.UpdateMovieAsync(id, request, ct));
    }

    [HttpDelete("movies/{id:guid}")]
    public async Task<IActionResult> DeleteMovie(Guid id, CancellationToken ct)
    {
        await _admin.DeleteMovieAsync(id, ct);
        return NoContent();
    }

    [HttpGet("promo-codes")]
    public async Task<ActionResult<IReadOnlyList<PromoCodeDto>>> GetPromoCodes(CancellationToken ct)
    {
        return Ok(await _admin.GetPromoCodesAsync(ct));
    }

    [HttpPost("promo-codes")]
    public async Task<ActionResult<PromoCodeDto>> CreatePromoCode([FromBody] CreatePromoCodeRequest request, CancellationToken ct)
    {
        return Ok(await _admin.CreatePromoCodeAsync(request, ct));
    }

    [HttpPatch("promo-codes/{id:guid}")]
    public async Task<ActionResult<PromoCodeDto>> UpdatePromoCode(Guid id, [FromBody] UpdatePromoCodeRequest request, CancellationToken ct)
    {
        return Ok(await _admin.UpdatePromoCodeAsync(id, request, ct));
    }

    [Authorize(Roles = "Admin,Support")]
    [HttpGet("reports/complaints")]
    public async Task<ActionResult<IReadOnlyList<AdminReportComplaintDto>>> GetComplaints(CancellationToken ct)
    {
        return Ok(await _admin.GetComplaintsAsync(ct));
    }

    [Authorize(Roles = "Admin,Support")]
    [HttpPatch("reports/complaints/{id:guid}")]
    public async Task<IActionResult> ResolveComplaint(Guid id, [FromBody] ResolveComplaintRequest request, CancellationToken ct)
    {
        await _admin.ResolveComplaintAsync(id, request, ct);
        return NoContent();
    }

    [HttpGet("users")]
    public async Task<ActionResult<IReadOnlyList<AdminUserDto>>> GetUsers(CancellationToken ct)
    {
        return Ok(await _admin.GetUsersAsync(ct));
    }

    [HttpPatch("users/{id:guid}")]
    public async Task<ActionResult<AdminUserDto>> UpdateUser(Guid id, [FromBody] UpdateUserAdminRequest request, CancellationToken ct)
    {
        return Ok(await _admin.UpdateUserAsync(id, request, ct));
    }

    [HttpGet("analytics")]
    public async Task<ActionResult<AdminAnalyticsDto>> GetAnalytics(
        [FromQuery] DateTimeOffset? fromUtc,
        [FromQuery] DateTimeOffset? toUtc,
        CancellationToken ct)
    {
        return Ok(await _admin.GetAnalyticsAsync(fromUtc, toUtc, ct));
    }

    [HttpGet("analytics/export")]
    public async Task<IActionResult> ExportAnalyticsCsv(
        [FromQuery] DateTimeOffset? fromUtc,
        [FromQuery] DateTimeOffset? toUtc,
        CancellationToken ct)
    {
        byte[] csvBytes = await _admin.ExportAnalyticsCsvAsync(fromUtc, toUtc, ct);
        return File(csvBytes, "text/csv; charset=utf-8", $"cinerent-report-{DateTimeOffset.UtcNow:yyyyMMdd}.csv");
    }
}
