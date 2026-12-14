# EVEE API Integration Audit

**Updated:** 2026-12-14

## Route and contract checks

- Laravel's local route listing registered 105 `api/v1` routes, including authentication, public catalog/booking, customer and protected admin endpoints.
- Frontend API configuration requires a public HTTPS URL ending in `/api/v1` for production; it does not silently fall back to localhost.
- Frontend parsers validate Laravel `{data: ...}` collection, record and pagination envelopes.
- Local Laravel tests passed: 33 tests / 182 assertions. Frontend checks passed: lint, 5 tests and production build.

## Read-only production checks

Executed from the stable Vercel origin where possible; no writes were sent.

| Request | Result | Data shape |
|---|---:|---|
| `GET /api/v1/health` | 200 | Health JSON |
| `GET /api/v1/categories` | 200 | `{data: []}` |
| `GET /api/v1/products` | 200 | Paginated `{data: {data: [], ...}}` |
| `GET /api/v1/services` | 200 | `{data: []}` |
| `GET /api/v1/cms/media` | 200 | `{data: []}` |
| `GET /api/v1/admin/dashboard` without bearer token | 401 | Expected protected response |

The bare `/api/v1` path returns 404; the health endpoint is `/api/v1/health`.

The Railway CORS preflight for `https://evee-taupe.vercel.app` returned 204 and allowed that origin. The production browser also completed cross-origin GETs to the public API successfully.

## Integration gaps

- The stable production frontend and API are reachable; current public catalog/media collections are empty, not API failures.
- Commit `5a542df` is pushed to `main`. Follow-up production browser verification confirmed `/dashboard` redirects to `/login` without a token; the current asset is `index-CDF3RhHp.js`. Vercel access did not expose the exact source revision for that bundle.
- A separate Vercel preview deployment logs `Production API is not configured`; its `VITE_API_BASE_URL` is absent or not effective for that deployment.
- Do not point all previews at the production API without owner approval; previews may contain code capable of production writes. Prefer a staging API.
- Protected admin CRUD, bookings and media writes were not exercised in production. Local integration tests use an isolated in-memory SQLite database.
- Stable production homepage, vehicles, services, booking and login pages were loaded at 375, 390, 768, 1024 and 1440 px; no horizontal overflow was measured. This does not cover every page or interactive flow.
- Owner-authenticated workflows remain outstanding.
