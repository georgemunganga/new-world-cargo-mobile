# Phase 5 · Local delivery exceptions

[Handbook](README.md) · [Milestones](milestones.md) · [Backend source reviewed](https://github.com/Newworldcargo/Cargo-Mangr/tree/7d4a919ec6083f84d54788a62c764255168b3f82)

This version excludes customer refunds. Cancelling an eligible shipment, requesting a physical return or opening a case never initiates a refund. No commission, float, payout or transfer is adjusted by mobile. Finance must reconcile any disputed charge separately. Staging may take real payments.

## Customer integration

Use the authenticated repositories. The UI developer owns the buttons, navigation, confirmation dialogs and cache refresh. Pass the exact IDs and revision the person reviewed. Refresh the relevant lists after each change.

| Operation | Entry point and guard | Expected result |
| --- | --- | --- |
| Cancel shipment | `repositories.shipments.performAction(id, "cancel", revision)` checks the owned shipment, pending status and server permission before POST to `/shipments/{id}/actions` with If-Match. | Accept only the same ID, cancelled status and next revision. A booking draft or unconverted booking cannot use this path. |
| Cancel pickup only | Call `repositories.localExceptions.currentPickup(shipmentId)`, then `cancelPickup(selection)` after confirmation. | Only the current requested or scheduled pickup can be cancelled. Refresh before POST to `/pickups/{pickup}/cancel`. This leaves the shipment intact. Use this revision-aware method for new work. |
| Report an issue | `localExceptions.report({ shipmentId, issue, detail, attachmentFileId? })` resolves an owned local shipment with report_issue permission. | Creates one support case per submission and checks its subject and attachment. An uploaded file must belong to the customer and have purpose support-attachment. Never send a local file URI. |
| Follow a case | `localExceptions.getCase(id)`, `support.listCases()`, `support.attachEvidence(caseId, fileId)` | The portal in_review status maps to waiting. A case number confirms receipt by support only. |
| Physical return | `returns.submitReturn({ shipment, reason, handover })` for delivered shipments. Use `localExceptions.getReturn(id)` and `cancelReturn({id, shipmentId, revision})`. | Show the returned record even when the server reuses an active request. Only requested returns can be cancelled. No change to proof of delivery. |

Issue codes are `missed_pickup`, `failed_delivery`, `missing`, `damaged`, `disputed_delivery` and `cancellation_help`. A disputed delivery must never call the receipt confirmation API. Support reports are normal-priority cases. Report once, check the list after a timeout, and escalate unmatched cases to the branch. There is no server idempotency key for case creation.

## Agent and Driver integration

Use the existing authenticated dispatch function. These commands use GET only. Pass the current cancellation callback so logout or a screen change discards an in-flight result.

```js
const result = await dispatch(token, { kind: "exception", item, issue, cancelled });
const check = await dispatch(token, { kind: "reconcile", item, action, after: 0, cancelled });
```

- Select valid issue codes with `issues(role, item)` in `src/infrastructure/auth/delivery-exceptions.js`. Offers use the existing decline action. Reassignment requests apply after acceptance.
- An assigned Agent can report pickup_failed. After collection the Agent retains custody through handover. Both roles may flag handover_failed at handover. After receipt the Driver can flag delivery_failed, and at awaiting_customer can flag disputed_delivery. The current custodian can flag missing, damaged or return_to_branch. These describe requests for help.
- The exception command reloads the manifest and compares assignment, shipment, state, custodian and revision. On draft, offer the prepared message through the existing dispatch contact channel. Do not claim it was sent. On changed or unavailable, discard stale actions and reload. Honor stopSharing by ending any active location lease. Keep the parcel secure and wait for authorized instructions.
- For a lost action response pass the original item and action to reconcile. It checks up to five pages of activity for the same assignment, next revision, actor, action, expected state and receipt. Continue more using the returned after cursor. Confirmed proves the original action only. Reload the current assignment. Changed or unconfirmed requires review. Never infer success, reassign a parcel, duplicate a scan or automatically replay a write from a missing row.

## Backend work and acceptance

[Mobile routes](https://github.com/Newworldcargo/Cargo-Mangr/blob/7d4a919ec6083f84d54788a62c764255168b3f82/routes/mobile-operations.php) and [portal routes](https://github.com/Newworldcargo/Cargo-Mangr/blob/7d4a919ec6083f84d54788a62c764255168b3f82/Modules/CustomerPortalApi/Routes/api.php) describe source. Deployment remains to be verified.

1. Dispatch needs persisted failed attempts, operator incidents, supervisor reassignment after acceptance, a return-in-custody workflow and case escalation deadlines. Offer expiry or decline alone cannot transfer a parcel. Add authenticated, revision-checked writes with replayable receipts and an audit trail before enabling automatic transitions.
2. Customer support needs server validation of shipment linkage and duplicate prevention. Pickup current returns a single record. Verify consignment and shipment cancellation status agree, including a paid shipment, before pilot use. Verify atomic conflict handling when two devices cancel together.
3. Finance must define and authorize any commission corrections, with signed ledger entries and reconciliation. Existing administrator reporting grants no mobile adjustment authority.
4. QA should test a stale revision, denied access, a dropped write response, an offline lookup, a replacement assignment, a damaged parcel, and a contested handoff. A stale, mismatched or missing receipt must leave custody unconfirmed. On 401 or 403 end the affected session or refresh permissions. On 409 reload without automatic resubmission.
5. Run Customer Vitest local-exceptions and local-delivery-operations, both operator Node delivery-exceptions and dispatch suites and the Phase 4 rehearsal. Backend maintainers should review the new app heads and dispatch adapter hashes in tests/mobile/clients.json. Device acceptance and staff sign-off remain outstanding. Record only redacted IDs, revisions, expected and observed states and the responsible reviewer.

## Phase 5B · Lost responses and concurrent actions

The existing action handlers perform these checks without a new screen. Only an explicit user action can initiate a write. An overlapping write for the same assignment, confirmation or cancellation resource is blocked while its request is pending. These guards are in memory. Server revision and ownership checks remain necessary across devices and restarts.

| Interrupted operation | Recovery | Evidence required |
| --- | --- | --- |
| Customer cancels a shipment or physical return | After a network error, timeout or HTTP 5xx, GET the original resource once. | Same record, cancelled status and exactly the next revision. Returns must also match the shipment ID. |
| Customer cancels a pickup | Refer the customer to the branch when the response is lost. | The current pickup list cannot prove cancellation. Never substitute another pickup. |
| Customer confirms delivery | Keep confirmation explicit. Allow a deliberate retry with the same proof after the prior request ends. | Customer actor, original assignment, confirm action, delivered state, next revision and nonblank receipt. |
| Agent or Driver accepts, declines or records custody | After a transport error or HTTP 5xx, check up to five activity pages for the original action. Never resend the POST during recovery. | Match assignment, role, next revision, action, resulting state and nonblank receipt. A missing job or replacement assignment proves nothing. |

Operator callers can supply a session cancellation callback and a known activity cursor from before the action. The default cursor is zero. If the automatic search ends without a match, inspect the error's recovery field. Continue a more result with the returned after cursor and the explicit reconcile command. On changed or unconfirmed, refresh and consult dispatch before another physical action. Authorization failures, conflicts and throttling never trigger an automatic replay.

Run the local delivery operations and exceptions tests in Customer and the dispatch and delivery exceptions tests in both operator apps. Verify with simulated responses first. Device testing must include backgrounding during a request, loss of network immediately after submission, and a revoked operator grant. Review the Customer dashboard and both dispatch file hashes with the backend team before refreshing compatibility pins. No customer refund operation is included.
