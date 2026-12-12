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

The commands above are for local development only. Never run `migrate:fresh` against a production database.

Default API base: `http://127.0.0.1:8000/api/v1`

## Seeded admin

The seeder does not provide default admin credentials. To create a local test admin, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` explicitly before seeding. The seeder will not create admin accounts in production. For the first production administrator, use the interactive `php artisan evee:provision-admin` command from the Railway service terminal; see [docs/ADMIN_AUTHENTICATION.md](docs/ADMIN_AUTHENTICATION.md).
