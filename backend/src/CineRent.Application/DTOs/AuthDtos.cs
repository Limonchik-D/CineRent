using System.ComponentModel.DataAnnotations;
using CineRent.Domain.Enums;

namespace CineRent.Application.DTOs;

public sealed record RegisterRequest(
    [Required, EmailAddress] string Email,
    [Required, MinLength(8)] string Password,
    [Required, MinLength(2), MaxLength(100)] string DisplayName);

public sealed record RegisterResponse(
    Guid UserId,
    string Email,
    string Message,
    string? DevVerificationCode);

public sealed record VerifyEmailRequest(
    [Required, EmailAddress] string Email,
    [Required] string Code);

public sealed record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password);

public sealed record LoginResponse(
    bool RequiresTwoFactor,
    string? AccessToken,
    string? RefreshToken,
    UserProfileDto? User,
    string? DevTwoFactorCode,
    string? Message);

public sealed record VerifyTwoFactorRequest(
    [Required, EmailAddress] string Email,
    [Required] string Code);

public sealed record DemoOAuthRequest(
    [Required] string Provider,
    [Required, EmailAddress] string Email,
    [Required, MinLength(2)] string DisplayName);

public sealed record RefreshTokenRequest([Required] string RefreshToken);

public sealed record ForgotPasswordRequest([Required, EmailAddress] string Email);

public sealed record ForgotPasswordResponse(string Message, string? DevResetToken);

public sealed record ResetPasswordRequest(
    [Required, EmailAddress] string Email,
    [Required] string Token,
    [Required, MinLength(8)] string NewPassword);

public sealed record UserProfileDto(
    Guid Id,
    string Email,
    string DisplayName,
    UserRole Role,
    bool IsEmailVerified,
    bool TwoFactorEnabled,
    bool NotifyNewReleases,
    bool NotifyPromos);

public sealed record UpdateProfileRequest(
    [Required, MinLength(2), MaxLength(100)] string DisplayName,
    bool NotifyNewReleases,
    bool NotifyPromos);

public sealed record ToggleTwoFactorResponse(bool TwoFactorEnabled);
