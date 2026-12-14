# EVEE Database Verification

**Updated:** 2026-12-14
**Production writes:** None. No production records were created, modified or deleted.

## Evidence

| Check | Result | Evidence / limitation |
|---|---|---|
| Railway MySQL service | Online | Railway project canvas showed the MySQL service Online. This is control-plane status, not a direct SQL connection test. |
| Production application DB reads | PASS | `GET /api/v1/categories`, `/products`, `/services` and `/cms/media` returned HTTP 200. These code paths query their respective tables. |
| Production record counts | Empty | Public API returned 0 categories, 0 products, 0 services and 0 active media records. No record values were collected. |
| Production direct DB connection | BLOCKED | No authorized Railway shell/DB credentials were available. Application-backed reads provide indirect DB evidence only. |
| Production migration status/schema | NOT TESTED | Did not run Artisan commands against Railway or inspect production SQL schema. |
| Local configured DB | SQLite | Sanitized Artisan metadata reported the local default driver as SQLite. |
| Local migration status | PASS | `php artisan migrate:status` on the local SQLite database reported all listed migrations as Ran. This is not Railway migration evidence. |
| Local writes/updates/deletes | PASS | Laravel feature suite uses `RefreshDatabase` and in-memory SQLite; 33 tests and 182 assertions passed, covering application database operations. |

## Tables referenced by the application

Table names below are derived from current Laravel routes/tests, not independently enumerated from Railway:

| Module | Application table(s) | Production read | Production write/update |
|---|---|---|---|
| Users | `users`, `roles`, `personal_access_tokens` | Not queried directly | Not attempted |
| Products | `products`, `product_categories` | HTTP 200; 0 public products/categories | Not attempted |
| Services | `services`, `service_categories` | HTTP 200; 0 active services | Not attempted |
| Bookings | `appointments` and related tables | Not directly inspected | Not attempted |
| Quotations | `quotations`, `quotation_items` | Not directly inspected | Not attempted |
| Website media | `site_media` | HTTP 200; 0 active media records | Not attempted |

## Blockers and safe next steps

- Obtain authorized read-only Railway database access or run approved read-only diagnostics in the Railway service console to verify connection metadata, migration state, actual tables, indexes and foreign keys.
- Use an isolated staging database for CRUD verification. Existing local feature tests already exercise writes against in-memory SQLite.
- Do not use production seeders, destructive migration commands, or test writes against real customer/business records.
- If production write testing is required, obtain explicit authorization for a uniquely identifiable test record and agree on cleanup before writing it.
