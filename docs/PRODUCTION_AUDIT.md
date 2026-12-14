# EVEE Production Audit

**Updated:** 2026-12-14
**Repository branch:** `main`
**Scope:** local frontend/backend review and read-only production checks. No production writes or credential attempts were made.

| Area | Current status | Finding | Required follow-up |
|---|---|---|---|
| Homepage | HTTP reachable | The production root returned HTTP 200. A full content/responsive sweep was not repeated. | Run a complete public-page browser sweep after deployment. |
| Login | Implemented; production login not tested | Frontend posts to `/auth/login`, then validates the bearer token with `/auth/me`. Production credentials were not available. | Owner to test with an approved admin account. |
| Logout | Implemented; production logout not tested | Backend deletes the current Sanctum token. No production token was used. | Verify with an approved account. |
| Authentication | Local tests pass; production login blocked | Login, role assignment, throttling, password reset and token revocation have feature-test coverage. | Confirm Railway mail transport and test with owner credentials. |
| Admin dashboard | API protected; frontend route guard fixed locally | Production dashboard API returns HTTP 401 without a token. The prior frontend rendered the admin shell and a static identity card without a token. Routes now redirect to `/login` when no token exists. | Deploy and verify the updated route in production. |
| API connectivity | Production public reads pass | Health, categories, products, services and media endpoints returned HTTP 200; category/product/service/media collections are empty. | Populate only with owner-approved business data. |
| MySQL connection | Application-backed reads pass; direct DB verification blocked | Railway displays MySQL as Online and production read endpoints successfully execute queries. Direct DB access and production migration status were unavailable. | Verify schema/migration state through an authorized Railway console. |
| Database writes | Local isolated tests pass; production writes not attempted | Laravel tests use an in-memory SQLite database. Production write verification requires an approved staging/test environment. | Provide a staging database and test-data cleanup plan. |
| Products/categories/services | API-backed UI exists; production catalog empty | Admin resource forms exist, but some workflows remain partial; production public lists currently contain zero rows. | Complete missing workflow UI and verify with authorized admin access. |
| Bookings | API available; production writes not tested | Public booking creation and protected admin booking APIs exist. | Test only in staging or with an explicitly approved test record. |
| Website media | Public read works; writes not tested | Public endpoint returned HTTP 200 with zero active media. Admin media writes remain protected. | Verify persistent storage and test in staging. |
| User management | API/UI partial; production not tested | Protected staff management exists; owner credentials are required for browser verification. | Test role/status changes with an approved account. |
| Deployment | Railway pass; Vercel behavior verified | Railway production reports success and is Online. Production `/dashboard` now redirects to `/login` without a token. Vercel deployment source revision remains unconfirmed. A preview deployment reports missing `VITE_API_BASE_URL`. | Restore Vercel project access to verify deployment provenance; decide whether previews should target staging or production API. |

## Browser checks

The stable Vercel homepage, vehicles, services, booking and login pages were loaded at CSS viewport widths 375, 390, 768, 1024 and 1440 px. Each had a rendered page heading and `documentElement.scrollWidth` did not exceed `clientWidth`. This checks horizontal overflow only; it is not a full interaction or accessibility audit.

## Confirmed local change

`/dashboard` and `/dashboard/:section` previously rendered the admin workspace when `evee_token` was absent. This exposed static admin presentation to unauthenticated visitors even though backend API authorization correctly returned 401. The frontend now redirects such requests to `/login`; this fix is committed and pushed as `5a542df`, and production browser verification confirmed the redirect. Server-side Sanctum and role checks remain authoritative.

## Known gaps

- Production admin login, logout, authenticated modules, database writes and mail delivery are unverified without owner credentials and environment access.
- The production catalog and active media are empty; no fake records were added.
- Full interaction/accessibility coverage and authenticated admin responsive checks remain unexecuted.
- Vercel's project settings redirected to login during inspection, so the exact source commit associated with the production bundle could not be confirmed.
- The preview deployment lacks `VITE_API_BASE_URL`. Pointing previews at production may enable production writes from preview code; choose a staging API or explicitly approve that configuration.
