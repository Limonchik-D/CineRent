using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Exceptions;
using CineRent.Domain.Services;
using CineRent.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace CineRent.Infrastructure.Services;

public sealed class PlaybackService : IPlaybackService
{
    private readonly AppDbContext _db;
    private readonly IMediaStorage _media;
    private readonly IConfiguration _config;
    private readonly RentalAccessPolicy _accessPolicy = new();

    public PlaybackService(AppDbContext db, IMediaStorage media, IConfiguration config)
    {
        _db = db;
        _media = media;
        _config = config;
    }

    public async Task<string> AuthorizeAndResolveStreamAsync(Guid userId, Guid movieId, CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies.FirstOrDefaultAsync(m => m.Id == movieId && m.IsPublished, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        var check = await CheckAccessAsync(userId, movieId, cancellationToken);
        if (!check.HasAccess)
        {
            throw new ForbiddenException(
                check.DenialMessage ?? "Доступ к просмотру отсутствует.",
                check.DenialCode ?? "NO_ACCESS");
        }

        string path = _media.ResolveVideoPhysicalPath(movie.VideoAssetKey)
            ?? throw new NotFoundException("Видеофайл для фильма не найден на сервере.", "VIDEO_ASSET_MISSING");

        movie.ViewsCount++;
        await _db.SaveChangesAsync(cancellationToken);

        return path;
    }

    public async Task<PlaybackSourceDto> GetPlaybackSourcesAsync(
        Guid userId,
        Guid movieId,
        int season = 1,
        int episode = 1,
        CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies.FirstOrDefaultAsync(m => m.Id == movieId && m.IsPublished, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        var check = await CheckAccessAsync(userId, movieId, cancellationToken);
        if (!check.HasAccess)
        {
            throw new ForbiddenException(
                check.DenialMessage ?? "Доступ к просмотру отсутствует.",
                check.DenialCode ?? "NO_ACCESS");
        }

        int safeSeason = Math.Max(1, season);
        int safeEpisode = Math.Max(1, episode);
        string vidSrcBase = (_config["Playback:VidSrcBaseUrl"]?.Trim() ?? "https://vidsrc.xyz/embed").TrimEnd('/');
        string superEmbedBase = (_config["Playback:SuperEmbedBaseUrl"]?.Trim() ?? "https://multiembed.mov").TrimEnd('/');

        string? vidSrcUrl = null;
        string? superEmbedUrl = null;

        if (movie.TmdbId is > 0)
        {
            bool isTv = string.Equals(movie.MediaType, "tv", StringComparison.OrdinalIgnoreCase);
            if (isTv)
            {
                vidSrcUrl = $"{vidSrcBase}/tv/{movie.TmdbId}/{safeSeason}-{safeEpisode}";
                superEmbedUrl = $"{superEmbedBase}/directstream.php?video_id={movie.TmdbId}&tmdb=1&s={safeSeason}&e={safeEpisode}";
            }
            else
            {
                vidSrcUrl = $"{vidSrcBase}/movie/{movie.TmdbId}";
                superEmbedUrl = $"{superEmbedBase}/?video_id={movie.TmdbId}&tmdb=1";
            }

            movie.ViewsCount++;
            await _db.SaveChangesAsync(cancellationToken);
        }

        return new PlaybackSourceDto(
            movie.Id,
            movie.Title,
            movie.MediaType,
            movie.TmdbId,
            movie.ImdbId,
            movie.SeasonsCount,
            safeSeason,
            safeEpisode,
            vidSrcUrl,
            superEmbedUrl,
            $"/api/v1/movies/{movie.Id}/stream",
            check.HasAccess,
            check.IsPermanent,
            check.ExpiresAtUtc,
            movie.TmdbId is > 0);
    }

    public async Task<WatchHistoryDto> UpdateProgressAsync(Guid userId, Guid movieId, int positionSeconds, CancellationToken cancellationToken = default)
    {
        var movie = await _db.Movies.AsNoTracking().FirstOrDefaultAsync(m => m.Id == movieId && m.IsPublished, cancellationToken)
            ?? throw new NotFoundException("Фильм не найден.", "MOVIE_NOT_FOUND");

        var check = await CheckAccessAsync(userId, movieId, cancellationToken);
        if (!check.HasAccess)
        {
            throw new ForbiddenException(
                check.DenialMessage ?? "Доступ к просмотру отсутствует.",
                check.DenialCode ?? "NO_ACCESS");
        }

        var item = await _db.WatchHistory
            .FirstOrDefaultAsync(w => w.UserId == userId && w.MovieId == movieId, cancellationToken);

        if (item is null)
        {
            item = new WatchHistoryItem
            {
                UserId = userId,
                MovieId = movieId
            };
            _db.WatchHistory.Add(item);
        }

        item.UpdateProgress(positionSeconds, movie.DurationMinutes);
        await _db.SaveChangesAsync(cancellationToken);

        return new WatchHistoryDto(
            movie.Id,
            movie.Title,
            movie.Slug,
            movie.PosterUrl,
            movie.DurationMinutes,
            item.PositionSeconds,
            item.IsCompleted,
            item.LastWatchedAtUtc);
    }

    public async Task<IReadOnlyList<WatchHistoryDto>> GetMyHistoryAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var items = await _db.WatchHistory
            .AsNoTracking()
            .Include(w => w.Movie)
            .Where(w => w.UserId == userId && w.Movie != null)
            .OrderByDescending(w => w.LastWatchedAtUtc)
            .ToListAsync(cancellationToken);

        return items.Select(w => new WatchHistoryDto(
            w.MovieId,
            w.Movie!.Title,
            w.Movie.Slug,
            w.Movie.PosterUrl,
            w.Movie.DurationMinutes,
            w.PositionSeconds,
            w.IsCompleted,
            w.LastWatchedAtUtc)).ToList();
    }

    private async Task<AccessCheckResult> CheckAccessAsync(Guid userId, Guid movieId, CancellationToken cancellationToken)
    {
        var entitlements = await _db.RentalEntitlements
            .AsNoTracking()
            .Where(e => e.UserId == userId && e.MovieId == movieId)
            .ToListAsync(cancellationToken);

        return _accessPolicy.EvaluateWatchAccess(entitlements, DateTimeOffset.UtcNow);
    }
}
