# CineRent — Система проката фильмов онлайн

[![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![NUnit](https://img.shields.io/badge/Tests-NUnit_34_passed-22C55E)](#тестирование)

Веб-платформа онлайн-проката и цифровой покупки фильмов, разработанная в рамках учебной практики **УП.02 / ПМ.02 «Осуществление интеграции программных модулей»**.

**Разработчик:** Ткаченко Олег Витальевич, группа 415.

---

## Возможности

- **Каталог и рекомендации** — фильтрация по жанрам, году и поиску, календарь премьер, похожие фильмы и персональные рекомендации.
- **Прокат и покупка** — аренда фильма (на 48 часов) или покупка навсегда, расчёт скидок по промокодам и проверка прав доступа (`RentalAccessPolicy`).
- **Оплата и чеки** — встроенный демо-эквайринг (`DemoCard` / `DemoWallet`) с генерацией чеков, а также опциональная интеграция **Stripe Checkout** + webhook.
- **Видеостриминг и плеер** — отдача локального видео с поддержкой **HTTP Range** (`206 Partial Content`), сохранение прогресса просмотра, поддержка внешних embed-источников и данных TMDB.
- **Профиль и вовлечённость** — JWT-аутентификация, 2FA (опционально), список избранного (Watchlist), пользовательские коллекции, история просмотров, отзывы с рейтингом и жалобами, уведомления.
- **Панель администратора** — управление каталогом и импорт карточек из **TMDB**, управление промокодами и пользователями, модерация жалоб на отзывы, аналитика и её экспорт.

---

## Архитектура и структура репозитория

```text
.
├── backend/
│   ├── CineRent.sln
│   ├── Directory.Build.props
│   ├── src/
│   │   ├── CineRent.Domain/          # Доменные сущности, перечисления и бизнес-логика
│   │   ├── CineRent.Application/     # DTO, контракты сервисов и сценарии использования
│   │   ├── CineRent.Infrastructure/  # EF Core 8 (SQLite / PostgreSQL), миграции, сидер, JWT, TMDB, Stripe
│   │   └── CineRent.Api/             # ASP.NET Core 8 Web API, Swagger, HTTP Range стрим
│   └── tests/
│       └── CineRent.Tests/           # Модульные и интеграционные тесты на NUnit
├── frontend/
│   ├── src/
│   │   ├── app/                      # Страницы Next.js App Router (каталог, фильм, плеер, кабинет, админка)
│   │   ├── components/               # UI-компоненты (shadcn/ui, Tailwind CSS, Motion)
│   │   ├── lib/                      # API-клиент, типы, утилиты форматирования
│   │   └── stores/                   # Состояние авторизации (Zustand)
│   ├── public/                       # Постеры и статические ресурсы
│   └── .env.example                  # Шаблон переменных окружения фронтенда
└── .github/workflows/ci.yml          # CI-проверка сборки, тестов, типов и линтера
```

---

## Быстрый старт

### Требования

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 20+](https://nodejs.org/) и [pnpm](https://pnpm.io/) (`pnpm@12.9.1`)

### 1. Запуск Backend (`ASP.NET Core 8`)

```powershell
cd backend
dotnet restore
dotnet test
dotnet run --project src/CineRent.Api
```

При первом запуске автоматически создаётся база данных SQLite (`cinerent.db`), применяются миграции и заполняются начальные данные (`DatabaseSeeder`).

- API: `http://localhost:5000/api/v1`
- Swagger UI: `http://localhost:5000/swagger`

### 2. Запуск Frontend (`Next.js`)

```powershell
cd frontend
Copy-Item .env.example .env.local
pnpm install
pnpm dev
```

Фронтенд будет доступен по адресу `http://localhost:3000`.

---

## Демо-данные для проверки

После запуска бэкенда в базе доступны предзаполненные учётные записи:

| Роль | Email | Пароль | Примечание |
| :--- | :--- | :--- | :--- |
| Администратор | `admin@cinerent.local` | `Admin123!` | Полный доступ к `/admin` |
| Пользователь | `oleg@cinerent.local` | `User1234!` | Активная аренда, покупка и история просмотров |
| Пользователь (2FA) | `demo2fa@cinerent.local` | `User1234!` | Демонстрация двухфакторной проверки |

Доступные промокоды:
- `WELCOME20` — скидка **20%** при заказе от 100 ₽
- `WEEKEND100` — скидка **100 ₽** при заказе от 199 ₽

---

## Конфигурация

### Backend (`backend/src/CineRent.Api/appsettings.json`)

| Параметр | Назначение | Значение по умолчанию |
| :--- | :--- | :--- |
| `Database:Provider` | Провайдер БД (`Sqlite` или `Postgres`) | `Sqlite` |
| `ConnectionStrings:DefaultConnection` | Строка подключения к БД | `Data Source=cinerent.db` |
| `Jwt:SecretKey` | Ключ подписи JWT (для production задаётся через секреты) | dev-ключ |
| `Cors:AllowedOrigins` | Разрешённые origin для фронтенда | `http://localhost:3000` |
| `Tmdb:ReadAccessToken` | Токен TMDB API v4 (опционально, для поиска/импорта из TMDB) | — |
| `Stripe:SecretKey` / `Stripe:WebhookSecret` | Ключи Stripe Checkout (опционально; без них работает демо-оплата) | — |

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

---

## Тестирование

Запуск всех модульных и интеграционных тестов бэкенда (`NUnit`):

```powershell
cd backend
dotnet test CineRent.sln
```

Проверка типов и линтера фронтенда:

```powershell
cd frontend
pnpm exec next typegen
pnpm exec tsc --noEmit
pnpm lint
```
