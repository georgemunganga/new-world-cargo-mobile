# Phase 8 · Delivery evidence and persistent activity reads

[Milestones](milestones.md) · [Backend contract at 914fc5f](https://github.com/Newworldcargo/Cargo-Mangr/blob/914fc5f13ba2bbf4e4c895f752c2581aefbb121d/docs/mobile-phase-7.md)

This mobile milestone follows the backend Phase 7 release. Confirm the mobile_activity_reads migration and role routes are deployed before device acceptance. A read receipt acknowledges a message. Only the owning Customer's committed confirmation establishes mobile delivery evidence. Neither action verifies a third party’s signature.

## Customer handoff

1. Keep using the current authorized awaitingConfirmation list and explicit confirmation action. If the response is lost, call deliveryEvidence(String(item.shipmentId)) in src/infrastructure/laravel/delivery-evidence.ts. Pass a known confirmation receipt as the optional second argument to check that exact event.
2. GET /api/v1/shipments/{id}/proof-of-delivery returns pending on null data. Refresh the dashboard and shipment before another decision. A legacy record is historical evidence only. The owner result requires the same shipment ID, customer_confirmation method, receipt UUID and event time. A shipment-only lookup cannot identify which assignment was submitted. Never construct an assignment receipt locally.
3. exportProofOfDelivery checks evidence first, then requests the server document. The filename must match the tracking reference and the owner receipt must appear in the expected HTML format. A changed template or MIME type may block export until reviewed. An unavailable response must not trigger a generated substitute for a live shipment.
4. Ask for export only on an explicit user action. The authorized document contains contact information. Do not put its contents, receipt or personal details in analytics or notifications. Device sharing and storage still require acceptance.

## Agent and Driver handoff

The existing dashboard reads external activity for each authorized grant. Replayed records with readAt stay in history and no longer count as unread. ownerConfirmed is restricted to a customer confirm event in delivered state with a receipt UUID. Presentation, handover and return never confer that status. Recheck the assignment before any command.

Call the staging-api.js service only for receipts the user actually viewed. Pass an active session guard that becomes true on cancellation, logout, grant change or revocation.

```js
const apply = await api.readActivity(token, activity, displayedReceiptIds, cancelled);
if (!cancelled()) setActivity(current => apply(current));
```

- POST /api/v1/mobile/{role}/activity/read accepts 1–50 distinct displayed UUIDs. Apply the returned function to the latest snapshot in the same session. It preserves arrivals during the request. The server may reorder IDs. Only the complete matching set succeeds.
- Keep the badge unchanged on failure. Retry the identical list after uncertainty. Never acknowledge a cursor range. Clear state on 401 or 403. Rebuild on 404 and review the selection on 422. Older deployments without the route cannot persist reads.
- For a cross-device refresh, call api.dashboard with undefined previous activity, then continue with the returned activity while more is true. Respect request budgets and activityError. Incremental reads alone cannot see earlier acknowledgements. Display only the latest 50 external events. Clear local data on any grant change.
- The UI developer owns the display callback, session lifecycle and refresh controls. No automatic marking on receipt, new screens or background polling.

## Acceptance and rollback

- Customer tests/delivery-evidence.test.ts covers pending, denial, wrong identity, malformed proof, document mismatch, legacy export and storage failure. Rehearse confirmation, interrupted export and reopen on an authorized device.
- Both operator tests/activity-read.test.js suites exercise bearer requests, replay, selective acknowledgement, concurrent arrivals, cancellation and malformed responses. On two devices sharing a test grant, read one event then rebuild on the other. Compare a different grant and verify no read state crosses over.
- Confirm no owner proof during a dispute, presentation or return. Check the same UUID across the committed owner event and exported document. Verify no extra delivery, notification or ledger entry follows a repeated read.
- Roll back each mobile commit independently. Preserve server receipts. Delegation, chat, automatic escalation, matching and refunds remain outside this change.
