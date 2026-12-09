using System.Security.Claims;

namespace CineRent.Api.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal principal)
    {
        string? raw = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(raw, out Guid id)
            ? id
            : throw new UnauthorizedAccessException("Некорректный идентификатор пользователя в токене.");
    }

    public static Guid? TryGetUserId(this ClaimsPrincipal principal)
    {
        string? raw = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(raw, out Guid id) ? id : null;
    }
}
