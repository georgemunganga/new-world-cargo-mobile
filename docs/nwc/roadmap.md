# Wider service specifications

[Handbook](README.md) · Target workflows beyond the first local delivery. Confirm existing portal and Cargo behavior before extending the API. These flows are separate from the whole-shipment pilot.

| ID | Journey and required information | Acceptance boundary |
| --- | --- | --- |
| EXT-01 · Assisted booking | Agent selects branch and service, verifies sender consent, captures minimum sender and recipient details, obtains a quote, confirms payer and issues a reference. | Restrict lookup to the assisted transaction. Reprint with audit. A duplicate request returns the same reference. |
| EXT-02 · Branch stock | Scan inbound package, reconcile expected pieces, record branch, rack, handler and time. Move with paired origin and destination evidence. | Missing, unexpected and damaged pieces enter a hold. Physical stock reconciles to receipts by branch and rack. |
| EXT-03 · Intercity / Katundu | Select origin and destination branches, pickup or drop-off, parcel details, line-haul option, cutoff and collection method. Build a versioned manifest, load, seal, transfer and reconcile at arrival. | Require departure and arrival records. A missed cutoff triggers rebooking. Notify for pickup only when the actual piece is available. |
| EXT-04 · Imports | Register origin, warehouse address and shipment reference. Match arrivals, capture measured weight and dimensions, consolidate with consent, quote, resolve customs holds, invoice and release for local delivery. | Explain changed measurements and charges. Prevent duplicate warehouse matching and release under an unresolved hold. |
| EXT-05 · Partial delivery | Maintain unique piece IDs and expected count. Record accepted, missing, refused and damaged units at every transfer. | Parent stays partial until every piece is resolved. Reconcile split shipments to the original manifest. Define per-leg compensation before activation. |
| EXT-06 · Direct pickup | Driver passes vehicle and capacity checks, receives a scoped pickup, verifies sender and label, takes custody and transfers to warehouse or recipient. | Add an explicit direct-pickup state path. Never simulate an Agent action with Driver credentials. |
| EXT-07 · Return or redelivery | Open a case from the original shipment. Record reason, holder, attempt, evidence, fee approval, destination and return assignment. | Retain the original history and close against a return receipt or authorized resolution. Prevent duplicate refunds or repeat fees. |
| EXT-08 · Business accounts | Select authorized organization, branch, cost centre, payer and approval limit. Support team bookings and scoped invoice statements. | Deny cross-organization access and unauthorized spend. Preserve the original requester and approver through staff changes. |

## FIN-01 · Customer billing

Quote → booking → invoice → payment attempt → verified allocation → receipt. Show amount due, currency, due date, payment options and invoice reference before initiation. Use one stable payment reference per attempt. Verify provider results server-side and deduplicate before allocation. A timeout remains pending until reconciled. Match wallet debits, collections and external transfers to the correct invoice. Return excess or unmatched funds for Finance review.

For cash, record the authorized collector, amount, currency, receipt and remittance batch. Reconcile expected cash against counted deposits and escalate variance. Keep cash-disabled pilot assignments isolated. For refunds retain the original payment, reason, approval, provider reference and partial refund balance. Keep payment, physical delivery and worker settlement as separate states.

## CASE-01 · Support, communications and privacy

Open a case from a booking, shipment, payment or earning with a scoped reference. Assign a team, severity, next action and response deadline. Record evidence, owner changes, customer-visible updates, resolution and reopen history. Restrict internal notes. Escalate safety incidents and missing custody immediately to Operations.

Provide an in-app inbox that opens the authorized record after session verification. Deduplicate by event and recipient. Respect channel preferences, hide sensitive lock-screen details and retain an in-app recovery path if delivery fails. Require deletion and retention rules for addresses, identity documents, evidence, location and audit history. Test revoked access and shared devices.
