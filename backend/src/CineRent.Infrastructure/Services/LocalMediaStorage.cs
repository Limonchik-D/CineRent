using CineRent.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace CineRent.Infrastructure.Services;

public sealed class LocalMediaStorage : IMediaStorage
{
    private readonly string _mediaRoot;

    public LocalMediaStorage(IConfiguration configuration)
    {
        string configured = configuration["Media:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "media");
        _mediaRoot = Path.GetFullPath(configured);
    }

    public string? ResolveVideoPhysicalPath(string videoAssetKey)
    {
        if (string.IsNullOrWhiteSpace(videoAssetKey))
        {
            return null;
        }

        string safeFileName = Path.GetFileName(videoAssetKey);
        string candidate = Path.GetFullPath(Path.Combine(_mediaRoot, safeFileName));

        if (!candidate.StartsWith(_mediaRoot, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        if (File.Exists(candidate))
        {
            return candidate;
        }

        string fallback = Path.Combine(_mediaRoot, "sample.mp4");
        return File.Exists(fallback) ? fallback : null;
    }
}
