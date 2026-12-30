# Architecture and data ownership

[Handbook](README.md) · [Contracts](contracts.md)

## Observed structure

Three React Native / Expo clients use the Laravel modular backend. The diagram shows logical dependencies. Dashed arrows describe target connections. No separate financial service or message broker is assumed.

```mermaid
flowchart TD
  C[Customer] --> P[CustomerPortalApi]
  A[Agent] --> M[Mobile operations pilot]
  D[Driver] --> M
  C --> M
  P --> B[Online booking]
  B --> S[Staff review and conversion]
  S --> H[Cargo shipment]
  H --> O[Staff dispatch and explicit offer]
  O --> M
  M --> R[Action receipts]
  M --> N[Private refresh signals]
  R -.-> E[Proposed earnings journal]
  E -.-> F[Finance payout and reconciliation]
```

| Record | Authority and invariant |
| --- | --- |
| Identity, app grant, application | Server binds subject, app and approval. An application session may edit its own application only. |
| Quote and draft | Customer edits the draft. Server evaluates geography and pricing. A displayed estimate cannot grant a discount or authorize dispatch. |
| Booking | Submission creates a request. Staff can review and convert a request into a shipment. Preserve the booking reference through conversion. |
| Shipment | Cargo owns the shipment ID, printed code, status and staff controls. A booking ID cannot be scanned as a shipment. |
| Assignment | Mobile pilot names the workers for one whole shipment. Assignment ID and revision govern writes. Keep legacy missions and delivery lookup separate. |
| Custody | Accepted actions produce receipts. Scanning, opening navigation and sharing a link do not transfer responsibility. |
| Current stop and location | Server scopes a session to an eligible assignment. A point is temporary operational information and cannot prove delivery. |
| Invoice and payment | Billing records the customer obligation. Payment evidence must come from the server. Driver pay needs a distinct obligation and payee. |
| Earnings and payout | Proposed journal ties a qualifying receipt to one policy, beneficiary, entry and settlement history. |

## Integration design

1. Keep the existing navigation and branding. Each screen reads a role-specific adapter. Store session secrets in secure device storage. Scope caches by app and account. Wipe scoped data on logout or revocation.
2. On foreground, validate access then load authoritative records. Render loading, empty, stale and unavailable states distinctly. Never turn an unavailable balance into zero or a failed fetch into an empty queue.
3. Submit writes with the contract's revision or idempotency mechanism. Display success only from persisted evidence. For ambiguous outcomes, reconcile before another write. Offline work may retain an unsent draft with consent. A queued scan cannot unlock a handover.
4. Use private refresh events to trigger REST reads. Restore missed activity from a cursor. For proposed financial posting, persist the business event and pending work atomically, retry consumption by unique event key and alert on unresolved items. Avoid coupling delivery confirmation to a payment provider.
5. Trace booking → shipment → assignment → receipt → earning → payout with opaque IDs. Record actor, server time, previous/new state, reason and correlation ID. Redact phone numbers, tokens, precise locations and files from logs. Restrict exports by role and branch.

## Implementation references

[Module registry](https://github.com/Newworldcargo/Cargo-Mangr/blob/2ba5317ae3a83c687ba334951531e699df928571/modules_statuses.json) · [API gates](https://github.com/Newworldcargo/Cargo-Mangr/blob/2ba5317ae3a83c687ba334951531e699df928571/routes/api.php) · [Portal routes](https://github.com/Newworldcargo/Cargo-Mangr/blob/2ba5317ae3a83c687ba334951531e699df928571/Modules/CustomerPortalApi/Routes/api.php) · [Booking conversion](https://github.com/Newworldcargo/Cargo-Mangr/blob/2ba5317ae3a83c687ba334951531e699df928571/Modules/Cargo/Services/OnlineBookingService.php) · [Legacy missions](https://github.com/Newworldcargo/Cargo-Mangr/blob/2ba5317ae3a83c687ba334951531e699df928571/Modules/DriverAppAddon/Routes/api.php) · [Operations controller](https://github.com/Newworldcargo/Cargo-Mangr/blob/2ba5317ae3a83c687ba334951531e699df928571/app/Http/Controllers/Api/MobileOperationsController.php)
