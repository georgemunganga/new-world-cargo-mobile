# API handoff and gap register

[Handbook](README.md) · [Routes](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/routes/mobile-operations.php) · [OpenAPI](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-operations.openapi.yaml)

Paths below are relative to `/api/v1`. Send JSON accept headers, `X-NWC-Mobile-Client: 1` and the app's bearer for authenticated calls. Customer mutations also require `X-CSRF-Token` from `meta.mobileSession.csrfToken`. Customer login uses `/auth/login` with identifier and password, `meta.mobileSession.token` and GET `/session`. Worker login uses `/mobile/{role}/auth/login`, `data.access_token` and GET `/mobile/{role}/auth/me`.

## Integration inventory

The earlier dashboard notes reviewed d221b0a6. At the pinned backend revision, the following operations exist behind environment gates. The reviewed mobile sources do not establish end-to-end consumption. Verify the deployed backend, migrations and feature availability before switching clients.

| Surface | Existing client evidence | Required integration |
| --- | --- | --- |
| Customer | Profile, notifications, shipments, invoices and recent bookings | GET `/mobile/customer/dashboard` for full pendingBookings, shipments, delivered, unpaidInvoices and awaitingConfirmation. Avoid deriving totals from a 50-row page. |
| Agent | Authenticated account and local tools | Replace placeholders with role dashboard, real offers, collection and handover receipts. |
| Driver | Authenticated account and conditional delivery lookup | Use assignment manifest for trips. GET `/mobile/driver/deliveries/{shipmentId}` is a restricted status 5 lookup. A miss cannot clear the manifest. |
| Customer proof | Pilot route | POST `/mobile/customer/assignments/{id}/confirm` with received true and current revision. Require owner session and explicit confirmation. |

## Worker routes under `/mobile/{agent or driver}`

| Request | Inputs and client obligations |
| --- | --- |
| GET `/dashboard` | Display server role, branch, availability, offers, active work, today/week counts and permitted support data. Use server timezone. |
| PUT `/availability` | Send available and revision. Initially false at revision 0 per grant. Show acknowledged state. |
| GET `/assignments?page=1` | Drain hasMore, preserve dispatch position and render only item.actions. Use item.id for assignment mutations. Never reconstruct withheld label, address or package fields. |
| POST `/assignments/{id}/scan` | Optional precheck with a typed reference. Each physical action verifies its own reference. See [manual entry](manual-handover.md). |
| POST `/assignments/{id}/actions` | Send action, revision and printed reference for collect, release, receive or present. Retry identical request at original revision after timeout. |
| GET `/activity?after=0` | Persist nextAfter per account and grant after processing. Drain hasMore. Deduplicate by receipt UUID. Refresh assignments for allowed actions. |
| GET `/current-stop` and POST `/current-stop/start` or `/current-stop/end` | Start with assignmentId and revision, end with sessionId. Agent selects at assigned, Driver at in_transit. Text-only stops with navigationVerified false cannot authorize inferred coordinates. |

Receipt fields are id, assignmentId, revision, receipt, actor, action, state and occurredAt. Persist evidence before marking a step complete. Handle 401/403 by clearing protected views and rechecking authorization, 404/409 by reloading state, 419 by refreshing Customer CSRF, 422 by correcting input and 429 by honoring Retry-After. On server failure show stale state and reconcile writes.

## Location and refresh

POST `/mobile/{role}/realtime/token` with an empty object. Connect the private channel and refresh REST state on signals. On disconnect use bounded foreground polling with jitter and backoff. Close on background, resync on return and clear account-specific data on grant loss.

One-time location uses an assignment-scoped Customer request and eligible worker reply. For live sharing use POST `/mobile/{role}/assignments/{id}/location/live/{operation}`. Start with a current stop, explicit consent and selected audiences. Respect viewer demand and expiry. Keep coordinates in memory. Stop on withdrawal, exit or lost authorization. Customer watches only the matching assignment on an open shipment. Dispatch uses the protected web session. Do not track an entire route for one customer.

[Current stop](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-current-stop.md) · [Realtime and one-time location](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-realtime.md) · [Live sharing](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-live-location.md)

## Proposed financial reads

The [backend design](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/local-delivery-earnings.md) proposes GET `/mobile/{role}/earnings/summary` and GET `/mobile/{role}/earnings/entries` for Agent and Driver. Confirm pagination and terms before wiring these routes. [Work eligibility](operator-float.md) is a separate proposed decision.

## Backend work to confirm before adding endpoints

1. Document durable booking submission replay and lookup by client request after a lost response. Confirm quote validity, service zones, capacity and slot reservation semantics.
2. Agree proof for third-party recipients, exception holds, partial custody and returns. Reconcile with existing Cargo and legacy mission capabilities first.
3. Confirm payment initiation, signed provider callbacks, refunds and allocation to invoices. A wallet or methods read endpoint alone cannot prove payment execution.
4. Review existing Finance and payroll records before implementing the [proposed earnings contract](earnings.md). No driver settlement API was identified in the reviewed mobile operations surface.
5. Establish production configuration, access review and rollout for pilot-only routes. Do not simply remove environment guards.
