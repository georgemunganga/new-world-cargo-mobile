# Implementation register for local delivery

[Handbook](README.md) · [Milestones](milestones.md) · [Acceptance plan](verification.md)

The rows below are issue-ready specifications. “Pilot” indicates existing server support in the reviewed branch. “Design” requires agreement or implementation verification. No row implies a passing deployment.

| ID and owner | Input and required action | Completion evidence |
| --- | --- | --- |
| TEAM-01 · Admin and QA | Pilot. Verify migration, branch scope, account lookup and separate approval for both worker types. | Pending grants denied. Self-approval fails. Fresh sign-in works after approval. Suspended sessions lose access. |
| LD-02 · Customer and Booking | Design. Persist a draft and reconcile a lost submission by stable request key. Match edits to the active quote. | Double submit and restart produce one booking. Changed payload under the same key conflicts. |
| LD-03 · Booking desk and Billing | Design. Link reviewed booking, invoice, payment reference and converted shipment. Handle rejection after payment. | A paid but rejected booking has an owned refund case. One conversion per accepted request. |
| DSP-01 · Dispatch | Pilot with proposed work queues. Assign by branch, role, capacity and availability. Surface expired and declined offers for deliberate reissue. | No double assignment. Pending handovers cannot be reassigned silently. |
| OPS-02 · Agent and Driver | Pilot action API. Add manual entry to each physical action. Keep camera optional. | With camera denied, collect, release, receive and present all produce valid receipts. |
| OPS-03 · Branch and Cargo | Design. Record shift, rack, piece count, last holder, open discrepancies and supervisor sign-off. | Opening and closing piece counts reconcile. A pending transfer remains with the sender. |
| CASE-02 · Dispatch and Support | Design. Track cancellation, failed attempt, loss, hold, return and redelivery with ownership and deadlines. | Resolve one failed delivery through a return receipt while retaining original history. |
| POD-02 · Product and Backend | Design. Decide how an authorized third party can prove receipt. Scope any delegation to one shipment, with expiry, revocation and replay protection. | Owner-only pilot remains enforced until delegated proof is approved. Wrong recipient and reused proof fail. |
| FIN-04 · Finance and Membership | Design. Approve float model, eligible memberships, pricing, top-up verification and reversals. | Shadow cases pass without moving real funds. Active work survives insufficient float. |
| MSG-01 · All apps | [Phase 10](phase-10.md) connects active conversations to foreground and relay refreshes. Verify the UI lifecycle on devices. | No duplicate messages, no private details on lock screens and no access after revocation. |
| REC-01 · All apps | [Phase 11](phase-11.md) records interrupted actions by account, role and assignment. Verify a selected action again before submission. | Restart and check authorized evidence with no repeated POST. Keep shipment evidence distinct from an assignment receipt. |
| MSG-02 · All apps | [Phase 9](phase-9.md) supports role-scoped history, plain-text sends, exact retries and shared dispatch replies. UI wiring pending. | Validate account switch, concurrent replies and a duplicate-free retry. |
| CASE-03 · Dispatch and Mobile | Request support explicitly and read the server review status, deadline and resolution receipt. | Rehearse an overdue handoff and verify custody stays unchanged. |
| OPS-04 · Mobile | Later enhancement. Scan to fill the existing reference field after user action. | Same validation and receipts as manual entry. Denied camera permission leaves every core step available. |

## Minimum exception record

Reuse an existing authorized case mechanism when possible. Confirm coverage with the backend team before adding a route. Link case ID, type, assignment, shipment, affected pieces, last receipt, reported physical holder, branch, responsible queue, deadline, status, resolution evidence and audit timestamps. Keep private evidence separate from customer-visible updates.

Proposed lifecycle is open → investigating → awaiting action → resolved → closed. Record every transition with actor and reason. Reopening preserves the prior resolution. A closed support ticket alone cannot release stock, issue refunds or finalize earnings. Each affected system needs its own authorized receipt.

## Notification triggers

| Event | Audience and action |
| --- | --- |
| Booking received or changed | Sender opens the request and reviews any price change. |
| Offer issued or expired | Assigned worker opens current actions. Dispatch handles expiry. |
| Handover waiting or overdue | Assigned Driver and Agent check receipts. Supervisor resolves delays. |
| Presentation pending | Owning Customer can confirm actual receipt or request help. |
| Failed attempt or return | Sender sees next step. Dispatch sees the full case and deadline. |
| Top-up settled or reversed | Relevant operator refreshes eligibility. No automatic login or availability change to online. |
| Settlement held or released | Authorized payee sees the affected leg, reason and appeal path. |

Use a unique event and audience key. Recheck authorization on open. Suppress obsolete prompts after a newer state arrives. Keep REST state authoritative even if push delivery fails.

## Recommended order

First prove TEAM-01 and the current owner-receives pilot manually with synthetic records. Then close booking recovery and payment gaps, rehearse branch exceptions and decide third-party proof. Introduce compensation and float in shadow mode under separate controls. Add camera entry after the manual flow is dependable.
