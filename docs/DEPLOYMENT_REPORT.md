# EVEE Deployment Report

**Updated:** 2026-12-14

## Current observed status

| Component | Status | Evidence |
|---|---|---|
| Railway backend | ONLINE / API READS PASS | `evee-production.up.railway.app` root returned HTTP 200; health, products, categories and services endpoints returned HTTP 200. |
| Railway MySQL | ONLINE (dashboard) | Shared Railway project canvas showed MySQL Online. Direct migration/log/database verification was not available. |
| Vercel stable frontend | REACHABLE | `https://evee-taupe.vercel.app/` returned HTTP 200; the shared production dashboard rendered. |
| Stable frontend → Railway | PASS for public GETs | Browser-origin API GETs and CORS checks succeeded. Public lists are empty. |
| Vercel preview deployment | CONFIGURATION ISSUE | `evee-560nccnx1-subbyte-programmers-projects.vercel.app` reports that `VITE_API_BASE_URL` is not configured. |
| New anonymous-dashboard guard | LOCAL ONLY | Code change and local browser redirect test pass; deployment verification is pending. |

## Local checks

- Frontend: `npm run lint`, `npm test -- --run` (5 tests), and `npm run build` passed.
- Backend: `php artisan test` passed with 33 tests / 182 assertions after clearing stale PHP CLI OPcache.
- Composer manifest validation passed.
- `composer audit` found one medium advisory in the dev-only `laravel/pint` package v1.30.4. The patched Pint releases require PHP ^8.3, while the project supports PHP ^8.2; the dry-run update could not resolve on the available PHP 8.2 runtime. No dependency update was forced.
- `composer audit --no-dev` found no production dependency advisories. `npm audit` found 0 vulnerabilities.
- Stable Vercel homepage, vehicles, services, booking and login pages were measured at 375, 390, 768, 1024 and 1440 px; no horizontal overflow was found.

## Deployment and access limits

- No Railway or Vercel environment settings were changed.
- No production database writes, authenticated login attempts, or protected operations were performed.
- The local code changes have not been deployed as of this report. Record the commit SHA, deployment identifiers and live verification here after an authorized push/deployment.
- Resolve the preview API setting using either a dedicated staging API or explicit owner approval to connect previews to production. Never put secrets in `VITE_*` variables.
