using CineRent.Application.Interfaces;
using CineRent.Domain.Entities;
using CineRent.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CineRent.Infrastructure.Persistence;

public static class DatabaseSeeder
{
    private static readonly (string Slug, int TmdbId, DateOnly ReleaseDate)[] KnownTmdbMappings =
    [
        ("dyuna-chast-vtoraya", 693134, new DateOnly(2024, 2, 27)),
        ("interstellar", 157336, new DateOnly(2014, 11, 5)),
        ("oppenheimer", 872585, new DateOnly(2023, 7, 19)),
        ("blade-runner-2049", 335984, new DateOnly(2017, 10, 4)),
        ("parazity", 496243, new DateOnly(2019, 5, 30)),
        ("grand-budapest-hotel", 120467, new DateOnly(2014, 2, 26)),
        ("dostat-nozhi", 546554, new DateOnly(2019, 11, 27)),
        ("spider-man-across-the-spider-verse", 569094, new DateOnly(2023, 5, 31)),
        ("oderzhimost", 244786, new DateOnly(2014, 10, 10)),
        ("pribytie", 329865, new DateOnly(2016, 11, 10)),
        ("nachalo", 27205, new DateOnly(2010, 7, 15)),
        ("anatomiya-padeniya", 915935, new DateOnly(2023, 8, 23)),
        ("dikiy-robot", 1184918, new DateOnly(2024, 9, 12)),
        ("mad-max-fury-road", 76341, new DateOnly(2015, 5, 13)),
        ("free-solo", 515042, new DateOnly(2018, 9, 28)),
        ("sem", 807, new DateOnly(1995, 9, 22))
    ];

    public static async Task SeedAsync(AppDbContext db, IPasswordHasher hasher, CancellationToken cancellationToken = default)
    {
        if (await db.Movies.AnyAsync(cancellationToken))
        {
            // Backfill TMDB IDs and release dates onto pre-existing seeded movies cleanly.
            var map = KnownTmdbMappings.ToDictionary(x => x.Slug, x => (x.TmdbId, x.ReleaseDate));
            var existingMovies = await db.Movies.Where(m => m.TmdbId == null).ToListAsync(cancellationToken);
            if (existingMovies.Count > 0)
            {
                foreach (var m in existingMovies)
                {
                    if (map.TryGetValue(m.Slug, out var meta))
                    {
                        m.TmdbId = meta.TmdbId;
                        m.ReleaseDate ??= meta.ReleaseDate;
                        m.MediaType = "movie";
                    }
                }
                await db.SaveChangesAsync(cancellationToken);
            }
            return;
        }

        var now = DateTimeOffset.UtcNow;

        var admin = new User
        {
            Email = "admin@cinerent.local",
            PasswordHash = hasher.Hash("Admin123!"),
            DisplayName = "Администратор CineRent",
            Role = UserRole.Admin,
            IsEmailVerified = true
        };

        var oleg = new User
        {
            Email = "oleg@cinerent.local",
            PasswordHash = hasher.Hash("User1234!"),
            DisplayName = "Олег Ткаченко",
            Role = UserRole.User,
            IsEmailVerified = true
        };

        var twoFaUser = new User
        {
            Email = "demo2fa@cinerent.local",
            PasswordHash = hasher.Hash("User1234!"),
            DisplayName = "Демо-зритель (2FA)",
            Role = UserRole.User,
            IsEmailVerified = true,
            TwoFactorEnabled = true
        };

        db.Users.AddRange(admin, oleg, twoFaUser);

        var genres = new[]
        {
            new Genre { Name = "Фантастика", Slug = "sci-fi" },
            new Genre { Name = "Драма", Slug = "drama" },
            new Genre { Name = "Триллер", Slug = "thriller" },
            new Genre { Name = "Комедия", Slug = "comedy" },
            new Genre { Name = "Боевик", Slug = "action" },
            new Genre { Name = "Детектив", Slug = "mystery" },
            new Genre { Name = "Анимация", Slug = "animation" },
            new Genre { Name = "Документальное", Slug = "documentary" }
        };
        db.Genres.AddRange(genres);
        await db.SaveChangesAsync(cancellationToken);

        var gBySlug = genres.ToDictionary(g => g.Slug, g => g.Id);

        var seedSpecs = new (string Title, string Slug, string PosterFile, string Director, string Cast, int Year, int Duration, string Age, decimal Rent, decimal Buy, int Views, string[] Genres, string Desc)[]
        {
            ("Дюна: Часть вторая", "dyuna-chast-vtoraya", "dyuna-chast-vtoraya.jpg", "Дени Вильнёв", "Тимоти Шаламе, Зендея, Ребекка Фергюсон", 2024, 166, "16+", 249m, 599m, 1420, ["sci-fi", "drama", "action"], "Пол Атрейдес объединяется с Чани и фрименами, чтобы отомстить заговорщикам, уничтожившим его семью."),
            ("Интерстеллар", "interstellar", "interstellar.jpg", "Кристофер Нолан", "Мэттью Макконахи, Энн Хэтэуэй, Джессика Честейн", 2014, 169, "16+", 199m, 499m, 2310, ["sci-fi", "drama"], "Группа исследователей отправляется через червоточину в космосе, чтобы найти новый дом для человечества."),
            ("Оппенгеймер", "oppenheimer", "oppenheimer.jpg", "Кристофер Нолан", "Киллиан Мёрфи, Эмили Блант, Роберт Дауни-мл.", 2023, 180, "18+", 229m, 549m, 1680, ["drama", "thriller"], "История жизни американского физика Роберта Оппенгеймера, стоявшего во главе первых разработок ядерного оружия."),
            ("Бегущий по лезвию 2049", "blade-runner-2049", "blade-runner-2049.png", "Дени Вильнёв", "Райан Гослинг, Харрисон Форд, Ана де Армас", 2017, 164, "18+", 179m, 449m, 1190, ["sci-fi", "mystery", "thriller"], "Офицер полиции Кей раскрывает давнюю тайну, способную повергнуть остатки общества в хаос."),
            ("Паразиты", "parazity", "parazity.png", "Пон Чжун Хо", "Сон Кан Хо, Ли Сон Гюн, Чо Ё Чжон", 2019, 132, "18+", 169m, 399m, 1540, ["drama", "thriller", "comedy"], "Бедная семья Ким постепенно внедряется в богатый дом семьи Пак под видом высококвалифицированных специалистов."),
            ("Отель «Гранд Будапешт»", "grand-budapest-hotel", "grand-budapest-hotel.png", "Уэс Андерсон", "Рэйф Файнс, Тони Револори, Сирша Ронан", 2014, 99, "16+", 149m, 349m, 980, ["comedy", "drama", "mystery"], "Приключения легендарного консьержа Густава и его юного друга портье Зеро в знаменитом европейском отеле."),
            ("Достать ножи", "dostat-nozhi", "dostat-nozhi.jpg", "Райан Джонсон", "Дэниел Крейг, Ана де Армас, Крис Эванс", 2019, 130, "16+", 169m, 399m, 1310, ["mystery", "comedy", "thriller"], "Частный детектив Бенуа Блан расследует загадочную смерть главы богатого семейства после его 85-летия."),
            ("Человек-паук: Паутина вселенных", "spider-man-across-the-spider-verse", "spider-man-across-the-spider-verse.jpg", "Жуакин Душ Сантуш", "Шамик Мур, Хейли Стайнфелд, Оскар Айзек", 2023, 140, "12+", 199m, 499m, 1760, ["animation", "action", "sci-fi"], "Майлз Моралес отправляется в путешествие по мультивселенной и сталкивается с командой Людей-пауков."),
            ("Одержимость", "oderzhimost", "oderzhimost.jpg", "Дэмьен Шазелл", "Майлз Теллер, Дж.К. Симмонс", 2014, 107, "16+", 149m, 349m, 1120, ["drama"], "Юный барабанщик поступает в лучшую музыкальную консерваторию страны, где попадает в оркестр беспощадного дирижёра."),
            ("Прибытие", "pribytie", "pribytie.jpg", "Дени Вильнёв", "Эми Адамс, Джереми Реннер, Форест Уитакер", 2016, 116, "16+", 159m, 399m, 1040, ["sci-fi", "drama", "mystery"], "Лингвист Луиза Бэнкс получает задание расшифровать язык пришельцев, чьи корабли появились над Землёй."),
            ("Начало", "nachalo", "nachalo.jpg", "Кристофер Нолан", "Леонардо ДиКаприо, Джозеф Гордон-Левитт, Том Харди", 2010, 148, "12+", 179m, 449m, 2100, ["sci-fi", "action", "thriller"], "Талантливый вор Кобб крадёт ценные секреты из глубин подсознания во время сна."),
            ("Анатомия падения", "anatomiya-padeniya", "anatomiya-padeniya.jpg", "Жюстин Трие", "Сандра Хюллер, Сванн Арло", 2023, 151, "18+", 199m, 449m, 640, ["drama", "thriller", "mystery"], "Писательница Сандра становится главной подозреваемой после загадочной гибели мужа в альпийском шале."),
            ("Дикий робот", "dikiy-robot", "dikiy-robot.jpg", "Крис Сандерс", "Лупита Нионго, Педро Паскаль", 2024, 102, "6+", 219m, 529m, 1490, ["animation", "sci-fi", "drama"], "Робот-помощник Роз оказывается на необитаемом острове и учится выживать среди диких зверей, став мамой для гусёнка."),
            ("Безумный Макс: Дорога ярости", "mad-max-fury-road", "mad-max-fury-road.jpg", "Джордж Миллер", "Том Харди, Шарлиз Терон, Николас Холт", 2015, 120, "18+", 159m, 399m, 1610, ["action", "sci-fi"], "Фуриоса и Макс пытаются сбежать через пустоши от безжалостного тирана Несмертного Джо."),
            ("Фри Соло", "free-solo", "free-solo.png", "Элизабет Чай Васархели", "Алекс Хоннольд", 2018, 100, "12+", 129m, 299m, 530, ["documentary"], "Документальный портрет скалолаза Алекса Хоннольда, готовящегося покорить отвесную стену Эль-Капитан без страховки."),
            ("Семь", "sem", "sem.jpg", "Дэвид Финчер", "Брэд Питт, Морган Фриман, Гвинет Пэлтроу", 1995, 127, "18+", 139m, 349m, 1840, ["thriller", "mystery", "drama"], "Два детектива идут по следу изобретательного преступника, использующего семь смертных грехов как мотив.")
        };

        var tmdbMap = KnownTmdbMappings.ToDictionary(x => x.Slug, x => (x.TmdbId, x.ReleaseDate));
        var movies = new List<Movie>();
        for (int i = 0; i < seedSpecs.Length; i++)
        {
            var s = seedSpecs[i];
            tmdbMap.TryGetValue(s.Slug, out var tmdbMeta);
            var movie = new Movie
            {
                Title = s.Title,
                Slug = s.Slug,
                Director = s.Director,
                CastCsv = s.Cast,
                ReleaseYear = s.Year,
                ReleaseDate = tmdbMeta.ReleaseDate != default ? tmdbMeta.ReleaseDate : new DateOnly(s.Year, 1, 1),
                DurationMinutes = s.Duration,
                AgeRating = s.Age,
                PosterUrl = $"/posters/{s.PosterFile}",
                TrailerUrl = null,
                VideoAssetKey = "sample.mp4",
                TmdbId = tmdbMeta.TmdbId > 0 ? tmdbMeta.TmdbId : null,
                MediaType = "movie",
                RentalPrice = s.Rent,
                PurchasePrice = s.Buy,
                RentalDurationHours = 48,
                AverageRating = Math.Round(7.8m + (i % 15) * 0.1m, 1),
                ReviewsCount = 1,
                ViewsCount = s.Views,
                Description = s.Desc,
                IsPublished = true,
                CreatedAtUtc = now.AddDays(-i)
            };

            foreach (string gSlug in s.Genres)
            {
                movie.MovieGenres.Add(new MovieGenre { MovieId = movie.Id, GenreId = gBySlug[gSlug] });
            }

            movies.Add(movie);
        }

        db.Movies.AddRange(movies);

        var promos = new[]
        {
            new PromoCode
            {
                Code = "WELCOME20",
                DiscountType = DiscountType.Percent,
                DiscountValue = 20m,
                MinOrderAmount = 100m,
                MaxUses = 500,
                UsedCount = 3,
                ValidFromUtc = now.AddDays(-10),
                ValidUntilUtc = now.AddDays(60),
                IsActive = true
            },
            new PromoCode
            {
                Code = "WEEKEND100",
                DiscountType = DiscountType.Fixed,
                DiscountValue = 100m,
                MinOrderAmount = 199m,
                MaxUses = 100,
                UsedCount = 1,
                ValidFromUtc = now.AddDays(-5),
                ValidUntilUtc = now.AddDays(30),
                IsActive = true
            },
            new PromoCode
            {
                Code = "EXPIRED50",
                DiscountType = DiscountType.Percent,
                DiscountValue = 50m,
                MinOrderAmount = 0m,
                MaxUses = 50,
                UsedCount = 0,
                ValidFromUtc = now.AddDays(-30),
                ValidUntilUtc = now.AddDays(-1),
                IsActive = true
            }
        };
        db.PromoCodes.AddRange(promos);

        // Editorial & user collections
        var editorialNew = new Collection
        {
            Title = "Новинки проката",
            Type = CollectionType.Editorial,
            Description = "Главные премьеры последних лет в высоком качестве."
        };
        var editorialSciFi = new Collection
        {
            Title = "Выбор редакции: Интеллектуальная фантастика",
            Type = CollectionType.Editorial,
            Description = "Вильнёв, Нолан и атмосферные истории о будущем."
        };
        var olegWatchlist = new Collection
        {
            OwnerUserId = oleg.Id,
            Title = "Избранное",
            Type = CollectionType.Watchlist
        };
        db.Collections.AddRange(editorialNew, editorialSciFi, olegWatchlist);
        await db.SaveChangesAsync(cancellationToken);

        db.CollectionItems.AddRange(
            new CollectionItem { CollectionId = editorialNew.Id, MovieId = movies[0].Id, SortOrder = 1 },
            new CollectionItem { CollectionId = editorialNew.Id, MovieId = movies[2].Id, SortOrder = 2 },
            new CollectionItem { CollectionId = editorialNew.Id, MovieId = movies[12].Id, SortOrder = 3 },
            new CollectionItem { CollectionId = editorialSciFi.Id, MovieId = movies[0].Id, SortOrder = 1 },
            new CollectionItem { CollectionId = editorialSciFi.Id, MovieId = movies[1].Id, SortOrder = 2 },
            new CollectionItem { CollectionId = editorialSciFi.Id, MovieId = movies[3].Id, SortOrder = 3 },
            new CollectionItem { CollectionId = editorialSciFi.Id, MovieId = movies[9].Id, SortOrder = 4 },
            new CollectionItem { CollectionId = olegWatchlist.Id, MovieId = movies[4].Id, SortOrder = 1 },
            new CollectionItem { CollectionId = olegWatchlist.Id, MovieId = movies[6].Id, SortOrder = 2 });

        // Sample orders + entitlements for oleg (1 active rental, 1 permanent purchase, 1 expired rental)
        var orderActiveRent = new Order
        {
            UserId = oleg.Id,
            MovieId = movies[0].Id,
            AccessType = AccessType.Rent,
            SubtotalAmount = movies[0].RentalPrice,
            DiscountAmount = 0m,
            TotalAmount = movies[0].RentalPrice,
            Status = OrderStatus.Paid,
            ReceiptNumber = "REC-20261209-SEED01",
            CreatedAtUtc = now.AddHours(-6)
        };
        var orderPurchase = new Order
        {
            UserId = oleg.Id,
            MovieId = movies[1].Id,
            AccessType = AccessType.Purchase,
            SubtotalAmount = movies[1].PurchasePrice,
            DiscountAmount = 100m,
            TotalAmount = movies[1].PurchasePrice - 100m,
            PromoCodeId = promos[1].Id,
            Status = OrderStatus.Paid,
            ReceiptNumber = "REC-20261205-SEED02",
            CreatedAtUtc = now.AddDays(-4)
        };
        var orderExpiredRent = new Order
        {
            UserId = oleg.Id,
            MovieId = movies[3].Id,
            AccessType = AccessType.Rent,
            SubtotalAmount = movies[3].RentalPrice,
            DiscountAmount = 0m,
            TotalAmount = movies[3].RentalPrice,
            Status = OrderStatus.Paid,
            ReceiptNumber = "REC-20261201-SEED03",
            CreatedAtUtc = now.AddDays(-8)
        };
        db.Orders.AddRange(orderActiveRent, orderPurchase, orderExpiredRent);
        await db.SaveChangesAsync(cancellationToken);

        db.PaymentTransactions.AddRange(
            new PaymentTransaction { OrderId = orderActiveRent.Id, Provider = PaymentProvider.DemoCard, ExternalTxId = "DEMO-SEED-001", Amount = orderActiveRent.TotalAmount, Status = TransactionStatus.Succeeded, ProcessedAtUtc = orderActiveRent.CreatedAtUtc },
            new PaymentTransaction { OrderId = orderPurchase.Id, Provider = PaymentProvider.DemoWallet, ExternalTxId = "DEMO-SEED-002", Amount = orderPurchase.TotalAmount, Status = TransactionStatus.Succeeded, ProcessedAtUtc = orderPurchase.CreatedAtUtc },
            new PaymentTransaction { OrderId = orderExpiredRent.Id, Provider = PaymentProvider.DemoCard, ExternalTxId = "DEMO-SEED-003", Amount = orderExpiredRent.TotalAmount, Status = TransactionStatus.Succeeded, ProcessedAtUtc = orderExpiredRent.CreatedAtUtc });

        db.RentalEntitlements.AddRange(
            new RentalEntitlement { UserId = oleg.Id, MovieId = movies[0].Id, OrderId = orderActiveRent.Id, IsPermanent = false, GrantedAtUtc = now.AddHours(-6), ExpiresAtUtc = now.AddHours(42) },
            new RentalEntitlement { UserId = oleg.Id, MovieId = movies[1].Id, OrderId = orderPurchase.Id, IsPermanent = true, GrantedAtUtc = now.AddDays(-4), ExpiresAtUtc = null },
            new RentalEntitlement { UserId = oleg.Id, MovieId = movies[3].Id, OrderId = orderExpiredRent.Id, IsPermanent = false, GrantedAtUtc = now.AddDays(-8), ExpiresAtUtc = now.AddDays(-6) });

        db.WatchHistory.Add(new WatchHistoryItem
        {
            UserId = oleg.Id,
            MovieId = movies[1].Id,
            PositionSeconds = 2400,
            IsCompleted = false,
            LastWatchedAtUtc = now.AddDays(-1)
        });

        // Sample reviews so movies have real reviews
        foreach (var m in movies)
        {
            db.Reviews.Add(new Review
            {
                UserId = admin.Id,
                MovieId = m.Id,
                Rating = (int)Math.Round(m.AverageRating),
                Comment = $"Отличная картина режиссёра {m.Director}. Рекомендуем к просмотру в коллекции CineRent.",
                Status = ReviewStatus.Published,
                CreatedAtUtc = now.AddDays(-2),
                UpdatedAtUtc = now.AddDays(-2)
            });
        }

        db.Notifications.AddRange(
            new Notification
            {
                UserId = oleg.Id,
                Type = NotificationType.OrderPaid,
                Title = $"Арендован фильм «{movies[0].Title}»",
                Message = "Доступ открыт на 48 часов. Приятного просмотра!",
                CreatedAtUtc = now.AddHours(-6)
            },
            new Notification
            {
                UserId = oleg.Id,
                Type = NotificationType.Promo,
                Title = "Скидка 20% по промокоду WELCOME20",
                Message = "Используйте промокод при оформлении следующей аренды или покупки.",
                CreatedAtUtc = now.AddDays(-1)
            });

        await db.SaveChangesAsync(cancellationToken);
    }
}
