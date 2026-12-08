# EVEE API

Base URL: `/api/v1`

## Public endpoints

- `GET /health`
- `GET /services`
- `GET /services/{id}`
- `GET /products`
- `POST /bookings`
- `POST /service-tracking`
- `POST /contact`
- `POST /auth/register`
- `POST /auth/login`

## Sanctum endpoints

- `GET /auth/me`
- `POST /auth/logout`
- `GET /bookings`
- `GET /orders`
- `GET /admin/dashboard`

Protected endpoints require `Authorization: Bearer <token>`.
