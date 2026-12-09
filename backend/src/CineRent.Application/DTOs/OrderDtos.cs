using System.ComponentModel.DataAnnotations;
using CineRent.Domain.Enums;

namespace CineRent.Application.DTOs;

public sealed record OrderPreviewRequest(
    [Required] Guid MovieId,
    [Required] AccessType AccessType,
    string? PromoCode);

public sealed record OrderPreviewResponse(
    Guid MovieId,
    string MovieTitle,
    AccessType AccessType,
    decimal SubtotalAmount,
    decimal DiscountAmount,
    decimal TotalAmount,
    bool PromoApplied,
    string? PromoRejectionReason);

public sealed record CheckoutRequest(
    [Required] Guid MovieId,
    [Required] AccessType AccessType,
    [Required] PaymentProvider Provider,
    string? PromoCode,
    bool SimulatePaymentFailure = false);

public sealed record CheckoutResponse(
    Guid OrderId,
    OrderStatus Status,
    string? ReceiptNumber,
    decimal TotalAmount,
    bool IsPermanent,
    DateTimeOffset? ExpiresAtUtc,
    string Message);

public sealed record OrderDto(
    Guid Id,
    Guid MovieId,
    string MovieTitle,
    string MovieSlug,
    AccessType AccessType,
    decimal SubtotalAmount,
    decimal DiscountAmount,
    decimal TotalAmount,
    OrderStatus Status,
    string? ReceiptNumber,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? RentalExpiresAtUtc);

public sealed record ReceiptDto(
    string ReceiptNumber,
    Guid OrderId,
    string CustomerEmail,
    string CustomerName,
    string MovieTitle,
    AccessType AccessType,
    PaymentProvider Provider,
    string ExternalTxId,
    decimal SubtotalAmount,
    decimal DiscountAmount,
    decimal TotalAmount,
    DateTimeOffset PaidAtUtc);
