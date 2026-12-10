# EVEE Production Rescue

## Findings

- The production Vercel site was observed rendering blank pages with client-side `.filter`, `.map`, and `.some` errors on the home, vehicles, and dashboard Website Media views. These failures are consistent with the UI assuming API arrays were always present even when the API returned an unexpected response.
- Production browser requests were observed targeting `http://127.0.0.1:8000/api/v1`. A visitor's `127.0.0.1` points to that visitor's own device, not the Railway backend, so this URL cannot serve as the production API.
- During the initial rescue, Railway production deployments were failing and backend reachability was not verified. The migration repair later deployed successfully at commit `239b733`; see the current verification below.
- The repository's Laravel endpoints use response envelopes such as `{ "data": [...] }` and `{ "data": { "data": [...], ... } }`. Treating the outer `data` value as the records list breaks consumers on paginated endpoints too.
- Website Media uploads depend on the backend media storage configuration. Railway's local filesystem may be ephemeral; configure persistent storage (such as the supported S3 option) before relying on uploaded media across deployments.

## Changes in this repair

- Centralized frontend API configuration and requests. Production requires a public HTTPS API base URL ending in `/api/v1`; local/private and insecure production URLs fail explicitly instead of silently falling back to localhost.
- Added API response envelope parsers so malformed/non-array results become visible API errors rather than crashing pages during `.map`, `.filter`, or `.some`.
- Added a top-level React error boundary and user-visible retry/error states for key catalog and Website Media requests.
- Aligned the default/example CORS origins with the verified Vercel site: `https://evee-taupe.vercel.app`.
- Added focused API configuration/response contract tests and updated installation guidance.

## Verification performed

| Check | Result | Evidence |
|---|---|---|
| Frontend production build/type check | PASS | `npm run build` completed during this verification. |
| Frontend API contract tests | PASS | `npm run test`: 5 tests passed during this verification. |
| Frontend lint | PASS with warnings | `npm run lint` completed with 5 React/effect warnings and no lint errors. |
| Frontend dependency audit | PASS | `npm audit`: 0 vulnerabilities. |
| Backend feature/unit suite | PASS | `php artisan test`: 24 tests, 126 assertions passed, including Site Media upload/update/delete and authorization coverage. |
| Backend dependency audit | PASS | `composer audit` reports no advisories after compatible patch updates to Laravel, Carbon, Symfony, and related locked dependencies. |
| Local production preview: `/vehicles` | PASS for rendering/error handling | Page rendered with an explicit missing-production-API configuration alert and retry controls; no blank screen. |
| Local dashboard Website Media | PASS for rendering/error handling | Media manager and retry control rendered without a fatal browser error; API data remained unavailable because the preview intentionally had no verified production API URL. |
| Local mobile homepage layout | PASS for checked viewport | At 375px viewport width, body width was 365px; no horizontal overflow, fatal browser error, or API request was observed. |
| Live Railway deployment | PASS | Railway shows the `Fix production API stability` deployment as Active / Deployment successful after commit `a621514`. |
| Live Railway health/API | PASS | Health, products, categories, and CMS media returned HTTP 200. Browser requests from Vercel use the Railway HTTPS domain and receive the correct Vercel CORS origin. Catalog and media collections are currently empty. |
| Live Vercel `/vehicles` | PASS | The deployed page renders the explicit “No matching products” empty state. Browser requests to Railway returned HTTP 200 and no JavaScript page error occurred. |
| Live Vercel homepage | PASS | Homepage rendered with no JavaScript page error; product and CMS media requests to Railway returned HTTP 200. |
| Live Vercel admin Website Media | BLOCKED | The admin page and media form render, but the live session is unauthenticated and the protected API returns 401. No production credentials or media changes were attempted. |
| Vercel production API configuration | PASS | `VITE_API_BASE_URL=https://evee-production.up.railway.app/api/v1` is saved for Production and confirmed effective by live browser requests. |
| Mobile layout | PASS | At a 375px viewport, the `/vehicles` document width was 365px with no horizontal overflow. |

The verified API/frontend changes are deployed to production at `a621514`; the previously blank/crashing public catalog now renders an empty state because the production catalog has no products. The authenticated admin workflow and persistent media storage remain unverified.

## Deployment checklist

1. In Railway, verify the latest successful deployment logs and health check for the backend service.
2. Keep using the verified public Railway API domain `https://evee-production.up.railway.app`; do not use a private/internal hostname or `127.0.0.1`.
3. Configure persistent media storage in Railway if Website Media uploads must survive restarts or redeployments.
4. Confirm Vercel's Production `VITE_API_BASE_URL` remains `https://evee-production.up.railway.app/api/v1`.
5. Confirm the backend's allowed CORS origins include `https://evee-taupe.vercel.app`.
6. Confirm the successful Vercel/Railway deployments continue to use commit `a621514` or a later verified commit.
7. Authenticate with the owner's approved admin account before testing protected admin operations. Test media writes only in a non-production environment until authorized.
8. Recheck backend health and one representative catalog/booking API response. Do not run destructive migrations against production; back up and review any required migration first.
