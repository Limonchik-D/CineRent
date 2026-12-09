using CineRent.Application.Interfaces;

namespace CineRent.Infrastructure.Services;

public sealed class DemoPaymentGateway : IPaymentGateway
{
    public Task<PaymentGatewayResult> ChargeAsync(PaymentGatewayRequest request, CancellationToken cancellationToken = default)
    {
        string txId = $"DEMO-{request.Provider.ToString().ToUpperInvariant()}-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}";

        if (request.SimulateFailure)
        {
            return Task.FromResult(new PaymentGatewayResult(
                false,
                txId,
                "Оплата отклонена платёжным провайдером (демо-симуляция отказа)."));
        }

        return Task.FromResult(new PaymentGatewayResult(true, txId, null));
    }
}
