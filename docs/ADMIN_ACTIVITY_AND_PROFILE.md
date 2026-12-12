# EVEE Administrator Profile and Activity

## Super administrator

- Primary local account: `abdulsubhann011@gmail.com`
- Role: `super_admin`
- The account can open all admin modules and create/edit staff accounts.
- Only one super-administrator account is permitted.

## Profile

- The Profile page displays name, email, role, account status and active session count.
- Name and phone can be updated through `PUT /api/v1/admin/profile`.
- Password changes use `PUT /api/v1/customer/password` and require the current password.
- Password changes revoke all active Sanctum tokens.

## Activity

- `GET /api/v1/admin/activity` provides administrator login and account-management events.
- Login, staff creation, staff update and staff deletion write real `activity_logs` records.

## Running sessions

- The admin user list shows the number of active personal-access-token sessions.
- User deletion revokes all sessions for the deleted account.
