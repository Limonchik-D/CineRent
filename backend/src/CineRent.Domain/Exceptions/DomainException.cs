namespace CineRent.Domain.Exceptions;

public class DomainException : Exception
{
    public string Code { get; }

    public DomainException(string message, string code = "DOMAIN_ERROR")
        : base(message)
    {
        Code = code;
    }
}

public sealed class NotFoundException : DomainException
{
    public NotFoundException(string message, string code = "NOT_FOUND")
        : base(message, code)
    {
    }
}

public sealed class ConflictException : DomainException
{
    public ConflictException(string message, string code = "CONFLICT")
        : base(message, code)
    {
    }
}

public sealed class ForbiddenException : DomainException
{
    public ForbiddenException(string message, string code = "FORBIDDEN")
        : base(message, code)
    {
    }
}
