# EVEE Authentication Verification

**Updated:** 2026-12-14

## Implemented flow reviewed

1. The frontend submits `POST /api/v1/auth/login` with email/password.
2. Laravel validates credentials and inactive-account status, records the sign-in activity and issues a Sanctum bearer token.
3. The frontend calls `GET /api/v1/auth/me` with that token and routes users according to their server-provided role.
4. Protected admin API routes use `auth:sanctum` plus server-side role checks.
5. Logout calls `POST /api/v1/auth/logout`; Laravel deletes the current access token.
6. Authorized 401 responses clear the local token and trigger the frontend session-expired redirect.

## Verification results

| Requirement | Result | Evidence |
|---|---|---|
| Local login/token issuance | PASS | Laravel feature tests cover admin login and authorized dashboard access. |
| Unauthorized admin API access | PASS | Local feature test expects 401; production `GET /api/v1/admin/dashboard` without a token returned 401. |
| Role authorization | PASS (backend tests/code) | Protected admin handlers check server-side role membership; staff-role controls are covered by local tests. |
| Login throttling | PASS (local tests) | Tests verify the configured limit returns 429 after repeated login attempts. |
| Password reset/token revocation | PASS (local tests) | Tests check generic reset responses and old-token invalidation. Production mail delivery is not verified. |
| Admin provisioning | PASS (implementation reviewed) | `evee:provision-admin` is interactive, accepts a secret password without echo, enforces a 12-character minimum and refuses a second privileged account. It was not run. |
| Frontend anonymous dashboard route | FIXED, PUSHED; PRODUCTION PENDING | `/dashboard` and nested dashboard routes now navigate to `/login` when no token is stored. Local browser verification confirmed the redirect; Vercel still serves the previous bundle. |
| Production admin login/logout | BLOCKED | No owner-approved credentials or authenticated production browser session were supplied. No credential attempts were made. |
| Production password reset email | NOT TESTED | Railway mail transport and reset-link delivery could not be inspected. |
| Production database user/account state | NOT TESTED | No direct production DB access. |

## Owner actions

- Use the approved admin account in the production browser to verify login, dashboard authorization and logout.
- If no admin account exists, use the reviewed interactive `php artisan evee:provision-admin` command through an authorized Railway console; never send the password in chat or terminal logs.
- Configure and verify a production transactional mail transport before relying on password reset.
- Do not bypass middleware or create default production credentials.
