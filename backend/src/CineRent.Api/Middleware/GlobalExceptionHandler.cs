using CineRent.Domain.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace CineRent.Api.Middleware;

public sealed partial class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    {
        _logger = logger;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Unhandled exception on {Method} {Path}")]
    private static partial void LogUnhandledException(ILogger logger, Exception exception, string method, string path);

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (statusCode, title, code) = exception switch
        {
            NotFoundException nf => (StatusCodes.Status404NotFound, "Ресурс не найден", nf.Code),
            ConflictException cf => (StatusCodes.Status409Conflict, "Конфликт данных", cf.Code),
            ForbiddenException fb => (StatusCodes.Status403Forbidden, "Доступ запрещён", fb.Code),
            DomainException dm => (StatusCodes.Status400BadRequest, "Ошибка бизнес-логики", dm.Code),
            ArgumentOutOfRangeException or ArgumentException => (StatusCodes.Status400BadRequest, "Некорректные параметры", "INVALID_ARGUMENT"),
            _ => (StatusCodes.Status500InternalServerError, "Внутренняя ошибка сервера", "INTERNAL_ERROR")
        };

        if (statusCode >= 500)
        {
            LogUnhandledException(_logger, exception, httpContext.Request.Method, httpContext.Request.Path);
        }

        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = statusCode >= 500 ? "Произошла внутренняя ошибка сервера." : exception.Message,
            Instance = httpContext.Request.Path
        };
        problem.Extensions["code"] = code;

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }
}
