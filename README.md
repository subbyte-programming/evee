# EVEE Service Center

EVEE Service Center is a React and Laravel business platform for scooter service bookings, parts catalogue, customer tracking, administration and technician workflows.

## Applications

- `frontend/`: React 19, TypeScript, Vite, Tailwind CSS, Framer Motion and React Three Fiber
- `backend/`: Laravel 12, Sanctum, Eloquent and SQLite/MySQL support

The public homepage uses a light green EVEE service visual system with a scroll-reactive perspective field of service cards. No external stock images are used in the hero. An official EVEE scooter model asset has not been supplied.

## Run frontend

```powershell
cd frontend
npm install
npm run dev
```

## Run backend

```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve
```

Default API base: `http://127.0.0.1:8000/api/v1`

## Seeded admin

Set `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PHONE` and `SEED_ADMIN_PASSWORD` before seeding to use controlled credentials. The seeder supplies environment-based defaults for local development only.
