using CineRent.Api.Extensions;
using CineRent.Application.DTOs;
using CineRent.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineRent.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/v1")]
public sealed class OrdersController : ControllerBase
{
    private readonly IOrderService _orders;
    private readonly IStripeCheckoutService _stripe;

    public OrdersController(IOrderService orders, IStripeCheckoutService stripe)
    {
        _orders = orders;
        _stripe = stripe;
    }

    [AllowAnonymous]
    [HttpGet("payments/stripe/status")]
    public ActionResult<object> StripeStatus()
    {
        return Ok(new { configured = _stripe.IsConfigured });
    }

    [HttpPost("payments/stripe/checkout-session")]
    public async Task<ActionResult<StripeCheckoutSessionResponse>> CreateStripeCheckoutSession(
        [FromBody] CheckoutRequest request,
        [FromQuery] string? returnUrl,
        CancellationToken ct)
    {
        string origin = Request.Headers.Origin.FirstOrDefault() ?? "http://localhost:3000";
        string target = string.IsNullOrWhiteSpace(returnUrl) ? $"{origin}/account?tab=payments" : returnUrl;
        string sep = target.Contains('?') ? "&" : "?";
        var res = await _stripe.CreateCheckoutSessionAsync(
            User.GetUserId(),
            request,
            $"{target}{sep}stripe=success",
            $"{target}{sep}stripe=cancelled",
            ct);
        return Ok(res);
    }

    [AllowAnonymous]
    [HttpPost("payments/stripe/webhook")]
    public async Task<IActionResult> StripeWebhook(CancellationToken ct)
    {
        using var reader = new StreamReader(Request.Body);
        string payload = await reader.ReadToEndAsync(ct);
        string signature = Request.Headers["Stripe-Signature"].FirstOrDefault() ?? string.Empty;
        await _stripe.HandleWebhookAsync(payload, signature, ct);
        return Ok();
    }

    [HttpPost("orders/preview")]
    public async Task<ActionResult<OrderPreviewResponse>> Preview([FromBody] OrderPreviewRequest request, CancellationToken ct)
    {
        return Ok(await _orders.PreviewOrderAsync(User.GetUserId(), request, ct));
    }

    [HttpPost("orders/checkout")]
    public async Task<ActionResult<CheckoutResponse>> Checkout([FromBody] CheckoutRequest request, CancellationToken ct)
    {
        return Ok(await _orders.CheckoutAsync(User.GetUserId(), request, ct));
    }

    [HttpGet("me/orders")]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> GetMyOrders(CancellationToken ct)
    {
        return Ok(await _orders.GetMyOrdersAsync(User.GetUserId(), ct));
    }

    [HttpGet("me/orders/{orderId:guid}/receipt")]
    public async Task<ActionResult<ReceiptDto>> GetReceipt(Guid orderId, CancellationToken ct)
    {
        return Ok(await _orders.GetReceiptAsync(User.GetUserId(), orderId, ct));
    }
}
