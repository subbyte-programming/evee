# Database Schema

Core relationships include:

- Users belong to roles and optionally customer or technician profiles.
- Customers own scooters and create appointments.
- Appointments belong to services and may be assigned to technicians.
- Appointment status history preserves workflow changes.
- Product categories own products.
- Inventory and stock movements track quantity changes.
- Orders own order items and may own payments.
- Quotations and invoices preserve financial line items.
- Inspections, technician skills and notifications support operational workflows.
