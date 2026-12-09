using CineRent.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace CineRent.Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<AuthToken> AuthTokens => Set<AuthToken>();
    public DbSet<Genre> Genres => Set<Genre>();
    public DbSet<Movie> Movies => Set<Movie>();
    public DbSet<MovieGenre> MovieGenres => Set<MovieGenre>();
    public DbSet<Collection> Collections => Set<Collection>();
    public DbSet<CollectionItem> CollectionItems => Set<CollectionItem>();
    public DbSet<PromoCode> PromoCodes => Set<PromoCode>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<PaymentTransaction> PaymentTransactions => Set<PaymentTransaction>();
    public DbSet<RentalEntitlement> RentalEntitlements => Set<RentalEntitlement>();
    public DbSet<WatchHistoryItem> WatchHistory => Set<WatchHistoryItem>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<ReviewReport> ReviewReports => Set<ReviewReport>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(b =>
        {
            b.HasIndex(u => u.Email).IsUnique();
            b.Property(u => u.Email).HasMaxLength(255).IsRequired();
            b.Property(u => u.DisplayName).HasMaxLength(100).IsRequired();
        });

        modelBuilder.Entity<AuthToken>(b =>
        {
            b.HasOne(t => t.User).WithMany().HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);
            b.HasIndex(t => new { t.UserId, t.Type });
        });

        modelBuilder.Entity<Genre>(b =>
        {
            b.HasIndex(g => g.Name).IsUnique();
            b.HasIndex(g => g.Slug).IsUnique();
            b.Property(g => g.Name).HasMaxLength(80).IsRequired();
            b.Property(g => g.Slug).HasMaxLength(80).IsRequired();
        });

        modelBuilder.Entity<Movie>(b =>
        {
            b.HasIndex(m => m.Slug).IsUnique();
            b.HasIndex(m => new { m.TmdbId, m.MediaType })
                .IsUnique()
                .HasFilter("[TmdbId] IS NOT NULL");
            b.HasIndex(m => new { m.ReleaseYear, m.AverageRating });
            b.Property(m => m.Title).HasMaxLength(200).IsRequired();
            b.Property(m => m.Slug).HasMaxLength(220).IsRequired();
            b.Property(m => m.Director).HasMaxLength(150).IsRequired();
            b.Property(m => m.AgeRating).HasMaxLength(10).IsRequired();
            b.Property(m => m.MediaType).HasMaxLength(16).IsRequired();
            b.Property(m => m.ImdbId).HasMaxLength(32);
            b.Property(m => m.RentalPrice).HasPrecision(10, 2);
            b.Property(m => m.PurchasePrice).HasPrecision(10, 2);
            b.Property(m => m.AverageRating).HasPrecision(3, 1);
        });

        modelBuilder.Entity<MovieGenre>(b =>
        {
            b.HasKey(mg => new { mg.MovieId, mg.GenreId });
            b.HasOne(mg => mg.Movie).WithMany(m => m.MovieGenres).HasForeignKey(mg => mg.MovieId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(mg => mg.Genre).WithMany(g => g.MovieGenres).HasForeignKey(mg => mg.GenreId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Collection>(b =>
        {
            b.Property(c => c.Title).HasMaxLength(150).IsRequired();
            b.HasOne(c => c.OwnerUser).WithMany(u => u.Collections).HasForeignKey(c => c.OwnerUserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CollectionItem>(b =>
        {
            b.HasKey(ci => new { ci.CollectionId, ci.MovieId });
            b.HasOne(ci => ci.Collection).WithMany(c => c.Items).HasForeignKey(ci => ci.CollectionId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(ci => ci.Movie).WithMany().HasForeignKey(ci => ci.MovieId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PromoCode>(b =>
        {
            b.HasIndex(p => p.Code).IsUnique();
            b.Property(p => p.Code).HasMaxLength(50).IsRequired();
            b.Property(p => p.DiscountValue).HasPrecision(10, 2);
            b.Property(p => p.MinOrderAmount).HasPrecision(10, 2);
        });

        modelBuilder.Entity<Order>(b =>
        {
            b.HasIndex(o => o.ReceiptNumber).IsUnique();
            b.HasIndex(o => new { o.UserId, o.CreatedAtUtc });
            b.Property(o => o.SubtotalAmount).HasPrecision(10, 2);
            b.Property(o => o.DiscountAmount).HasPrecision(10, 2);
            b.Property(o => o.TotalAmount).HasPrecision(10, 2);
            b.Property(o => o.ReceiptNumber).HasMaxLength(32);
            b.HasOne(o => o.User).WithMany(u => u.Orders).HasForeignKey(o => o.UserId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(o => o.Movie).WithMany().HasForeignKey(o => o.MovieId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(o => o.PromoCode).WithMany().HasForeignKey(o => o.PromoCodeId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<PaymentTransaction>(b =>
        {
            b.HasIndex(pt => pt.OrderId).IsUnique();
            b.HasIndex(pt => pt.ExternalTxId).IsUnique();
            b.Property(pt => pt.Amount).HasPrecision(10, 2);
            b.HasOne(pt => pt.Order).WithOne(o => o.PaymentTransaction).HasForeignKey<PaymentTransaction>(pt => pt.OrderId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RentalEntitlement>(b =>
        {
            b.HasIndex(e => new { e.UserId, e.MovieId, e.ExpiresAtUtc });
            b.HasOne(e => e.User).WithMany(u => u.Entitlements).HasForeignKey(e => e.UserId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(e => e.Movie).WithMany().HasForeignKey(e => e.MovieId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(e => e.Order).WithMany().HasForeignKey(e => e.OrderId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<WatchHistoryItem>(b =>
        {
            b.HasIndex(w => new { w.UserId, w.MovieId }).IsUnique();
            b.HasOne(w => w.User).WithMany(u => u.WatchHistory).HasForeignKey(w => w.UserId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(w => w.Movie).WithMany().HasForeignKey(w => w.MovieId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Review>(b =>
        {
            b.HasIndex(r => new { r.UserId, r.MovieId }).IsUnique();
            b.HasOne(r => r.User).WithMany(u => u.Reviews).HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(r => r.Movie).WithMany(m => m.Reviews).HasForeignKey(r => r.MovieId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ReviewReport>(b =>
        {
            b.Property(rr => rr.Reason).HasMaxLength(255).IsRequired();
            b.HasOne(rr => rr.Review).WithMany(r => r.Reports).HasForeignKey(rr => rr.ReviewId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(rr => rr.ReporterUser).WithMany().HasForeignKey(rr => rr.ReporterUserId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Notification>(b =>
        {
            b.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAtUtc });
            b.Property(n => n.Title).HasMaxLength(200).IsRequired();
            b.HasOne(n => n.User).WithMany(u => u.Notifications).HasForeignKey(n => n.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        if (Database.IsSqlite())
        {
            var dtoConverter = new DateTimeOffsetToBinaryConverter();
            var decimalConverter = new ValueConverter<decimal, double>(v => (double)v, v => (decimal)v);

            foreach (var entityType in modelBuilder.Model.GetEntityTypes())
            {
                foreach (var property in entityType.GetProperties())
                {
                    if (property.ClrType == typeof(DateTimeOffset) || property.ClrType == typeof(DateTimeOffset?))
                    {
                        property.SetValueConverter(dtoConverter);
                    }
                    else if (property.ClrType == typeof(decimal) || property.ClrType == typeof(decimal?))
                    {
                        property.SetValueConverter(decimalConverter);
                    }
                }
            }
        }
    }
}
