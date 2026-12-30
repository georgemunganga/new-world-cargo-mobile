# Customer dashboard integration

> See the [NWC system handbook](nwc/README.md) and [updated integration matrix](nwc/contracts.md). The backend at 2ba5317a includes pilot dashboards, assignments, custody actions and Customer proof. The snapshot below predates those routes. Verify mobile adoption and deployment separately.

## Historical snapshot

Checked Cargo-Mangr feature/mobile-onboarding at d221b0a6. The dashboard uses the signed-in profile, notifications, shipments, invoices and bookings under /api/v1. Booking requests awaiting review stay separate from accepted shipments. The dashboard shows recent records only, including up to 50 recent bookings. Aggregate totals would require a summary contract or complete cursor traversal.

Customer-only credentials linked to a privileged account are restricted to session and password operations. They do not authorize shipment or billing reads. The dashboard handles forbidden responses without reporting a zero balance or an empty shipment history.
