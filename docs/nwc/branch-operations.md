# OPS-03 · Branch and dispatch operating procedures

[Handbook](README.md) · [Manual handover](manual-handover.md) · [Work eligibility](operator-float.md)

This is the proposed operating procedure for a staffed local delivery point. Shipment Team and mobile pilot references describe existing backend behavior. The opening checklist, exception queues, stock reports and closing controls are requirements to implement or confirm.

## 1. Authorize the team

The [Shipment Team backend](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/shipment-team.md) separates operational membership from web privileges. Use the Driver approvals or Agents & Partners screen for managed memberships. Do not grant broad administrative permissions to solve a mobile access issue.

1. An authorized branch requester checks the exact account email. Multiple matches go to identity review. Confirm branch, person, role and vehicle or partner organization. Submit a reason. A pending request grants no work access.
2. A separate authorized reviewer approves or rejects with a reason. The requester, last editor and subject cannot approve. Administrator identities have additional top-admin and password requirements. No impersonation.
3. Approval links the identity and operational grant. Sign in again. Existing web roles remain unchanged. Staff Agent membership cannot silently become an external partnership.
4. Finish or explicitly reconcile existing work before planned suspension, partnership changes or removal. Emergency revocation invalidates access immediately. Dispatch must locate each parcel and obtain documented transfer evidence. Revocation alone moves no stock.
5. Deactivation preserves history. Restoration requires fresh approval. Keep membership suspension separate from low float and voluntary offline status.

## 2. Open the shift

The supervisor records branch, date, shift, responsible staff and unresolved items from the previous shift. Compare physical parcels with the opening register by shipment and piece count. Record rack location, seals and discrepancies. Verify each worker can access only the correct branch and assignments. Check vehicle fitness, capacity, documents, phone connectivity and support contacts. Confirm effective availability before allocating new work.

## 3. Turn a request into work

| Queue | Owner and checks | Exit condition |
| --- | --- | --- |
| Submitted booking | Booking desk checks duplicate references, area, contents, prohibited items, weight, vehicle, recipient, pickup window and quoted charges. | Accept, request corrections or reject with a reason visible to the sender. |
| Price or payment exception | Billing checks quote validity, customer approval for changed totals, invoice and provider evidence. | For proposed prepaid service, release only after verified payment. A failed booking after payment requires a linked refund or resolution case. |
| Ready for dispatch | Staff convert the approved booking once and link the shipment. Verify readable label, piece count and service point. | One shipment and a clear pickup instruction. Tell the sender whether to bring it in or await collection. |
| Awaiting acceptance | Dispatch checks branch, staffing, vehicle, workload, availability and any enabled eligibility rule. Queue the eligible shipment and issue the pilot offer. | Both workers accept before expiry. On decline or expiry recheck the existing web dispatch and reissue deliberately. |
| No capacity | Dispatch offers another time or approved alternative and records the customer's choice. | Rebook with consent or cancel and reconcile any payment. Never promise an unassigned Driver. |
| Active shipment | Agent and Driver use the manual procedure. | Receipt history agrees with the physical holder. |

Doorstep pickup by a Driver without an Agent needs EXT-06. Keep that option unavailable until a direct custody path is authorized. A provisional booking does not authorize physical collection.

## 4. Resolve interruptions

Create a case with case ID, shipment and assignment references, affected pieces, last receipt, actual holder, location, reason, reporter, assigned resolver, next review time and customer update. Keep evidence access scoped. Every unresolved case must have an owner and next action.

| Event | Required decision and evidence |
| --- | --- |
| Customer cancels before collection | Verify current state, stop outstanding offers, record reason, release approved reservations and decide refund. Confirm cancellation only after the server acknowledges it. |
| Cancellation or address change after collection | Freeze the original route, validate requester, coverage and repricing. Obtain consent and dispatch authorization for a revised route or return leg. Preserve original custody. |
| Recipient unreachable, refuses or is different | Record attempt and contact outcome. Contact dispatch. Use a documented retry window or return instruction. Never mark delivered to close a trip. |
| Vehicle breakdown or shift handoff | Keep the current custodian recorded. Dispatch verifies replacement eligibility and reconciles all pieces with paired transfer evidence before departure. |
| Loss, damage or suspected fraud | Protect remaining goods, notify supervisor, restrict evidence and escalate to the designated incident owner. Hold disputed settlement until resolved. |
| Return to point | Obtain receiving staff acknowledgement, reconcile pieces, allocate a rack and alert the sender. Close after confirmed return or approved alternative disposition. |

Product and Operations must approve deadlines, contact attempts, storage limits, fee and refund rules, third-party proof and authority to write off stock. Until then, route exceptions to supervised review.

## 5. Close the shift

1. Stop new offers and keep outstanding obligations visible. Review aging offers, collected parcels, pending handovers, unconfirmed presentations and returns.
2. Reconcile **branch pieces** as opening stock + physical receipts + returns received − acknowledged issues − authorized removals. An Agent release awaiting Driver receipt stays on the branch register. Count a return once.
3. Example with intact shipments of two, three and four pieces. Opening two plus three collected plus four returned minus three acknowledged by a Driver leaves six on site. If the Driver has yet to acknowledge, expect nine.
4. Check the physical count by rack and compare both receipt histories. Log each variance separately even when totals offset. Transfer unresolved cases to a named incoming supervisor with acknowledgement.
5. Finance separately reconciles customer settlements, refunds, operator entitlements, purchased float and payout exceptions. No Driver cash collection. Record sign-off, variance owners and next review times. Never delete receipts to balance a shift.
