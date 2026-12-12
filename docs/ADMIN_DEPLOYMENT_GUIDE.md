# EVEE Admin Deployment Guide

## Pre-deployment checks

1. Review `git status` and the complete diff.
2. Run frontend lint, tests, build and audit.
3. Run backend tests, Composer validation/audit and Pint.
4. Run migrations with a reviewed, approved deployment process.
5. Confirm Railway persistent storage and transactional mail configuration.

## Migration

Run the normal Laravel migration command only from the approved deployment environment:

```sh
php artisan migrate --force
```

Do not run `migrate:fresh`, `migrate:refresh`, or `db:wipe` in production.

## First administrator

Use the owner-controlled Railway terminal command:

```sh
php artisan evee:provision-admin
```

Do not commit credentials or send passwords/tokens through chat.

## Deployment status

Deployment is BLOCKED until the owner supplies verified Vercel/Railway access and an approved production release window. No production writes or credential changes were performed during this implementation checkpoint.
