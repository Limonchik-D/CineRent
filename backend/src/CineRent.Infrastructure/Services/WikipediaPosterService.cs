using System.Net.Http.Json;
using System.Text.Json.Serialization;
using CineRent.Application.Interfaces;

namespace CineRent.Infrastructure.Services;

public sealed class WikipediaPosterService : IPosterLookupService
{
    private readonly HttpClient _http;

    public WikipediaPosterService(HttpClient http)
    {
        _http = http;
    }

    public async Task<string?> FindPosterUrlAsync(string movieTitle, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(movieTitle))
        {
            return null;
        }

        string normalized = Uri.EscapeDataString(movieTitle.Trim().Replace(' ', '_'));
        foreach (string lang in new[] { "en", "ru" })
        {
            try
            {
                using var req = new HttpRequestMessage(
                    HttpMethod.Get,
                    $"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{normalized}");
                req.Headers.TryAddWithoutValidation("User-Agent", "CineRentApp/1.0");

                using var resp = await _http.SendAsync(req, cancellationToken);
                if (!resp.IsSuccessStatusCode)
                {
                    continue;
                }

                var summary = await resp.Content.ReadFromJsonAsync<WikiSummaryResponse>(cancellationToken);
                string? url = summary?.Thumbnail?.Source ?? summary?.OriginalImage?.Source;
                if (!string.IsNullOrWhiteSpace(url))
                {
                    return url;
                }
            }
            catch
            {
                // Fallback to local default poster if offline or unreachable
            }
        }

        return null;
    }

    private sealed class WikiSummaryResponse
    {
        [JsonPropertyName("thumbnail")]
        public WikiImage? Thumbnail { get; set; }

        [JsonPropertyName("originalimage")]
        public WikiImage? OriginalImage { get; set; }
    }

    private sealed class WikiImage
    {
        [JsonPropertyName("source")]
        public string? Source { get; set; }
    }
}
