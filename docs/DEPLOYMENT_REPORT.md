# EVEE Deployment Report

**Updated:** 2026-12-14

## Current observed status

| Component | Status | Evidence |
|---|---|---|
| Railway backend | ONLINE / NEW COMMIT CHECK PASS | The `zestful-analysis - evee` status check for commit `5a542df` reported success; service and health endpoint are Online/HTTP 200. |
| Railway MySQL | ONLINE (dashboard) | Shared Railway project canvas showed MySQL Online. Direct migration/log/database verification was not available. |
| Vercel stable frontend | REACHABLE; NEW COMMIT NOT DEPLOYED | `https://evee-taupe.vercel.app/` returns HTTP 200, but serves `index-BshJblXM.js`, not the locally built `index-BpuQzYvD.js`. Its deployment list remains at commit `863d1d0`. |
| Stable frontend → Railway | PASS for public GETs | Browser-origin API GETs and CORS checks succeeded. Public lists are empty. |
| Vercel preview deployment | CONFIGURATION ISSUE | `evee-560nccnx1-subbyte-programmers-projects.vercel.app` reports that `VITE_API_BASE_URL` is not configured. |
| New anonymous-dashboard guard | PUSHED; PRODUCTION PENDING | Commit `5a542df` is on `origin/main`; local browser redirect test passes, but the live bundle is unchanged. |

## Local checks

- Frontend: `npm run lint`, `npm test -- --run` (5 tests), and `npm run build` passed.
- Backend: `php artisan test` passed with 33 tests / 182 assertions after clearing stale PHP CLI OPcache.
- Composer manifest validation passed.
- `composer audit` found one medium advisory in the dev-only `laravel/pint` package v1.30.4. The patched Pint releases require PHP ^8.3, while the project supports PHP ^8.2; the dry-run update could not resolve on the available PHP 8.2 runtime. No dependency update was forced.
- `composer audit --no-dev` found no production dependency advisories. `npm audit` found 0 vulnerabilities.
- Stable Vercel homepage, vehicles, services, booking and login pages were measured at 375, 390, 768, 1024 and 1440 px; no horizontal overflow was found.
- `git push origin main` succeeded at commit `5a542df9f37c80ee5524e1607c2d2f3af32c379b`.

## Deployment and access limits

- No Railway or Vercel environment settings were changed.
- No production database writes, authenticated login attempts, or protected operations were performed.
- The Railway check for the active `zestful-analysis` project succeeded. A separate GitHub status context, `wonderful-expression - evee`, failed against a different Railway project; confirm whether that integration is stale before acting on it.
- Vercel's connected-repository settings showed `subbyte-programming/evee`, but no deployment for `5a542df` appeared and the live asset remains old. Attempting to inspect Vercel build settings redirected to login, so manual production deployment could not be completed.
- Owner action: restore Vercel access and deploy commit `5a542df` to Production. Verify the Production `VITE_API_BASE_URL` remains the Railway `/api/v1` URL. Do not point previews at production without choosing and approving the target.
- Resolve the preview API setting using either a dedicated staging API or explicit owner approval to connect previews to production. Never put secrets in `VITE_*` variables.
