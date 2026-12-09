using CineRent.Api.Extensions;
using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineRent.Api.Controllers;

[ApiController]
[Route("api/v1")]
public sealed class AuthController : ControllerBase
{
    private readonly IAuthService _auth;

    public AuthController(IAuthService auth)
    {
        _auth = auth;
    }

    [HttpPost("auth/register")]
    public async Task<ActionResult<RegisterResponse>> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var result = await _auth.RegisterAsync(request, ct);
        return CreatedAtAction(nameof(GetMe), null, result);
    }

    [HttpPost("auth/verify-email")]
    public async Task<IActionResult> VerifyEmail([FromBody] VerifyEmailRequest request, CancellationToken ct)
    {
        await _auth.VerifyEmailAsync(request, ct);
        return Ok(new { message = "Email успешно подтверждён." });
    }

    [HttpPost("auth/login")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        return Ok(await _auth.LoginAsync(request, ct));
    }

    [HttpPost("auth/2fa/verify")]
    public async Task<ActionResult<LoginResponse>> VerifyTwoFactor([FromBody] VerifyTwoFactorRequest request, CancellationToken ct)
    {
        return Ok(await _auth.VerifyTwoFactorAsync(request, ct));
    }

    [HttpPost("auth/oauth/demo")]
    public async Task<ActionResult<LoginResponse>> DemoOAuth([FromBody] DemoOAuthRequest request, CancellationToken ct)
    {
        return Ok(await _auth.DemoOAuthAsync(request, ct));
    }

    [HttpPost("auth/refresh")]
    public async Task<ActionResult<LoginResponse>> Refresh([FromBody] RefreshTokenRequest request, CancellationToken ct)
    {
        return Ok(await _auth.RefreshAsync(request, ct));
    }

    [HttpPost("auth/forgot-password")]
    public async Task<ActionResult<ForgotPasswordResponse>> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
    {
        return Ok(await _auth.ForgotPasswordAsync(request, ct));
    }

    [HttpPost("auth/reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
    {
        await _auth.ResetPasswordAsync(request, ct);
        return Ok(new { message = "Пароль успешно изменён." });
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserProfileDto>> GetMe(CancellationToken ct)
    {
        return Ok(await _auth.GetProfileAsync(User.GetUserId(), ct));
    }

    [Authorize]
    [HttpPatch("me")]
    public async Task<ActionResult<UserProfileDto>> UpdateMe([FromBody] UpdateProfileRequest request, CancellationToken ct)
    {
        return Ok(await _auth.UpdateProfileAsync(User.GetUserId(), request, ct));
    }

    [Authorize]
    [HttpPost("me/2fa/toggle")]
    public async Task<ActionResult<ToggleTwoFactorResponse>> ToggleTwoFactor(CancellationToken ct)
    {
        return Ok(await _auth.ToggleTwoFactorAsync(User.GetUserId(), ct));
    }
}
