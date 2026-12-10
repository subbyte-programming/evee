# Installation

## Requirements

- PHP 8.2+
- Composer
- Node.js 20+
- npm
- MySQL or SQLite

## Backend

1. Copy `backend/.env.example` to `backend/.env`.
2. Configure `DB_*` settings.
3. Run `composer install`.
4. Run `php artisan key:generate`.
5. For a new, disposable local database only, run `php artisan migrate:fresh --seed`. For an existing or production database, back it up and review migrations first; never use `migrate:fresh` there.
6. Run `php artisan serve`.

## Frontend

1. Run `npm install` in `frontend`.
2. Set `VITE_API_BASE_URL` to the public API origin and `/api/v1` path (for example, `https://api.example.com/api/v1`). Production builds require HTTPS and reject localhost/private-network API addresses. `VITE_API_URL` is supported only as a legacy fallback; prefer `VITE_API_BASE_URL`.
3. Run `npm run dev`.
