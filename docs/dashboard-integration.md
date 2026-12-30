# Customer dashboard integration

> See the [NWC system handbook](nwc/README.md) and [updated integration matrix](nwc/contracts.md). The backend at 2ba5317a includes pilot dashboards, assignments, custody actions and Customer proof. The snapshot below predates those routes. Verify mobile adoption and deployment separately.

## Phase 2B

[Current behavior, backend requirements and tests](nwc/phase-2b.md) supersede the earlier read-only dashboard scope.

## Phase 2A · DASH-01

Reviewed against Cargo-Mangr d9198c5d. GET /api/v1/mobile/customer/dashboard provides account-wide shipment, delivery, pending booking, unpaid invoice and receipt-request counts. The cache key includes the account ID. Recent lists remain paged. Verify totals with more than 50 records and check that a denied account sees no cached totals.

Automated tests use fixtures. Verify with an authorized account on a device before sign-off.

## Historical snapshot

Checked Cargo-Mangr feature/mobile-onboarding at d221b0a6. The dashboard uses the signed-in profile, notifications, shipments, invoices and bookings under /api/v1. Booking requests awaiting review stay separate from accepted shipments. The dashboard shows recent records only, including up to 50 recent bookings. Aggregate totals would require a summary contract or complete cursor traversal.

Customer-only credentials linked to a privileged account are restricted to session and password operations. They do not authorize shipment or billing reads. The dashboard handles forbidden responses without reporting a zero balance or an empty shipment history.
