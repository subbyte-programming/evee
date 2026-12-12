# EVEE Admin Module Audit

**Audit date:** 2026-12-11
**Production version:** `fix/production-api-stability` at `654b7fe`. The authentication work in this audit is uncommitted and not deployed.

The deployed dashboard is protected by Sanctum and the admin role. The API route list contains 34 protected admin endpoints. The frontend dashboard currently exposes Overview, Bookings, Sales, Purchases, Expenses, Invoices, Payments, Reports, Customers, Inventory, Technicians, and Website media.

| Module | Existing backend support | Frontend / acceptance status |
|---|---|---|
| Dashboard | Admin-only statistics endpoint | Read-only dashboard; unauthenticated production view confirmed; authenticated data blocked |
| Bookings | List and validated status/update endpoint | List/status view present; production update not tested |
| Sales | List, detail, and create; stock deduction and invoice logic covered by tests | Listing/ERP flows exist; full UI CRUD is not available |
| Purchases / suppliers | List/create, supplier list/create, receive purchase | Existing operational endpoints; each UI workflow not fully browser-tested |
| Expenses / categories | List/create | Existing operational endpoints; full edit/delete flows absent |
| Invoices | List/detail | Read-only |
| Payments / orders | Transactions list; order status and payment verification endpoints | UI exposes payments; end-to-end production updates not tested |
| Reports | Sales, profitability, purchases, expenses, and export endpoints | Existing reports; authenticated production export not tested |
| Customers | Admin-only list | Read-only |
| Inventory | Admin-only product inventory list | Read-only; no stock adjustment/history endpoint |
| Technicians | Admin-only list | Read-only; no technician CRUD endpoint |
| Website media | Admin-only list/upload/update/delete; public API filters active items | UI and backend flows exist; production upload/update/delete blocked by lack of authorized login |
| Home CMS | Admin-only home content update | No full editor acceptance performed |
| Reviews | Admin-only list/moderation | Backend exists; no complete frontend workflow acceptance |
| Products / vehicles | Public list/detail/search only | No protected product management CRUD API or dashboard module |
| Product categories | Public active-category list only | No protected category management CRUD API or dashboard module |
| Services | Public active list/detail only | No protected service management CRUD API or dashboard module |
| Quotations | No separate quotation routes or quotation-management UI found; bookings have a `quotation_amount` field | Separate quotation workflow is not implemented; do not represent it as available |
| User / staff management | No protected admin user-management route found | Not implemented |
| Business settings | Public website settings data only; no admin settings CRUD found | Not implemented |

## Phase 3 implementation checkpoint — 2026-12-12

| Area | Status | Evidence |
|---|---|---|
| Product/category/service admin APIs | PASS | Protected CRUD routes added with validation, uploads, pagination, and unsafe-deletion checks. |
| Product/category service frontend views | PARTIAL | Dashboard navigation loads real API records and empty/error states; full create/edit/delete forms remain to be completed. |
| Quotation management APIs | PASS | Protected quotation listing and status/validity/notes workflow added using the existing quotations schema. |
| Inventory adjustment API | PASS | Transactional stock adjustment prevents negative stock and creates stock-movement records. |
| User/staff management APIs | PASS | Protected admin-only listing and role/status updates prevent self role changes and self deactivation. |
| Account suspension support | PASS | The `users.active` migration is added and login rejects inactive accounts. |
| Business settings APIs | PASS | Protected settings list/update routes added for approved non-secret website configuration. |
| Quotation creation workflow | BLOCKED | Existing appointment schema can support an estimate, but a complete customer-facing quotation request/items workflow requires product-owner confirmation of validity and approval behavior. |
| Frontend CRUD forms | BLOCKED | API surfaces are implemented and tested; owner decision not required, but browser create/edit/delete forms require a follow-up UI implementation pass. |
| Production deployment | BLOCKED | Changes are local and uncommitted; no Railway/Vercel deployment was performed. |

## Catalog finding

Production read-only queries and API responses showed zero products, zero product categories, zero active services, and zero active website media. `GET /api/v1/products`, `/categories`, and `/services` returned HTTP 200 with empty collections; `/vehicles` displayed its empty state. This is an empty production catalog, not a search/filter defect. No products or categories were inserted.

The owner must supply approved, accurate product/category records and images before a catalog import can be prepared or executed. Do not run the general development seeder against production.

## Production authorization evidence

- The admin dashboard rendered its sign-in requirement without a stored session.
- The protected Website Media endpoint returned HTTP 401 without a bearer token.
- No authentication bypass, credential creation, or production write request was used.
- `GET /api/v1/products/1` returned 404 because the verified production catalog is empty; this is not evidence that a real product detail route is broken.
