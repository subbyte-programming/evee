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
5. Run `php artisan migrate:fresh --seed`.
6. Run `php artisan serve`.

## Frontend

1. Run `npm install` in `frontend`.
2. Set `VITE_API_URL` when the API is hosted on another origin.
3. Run `npm run dev`.
