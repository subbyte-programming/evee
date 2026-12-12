# EVEE Admin User Guide

## Sign in

Open `/login`, enter an approved EVEE account, and use the owner-controlled account provisioned through `php artisan evee:provision-admin`.

## Admin navigation

The dashboard loads real database records for bookings, sales, inventory, customers, technicians, products, categories, services, quotations, users, settings, reports and website media.

## Safe operations

- Categories that are used by products cannot be deleted.
- Products referenced by sales cannot be deleted.
- Services referenced by appointments cannot be deleted.
- Inventory adjustments that would produce a negative balance are rejected.
- Inactive users cannot sign in.
- An administrator cannot change their own role or deactivate their own account.

## Data population

Do not add test or placeholder catalog data to production. Supply approved products, categories and images through an authorized owner-controlled workflow.
