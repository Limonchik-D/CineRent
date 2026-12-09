using System.Net.Http.Headers;
using System.Text.Json;
using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace CineRent.Infrastructure.Services;

public sealed partial class TmdbCatalogService : ITmdbService
{
    private readonly HttpClient _http;
    private readonly IMemoryCache _cache;
    private readonly IConfiguration _config;
    private readonly ILogger<TmdbCatalogService> _logger;

    public TmdbCatalogService(
        HttpClient http,
        IMemoryCache cache,
        IConfiguration config,
        ILogger<TmdbCatalogService> logger)
    {
        _http = http;
        _cache = cache;
        _config = config;
        _logger = logger;

        if (_http.BaseAddress is null)
        {
            _http.BaseAddress = new Uri("https://api.themoviedb.org/3/");
        }
        _http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        _http.Timeout = TimeSpan.FromSeconds(10);
    }

    private string? AccessToken => _config["Tmdb:ReadAccessToken"]?.Trim();
    private string Region => _config["Tmdb:Region"]?.Trim() ?? "MD";
    private string ImageBaseUrl => (_config["Tmdb:ImageBaseUrl"]?.Trim() ?? "https://image.tmdb.org/t/p").TrimEnd('/');
    private TimeSpan CacheTtl => TimeSpan.FromHours(
        int.TryParse(_config["Tmdb:CacheHours"], out int h) && h > 0 ? h : 6);

    public async Task<IReadOnlyList<TmdbSearchResultDto>> SearchAsync(string query, CancellationToken cancellationToken = default)
    {
        string normalized = query.Trim();
        if (normalized.Length < 2 || string.IsNullOrWhiteSpace(AccessToken))
        {
            return Array.Empty<TmdbSearchResultDto>();
        }

        string cacheKey = $"tmdb:search:{normalized.ToLowerInvariant()}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<TmdbSearchResultDto>? cached) && cached is not null)
        {
            return cached;
        }

        try
        {
            using var doc = await SendGetAsync($"search/multi?query={Uri.EscapeDataString(normalized)}&language=ru-RU&include_adult=false", cancellationToken);
            if (doc is null || !doc.RootElement.TryGetProperty("results", out var results))
            {
                return Array.Empty<TmdbSearchResultDto>();
            }

            var items = new List<TmdbSearchResultDto>();
            foreach (var el in results.EnumerateArray())
            {
                string mediaType = el.TryGetProperty("media_type", out var mt) ? mt.GetString() ?? "" : "";
                // Filter strictly to movie & tv; exclude "person" results from TMDB multi-search.
                if (!string.Equals(mediaType, "movie", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(mediaType, "tv", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var parsed = ParseSearchItem(el, mediaType.ToLowerInvariant());
                if (parsed is not null)
                {
                    items.Add(parsed);
                }

                if (items.Count >= 12)
                {
                    break;
                }
            }

            _cache.Set(cacheKey, items, CacheTtl);
            return items;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogTmdbWarning(ex, $"TMDB search lookup failed for query {normalized}");
            return Array.Empty<TmdbSearchResultDto>();
        }
    }

    public async Task<TmdbMovieDetailsDto?> GetDetailsAsync(int tmdbId, string mediaType = "movie", CancellationToken cancellationToken = default)
    {
        if (tmdbId <= 0 || string.IsNullOrWhiteSpace(AccessToken))
        {
            return null;
        }

        string safeType = string.Equals(mediaType, "tv", StringComparison.OrdinalIgnoreCase) ? "tv" : "movie";
        string cacheKey = $"tmdb:details:{safeType}:{tmdbId}";
        if (_cache.TryGetValue(cacheKey, out TmdbMovieDetailsDto? cached) && cached is not null)
        {
            return cached;
        }

        try
        {
            string append = safeType == "movie"
                ? "credits,external_ids,release_dates"
                : "credits,external_ids,content_ratings";

            using var doc = await SendGetAsync($"{safeType}/{tmdbId}?language=ru-RU&append_to_response={append}", cancellationToken);
            if (doc is null)
            {
                return null;
            }

            var root = doc.RootElement;
            string title = GetString(root, safeType == "movie" ? "title" : "name") ?? $"TMDB #{tmdbId}";
            string overview = GetString(root, "overview") ?? string.Empty;

            // Fallback to en-US overview when Russian overview is missing on TMDB.
            if (string.IsNullOrWhiteSpace(overview))
            {
                using var enDoc = await SendGetAsync($"{safeType}/{tmdbId}?language=en-US", cancellationToken);
                if (enDoc is not null)
                {
                    overview = GetString(enDoc.RootElement, "overview") ?? string.Empty;
                }
            }

            DateOnly? releaseDate = TryParseDate(GetString(root, safeType == "movie" ? "release_date" : "first_air_date"));
            int releaseYear = releaseDate?.Year ?? DateTimeOffset.UtcNow.Year;

            int duration = 120;
            if (safeType == "movie" && root.TryGetProperty("runtime", out var rt) && rt.TryGetInt32(out int runtimeVal) && runtimeVal > 0)
            {
                duration = runtimeVal;
            }
            else if (safeType == "tv" && root.TryGetProperty("episode_run_time", out var ert) && ert.ValueKind == JsonValueKind.Array && ert.GetArrayLength() > 0 && ert[0].TryGetInt32(out int epVal) && epVal > 0)
            {
                duration = epVal;
            }

            int? seasonsCount = safeType == "tv" && root.TryGetProperty("number_of_seasons", out var nos) && nos.TryGetInt32(out int sc)
                ? sc
                : null;

            string director = "Не указан";
            var actors = new List<string>();
            if (root.TryGetProperty("credits", out var credits))
            {
                if (credits.TryGetProperty("crew", out var crew))
                {
                    foreach (var c in crew.EnumerateArray())
                    {
                        if (string.Equals(GetString(c, "job"), "Director", StringComparison.OrdinalIgnoreCase))
                        {
                            director = GetString(c, "name") ?? director;
                            break;
                        }
                    }
                }

                if (credits.TryGetProperty("cast", out var cast))
                {
                    foreach (var a in cast.EnumerateArray())
                    {
                        string? name = GetString(a, "name");
                        if (!string.IsNullOrWhiteSpace(name))
                        {
                            actors.Add(name);
                        }
                        if (actors.Count >= 5) break;
                    }
                }
            }

            if (safeType == "tv" && director == "Не указан" && root.TryGetProperty("created_by", out var creators) && creators.ValueKind == JsonValueKind.Array && creators.GetArrayLength() > 0)
            {
                director = GetString(creators[0], "name") ?? director;
            }

            string? imdbId = null;
            if (root.TryGetProperty("external_ids", out var extIds))
            {
                imdbId = GetString(extIds, "imdb_id");
            }

            var genreNames = new List<string>();
            if (root.TryGetProperty("genres", out var genresEl))
            {
                foreach (var g in genresEl.EnumerateArray())
                {
                    string? gName = GetString(g, "name");
                    if (!string.IsNullOrWhiteSpace(gName))
                    {
                        genreNames.Add(gName);
                    }
                }
            }

            string? posterPath = GetString(root, "poster_path");
            string? backdropPath = GetString(root, "backdrop_path");
            decimal rating = root.TryGetProperty("vote_average", out var va) && va.TryGetDecimal(out decimal r)
                ? Math.Round(r, 1)
                : 7.5m;

            var details = new TmdbMovieDetailsDto(
                tmdbId,
                imdbId,
                safeType,
                title,
                overview,
                director,
                actors,
                releaseYear,
                releaseDate,
                duration,
                "16+",
                posterPath is not null ? $"{ImageBaseUrl}/w500{posterPath}" : null,
                backdropPath is not null ? $"{ImageBaseUrl}/w1280{backdropPath}" : null,
                seasonsCount,
                genreNames,
                rating);

            _cache.Set(cacheKey, details, CacheTtl);
            return details;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogTmdbWarning(ex, $"TMDB details lookup failed for {safeType}/{tmdbId}");
            return null;
        }
    }

    public async Task<IReadOnlyList<TmdbSearchResultDto>> GetUpcomingAsync(CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(AccessToken))
        {
            return Array.Empty<TmdbSearchResultDto>();
        }

        string cacheKey = $"tmdb:upcoming:{Region}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<TmdbSearchResultDto>? cached) && cached is not null)
        {
            return cached;
        }

        try
        {
            using var doc = await SendGetAsync($"movie/upcoming?language=ru-RU&region={Uri.EscapeDataString(Region)}&page=1", cancellationToken);
            if (doc is null || !doc.RootElement.TryGetProperty("results", out var results))
            {
                return Array.Empty<TmdbSearchResultDto>();
            }

            var list = new List<TmdbSearchResultDto>();
            foreach (var el in results.EnumerateArray())
            {
                var item = ParseSearchItem(el, "movie");
                if (item is not null)
                {
                    list.Add(item);
                }
                if (list.Count >= 16) break;
            }

            _cache.Set(cacheKey, list, CacheTtl);
            return list;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogTmdbWarning(ex, $"TMDB upcoming lookup failed for region {Region}");
            return Array.Empty<TmdbSearchResultDto>();
        }
    }

    public async Task<string?> CachePosterLocallyAsync(int tmdbId, string remotePosterUrl, CancellationToken cancellationToken = default)
    {
        bool saveLocal = !string.Equals(_config["Tmdb:SavePostersLocally"], "false", StringComparison.OrdinalIgnoreCase);
        if (!saveLocal || tmdbId <= 0 || !remotePosterUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            return remotePosterUrl;
        }

        try
        {
            // Store under frontend public/posters/tmdb when running locally in repo workspace.
            string? repoPublic = FindFrontendPublicTmdbDir();
            if (repoPublic is null)
            {
                return remotePosterUrl;
            }

            Directory.CreateDirectory(repoPublic);
            string fileName = $"{tmdbId}.jpg";
            string targetPath = Path.Combine(repoPublic, fileName);
            if (File.Exists(targetPath))
            {
                return $"/posters/tmdb/{fileName}";
            }

            using var imgResponse = await _http.GetAsync(remotePosterUrl, cancellationToken);
            if (!imgResponse.IsSuccessStatusCode)
            {
                return remotePosterUrl;
            }

            byte[] bytes = await imgResponse.Content.ReadAsByteArrayAsync(cancellationToken);
            if (bytes.Length == 0)
            {
                return remotePosterUrl;
            }

            await File.WriteAllBytesAsync(targetPath, bytes, cancellationToken);
            return $"/posters/tmdb/{fileName}";
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogTmdbWarning(ex, $"Could not cache TMDB poster locally for {tmdbId}");
            return remotePosterUrl;
        }
    }

    private async Task<JsonDocument?> SendGetAsync(string relativeUrl, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(AccessToken))
        {
            return null;
        }

        using var req = new HttpRequestMessage(HttpMethod.Get, relativeUrl);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", AccessToken);

        using var res = await _http.SendAsync(req, cancellationToken);
        if (!res.IsSuccessStatusCode)
        {
            LogTmdbHttpStatus((int)res.StatusCode, relativeUrl);
            return null;
        }

        await using var stream = await res.Content.ReadAsStreamAsync(cancellationToken);
        return await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
    }

    private TmdbSearchResultDto? ParseSearchItem(JsonElement el, string mediaType)
    {
        if (!el.TryGetProperty("id", out var idEl) || !idEl.TryGetInt32(out int tmdbId))
        {
            return null;
        }

        string title = GetString(el, mediaType == "movie" ? "title" : "name") ?? string.Empty;
        if (string.IsNullOrWhiteSpace(title))
        {
            return null;
        }

        string? originalTitle = GetString(el, mediaType == "movie" ? "original_title" : "original_name");
        string overview = GetString(el, "overview") ?? string.Empty;
        DateOnly? releaseDate = TryParseDate(GetString(el, mediaType == "movie" ? "release_date" : "first_air_date"));
        int year = releaseDate?.Year ?? DateTimeOffset.UtcNow.Year;
        string? posterPath = GetString(el, "poster_path");
        string? backdropPath = GetString(el, "backdrop_path");
        decimal rating = el.TryGetProperty("vote_average", out var va) && va.TryGetDecimal(out decimal r)
            ? Math.Round(r, 1)
            : 0m;

        return new TmdbSearchResultDto(
            tmdbId,
            mediaType,
            title,
            originalTitle,
            overview,
            year,
            releaseDate,
            posterPath is not null ? $"{ImageBaseUrl}/w500{posterPath}" : null,
            backdropPath is not null ? $"{ImageBaseUrl}/w1280{backdropPath}" : null,
            rating);
    }

    private static string? GetString(JsonElement el, string propertyName) =>
        el.TryGetProperty(propertyName, out var prop) && prop.ValueKind == JsonValueKind.String
            ? prop.GetString()
            : null;

    private static DateOnly? TryParseDate(string? raw) =>
        !string.IsNullOrWhiteSpace(raw) && DateOnly.TryParse(raw, out var d) ? d : null;

    private static string? FindFrontendPublicTmdbDir()
    {
        string? current = AppContext.BaseDirectory;
        for (int i = 0; i < 8 && current is not null; i++)
        {
            string candidate = Path.Combine(current, "frontend", "public", "posters");
            if (Directory.Exists(candidate))
            {
                return Path.Combine(candidate, "tmdb");
            }
            current = Directory.GetParent(current)?.FullName;
        }

        string fallback = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "posters", "tmdb");
        return fallback;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "{Message}")]
    private partial void LogTmdbWarning(Exception ex, string message);

    [LoggerMessage(Level = LogLevel.Warning, Message = "TMDB HTTP {StatusCode} for {Url}")]
    private partial void LogTmdbHttpStatus(int statusCode, string url);
}
