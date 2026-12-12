# EVEE Admin Authentication

## Current authentication flow

- Laravel Sanctum personal access tokens are issued by `POST /api/v1/auth/login`.
- The React client verifies the token with `GET /api/v1/auth/me`, then stores it in browser local storage as `evee_token`.
- Protected API requests use the `Authorization: Bearer` header. Admin endpoints require the `admin` role server-side; hiding dashboard UI is not treated as authorization.
- `POST /api/v1/auth/logout` revokes the current token.
- Login, customer registration, password-reset requests, and password resets are limited to five requests per minute per IP.
- Password reset uses Laravel's database token broker. Reset links are sent to the configured frontend URL, expire after 60 minutes, and successful password changes revoke all existing Sanctum tokens.
- Forgot-password requests return the same response whether or not the submitted email exists. The reset endpoint returns a generic invalid/expired message.
- Reset requests are intentionally unavailable when the active mailer (or a failover transport) uses Laravel's `log` or `array` mailer; reset tokens must never be logged or silently discarded.
- A 401 from a request carrying a bearer token clears the browser's stored token and redirects the user to sign in.
- Token lifetime is not currently configured. Adding expiration would invalidate existing tokens based on their creation time, so production expiration policy requires an owner-approved duration and rollout.
- The current users schema has no disabled/suspended status field. Login cannot claim to enforce account suspension until that model is added.

## First administrator provisioning

There is no public admin registration endpoint. To provision the initial owner account, run this command from the deployed Laravel service terminal after migrations have completed:

```sh
php artisan evee:provision-admin
```

The command prompts interactively for a name, email, optional phone number, and a password entered without echo. Use a unique password of at least 12 characters. It refuses to run if an admin account already exists, refuses an email already assigned to another user, does not print the password, and does not change an existing account.

Do not run `db:seed` to create a production administrator. The development seeder is intended for isolated environments and is not the owner-controlled production provisioning process. Do not send passwords, reset tokens, or API tokens in chat or commit them to Git.

## Password reset mail setup

Configure a production transactional mail transport in Railway; do not use Laravel's `log` mailer for reset messages. Set `APP_FRONTEND_URL` to the canonical EVEE frontend origin (currently `https://evee-taupe.vercel.app`) so the reset email opens `/login` with the one-time token and email query parameters. Keep mail credentials in Railway's private variables, never in the frontend or repository.

The app's `.env.example` contains a non-secret frontend URL default. Confirm the production mail transport and deliverability from the Railway service owner before relying on password recovery.

## Remaining authentication checks

- Production admin login and protected dashboard operations require owner-authorized credentials and remain untested.
- Password reset email delivery requires the owner to verify the configured production mail transport.
- Sanctum token expiration and account suspension remain unimplemented pending a backward-compatible policy/schema decision.
- Sanctum bearer tokens are stored in browser local storage; migration to an httpOnly cookie/session requires an explicit architecture decision because the frontend and API are on separate production origins.
- User account suspension is implemented with the `users.active` field. Inactive accounts receive the same generic invalid-credentials response as unknown credentials.
