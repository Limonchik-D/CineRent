using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using CineRent.Domain.Exceptions;
using CineRent.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CineRent.Infrastructure.Services;

public sealed class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly ITokenService _tokens;

    public AuthService(AppDbContext db, IPasswordHasher hasher, ITokenService tokens)
    {
        _db = db;
        _hasher = hasher;
        _tokens = tokens;
    }

    public async Task<RegisterResponse> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        bool exists = await _db.Users.AnyAsync(u => u.Email == email, cancellationToken);
        if (exists)
        {
            throw new ConflictException("Пользователь с таким email уже зарегистрирован.", "EMAIL_EXISTS");
        }

        var user = new User
        {
            Email = email,
            PasswordHash = _hasher.Hash(request.Password),
            DisplayName = request.DisplayName.Trim(),
            Role = UserRole.User,
            IsEmailVerified = false
        };

        string rawCode = _tokens.GenerateSixDigitCode();
        var verifyToken = new AuthToken
        {
            UserId = user.Id,
            Type = AuthTokenType.EmailVerify,
            TokenHash = _tokens.HashToken(rawCode),
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(15)
        };

        var watchlist = new Collection
        {
            OwnerUserId = user.Id,
            Title = "Избранное",
            Type = CollectionType.Watchlist
        };

        _db.Users.Add(user);
        _db.AuthTokens.Add(verifyToken);
        _db.Collections.Add(watchlist);
        await _db.SaveChangesAsync(cancellationToken);

        return new RegisterResponse(
            user.Id,
            user.Email,
            "Регистрация прошла успешно. Подтвердите email кодом.",
            rawCode);
    }

    public async Task VerifyEmailAsync(VerifyEmailRequest request, CancellationToken cancellationToken = default)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        if (user.IsEmailVerified)
        {
            return;
        }

        string hash = _tokens.HashToken(request.Code.Trim());
        var now = DateTimeOffset.UtcNow;

        var token = await _db.AuthTokens
            .Where(t => t.UserId == user.Id && t.Type == AuthTokenType.EmailVerify && t.UsedAtUtc == null)
            .OrderByDescending(t => t.ExpiresAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (token is null || token.ExpiresAtUtc < now || token.TokenHash != hash)
        {
            throw new DomainException("Неверный или просроченный код подтверждения.", "INVALID_VERIFICATION_CODE");
        }

        token.UsedAtUtc = now;
        user.IsEmailVerified = true;
        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken)
            ?? throw new DomainException("Неверный email или пароль.", "INVALID_CREDENTIALS");

        if (user.IsBlocked)
        {
            throw new ForbiddenException("Учётная запись заблокирована администратором.", "USER_BLOCKED");
        }

        var now = DateTimeOffset.UtcNow;
        if (user.LockoutUntilUtc.HasValue && user.LockoutUntilUtc.Value > now)
        {
            throw new ForbiddenException("Слишком много неудачных попыток входа. Повторите позже.", "ACCOUNT_LOCKED");
        }

        if (!_hasher.Verify(request.Password, user.PasswordHash))
        {
            user.FailedLoginAttempts++;
            if (user.FailedLoginAttempts >= 5)
            {
                user.LockoutUntilUtc = now.AddMinutes(5);
                user.FailedLoginAttempts = 0;
            }

            await _db.SaveChangesAsync(cancellationToken);
            throw new DomainException("Неверный email или пароль.", "INVALID_CREDENTIALS");
        }

        user.FailedLoginAttempts = 0;
        user.LockoutUntilUtc = null;

        if (user.TwoFactorEnabled)
        {
            string raw2Fa = _tokens.GenerateSixDigitCode();
            _db.AuthTokens.Add(new AuthToken
            {
                UserId = user.Id,
                Type = AuthTokenType.TwoFactor,
                TokenHash = _tokens.HashToken(raw2Fa),
                ExpiresAtUtc = now.AddMinutes(10)
            });

            await _db.SaveChangesAsync(cancellationToken);
            return new LoginResponse(true, null, null, null, raw2Fa, "Требуется подтверждение 2FA.");
        }

        return await IssueSessionTokensAsync(user, cancellationToken);
    }

    public async Task<LoginResponse> VerifyTwoFactorAsync(VerifyTwoFactorRequest request, CancellationToken cancellationToken = default)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        var now = DateTimeOffset.UtcNow;
        var token = await _db.AuthTokens
            .Where(t => t.UserId == user.Id && t.Type == AuthTokenType.TwoFactor && t.UsedAtUtc == null)
            .OrderByDescending(t => t.ExpiresAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (token is null || token.ExpiresAtUtc < now)
        {
            throw new ForbiddenException("Код 2FA отсутствует или истёк.", "TWO_FACTOR_EXPIRED");
        }

        string hash = _tokens.HashToken(request.Code.Trim());
        if (token.TokenHash != hash)
        {
            token.FailedAttempts++;
            if (token.FailedAttempts >= 3)
            {
                token.UsedAtUtc = now;
            }

            await _db.SaveChangesAsync(cancellationToken);
            throw new ForbiddenException("Неверный код 2FA.", "INVALID_TWO_FACTOR_CODE");
        }

        token.UsedAtUtc = now;
        await _db.SaveChangesAsync(cancellationToken);
        return await IssueSessionTokensAsync(user, cancellationToken);
    }

    public async Task<LoginResponse> DemoOAuthAsync(DemoOAuthRequest request, CancellationToken cancellationToken = default)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken);

        if (user is null)
        {
            user = new User
            {
                Email = email,
                PasswordHash = _hasher.Hash(_tokens.GenerateSecureRandomToken()),
                DisplayName = request.DisplayName.Trim(),
                Role = UserRole.User,
                IsEmailVerified = true
            };
            _db.Users.Add(user);
            _db.Collections.Add(new Collection
            {
                OwnerUserId = user.Id,
                Title = "Избранное",
                Type = CollectionType.Watchlist
            });
            await _db.SaveChangesAsync(cancellationToken);
        }
        else if (user.IsBlocked)
        {
            throw new ForbiddenException("Учётная запись заблокирована администратором.", "USER_BLOCKED");
        }

        return await IssueSessionTokensAsync(user, cancellationToken);
    }

    public async Task<LoginResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default)
    {
        string hash = _tokens.HashToken(request.RefreshToken.Trim());
        var now = DateTimeOffset.UtcNow;

        var token = await _db.AuthTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(
                t => t.Type == AuthTokenType.Refresh && t.TokenHash == hash && t.UsedAtUtc == null,
                cancellationToken);

        if (token is null || token.ExpiresAtUtc < now || token.User is null || token.User.IsBlocked)
        {
            throw new ForbiddenException("Недействительный или истёкший refresh-токен.", "INVALID_REFRESH_TOKEN");
        }

        token.UsedAtUtc = now;
        await _db.SaveChangesAsync(cancellationToken);
        return await IssueSessionTokensAsync(token.User, cancellationToken);
    }

    public async Task<ForgotPasswordResponse> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken = default)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken);
        if (user is null)
        {
            return new ForgotPasswordResponse("Если аккаунт существует, инструкции по сбросу пароля сформированы.", null);
        }

        string rawToken = _tokens.GenerateSecureRandomToken();
        _db.AuthTokens.Add(new AuthToken
        {
            UserId = user.Id,
            Type = AuthTokenType.PasswordReset,
            TokenHash = _tokens.HashToken(rawToken),
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(30)
        });
        await _db.SaveChangesAsync(cancellationToken);

        return new ForgotPasswordResponse("Если аккаунт существует, инструкции по сбросу пароля сформированы.", rawToken);
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        string hash = _tokens.HashToken(request.Token.Trim());
        var now = DateTimeOffset.UtcNow;

        var token = await _db.AuthTokens
            .Where(t => t.UserId == user.Id && t.Type == AuthTokenType.PasswordReset && t.UsedAtUtc == null)
            .OrderByDescending(t => t.ExpiresAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (token is null || token.ExpiresAtUtc < now || token.TokenHash != hash)
        {
            throw new DomainException("Недействительный или просроченный токен сброса пароля.", "INVALID_RESET_TOKEN");
        }

        token.UsedAtUtc = now;
        user.PasswordHash = _hasher.Hash(request.NewPassword);
        user.FailedLoginAttempts = 0;
        user.LockoutUntilUtc = null;
        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        return MapProfile(user);
    }

    public async Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        user.DisplayName = request.DisplayName.Trim();
        user.NotifyNewReleases = request.NotifyNewReleases;
        user.NotifyPromos = request.NotifyPromos;
        await _db.SaveChangesAsync(cancellationToken);

        return MapProfile(user);
    }

    public async Task<ToggleTwoFactorResponse> ToggleTwoFactorAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("Пользователь не найден.", "USER_NOT_FOUND");

        user.TwoFactorEnabled = !user.TwoFactorEnabled;
        await _db.SaveChangesAsync(cancellationToken);

        return new ToggleTwoFactorResponse(user.TwoFactorEnabled);
    }

    private async Task<LoginResponse> IssueSessionTokensAsync(User user, CancellationToken cancellationToken)
    {
        string accessToken = _tokens.GenerateAccessToken(user);
        string rawRefresh = _tokens.GenerateSecureRandomToken();

        _db.AuthTokens.Add(new AuthToken
        {
            UserId = user.Id,
            Type = AuthTokenType.Refresh,
            TokenHash = _tokens.HashToken(rawRefresh),
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(14)
        });

        await _db.SaveChangesAsync(cancellationToken);

        return new LoginResponse(false, accessToken, rawRefresh, MapProfile(user), null, "Вход выполнен.");
    }

    private static UserProfileDto MapProfile(User u) => new(
        u.Id,
        u.Email,
        u.DisplayName,
        u.Role,
        u.IsEmailVerified,
        u.TwoFactorEnabled,
        u.NotifyNewReleases,
        u.NotifyPromos);
}
