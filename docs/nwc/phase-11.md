# Phase 11 · Recover interrupted local delivery actions

Phase 12 extends this service with [batch review and incident/confirmation recovery](phase-12.md). Use the newer handoff for those operations.

[Milestones](milestones.md) · [Backend review](https://github.com/Newworldcargo/Cargo-Mangr/blob/66680ab16cea2a6f0522d1de00908882878c0af8/docs/mobile-client-review.md) · [Delivery proof](phase-8.md) · [Incidents](phase-5.md)

An app can close after the server commits an action and before the device receives its receipt. This service checks the authorized server record after restart. It never runs a saved command. The backend review at 66680ab added no new delivery routes. This milestone covers operator offers, collection, handover, presentation and owner confirmation. Keep incident reporting, return tenders, payment recovery and matching on their existing paths.

## Integration for the screen developer

Use the recovery service for both initial submission and subsequent checks. Existing direct calls still work but do not create restart records. Replace the corresponding direct write at the screen boundary. Do not invoke both. Pass a cancellation callback that becomes true on logout, account or grant change, or unmount. Recreate the service on a fresh authenticated session. Clear screen copies on logout.

- Customer imports customerDeliveryRecovery from src/infrastructure/laravel/customer-delivery-recovery.ts. Await customerDeliveryRecovery(cancelled) after sign-in. The service reads the authenticated profile and uses the current native session. After the owner explicitly confirms physical receipt, call service.submit(item, true) with the selected awaitingConfirmation entry.
- Agent and Driver await api.deliveryRecovery(token, cancelled) from src/infrastructure/auth/staging-api.js. The service verifies the role identity. After explicit selection call service.submit({ item, action, reference, confirmed: true }). Use a current manifest item and the printed parcel reference for physical actions. Never infer physical custody from a screen transition.
- Before starting another action, call service.pending(). For a selected entry call service.check(entry.id). Keep the returned record and result together. A check performs only authenticated server reads and local bookkeeping. Show the outcome before any decision.
- After review and deliberate acknowledgement call service.finish(record, true) with the exact checked record from that service instance. This removes a local reminder only. An unresolved outcome needs operational review before clearing. Reopen the authorized record and ask for a fresh user decision before another write. No automatic replay or automatic location sharing.

## Server checks

| Outcome | Meaning and next step |
| --- | --- |
| Operator confirmed | The role-scoped activity stream matches assignment, actor, action, next revision, state and nonempty receipt. Refresh current custody before proceeding. |
| Operator more | Continue check on the same ID. Each call reads at most five pages and saves its cursor. Clearing is disabled during pagination. |
| Operator unconfirmed or changed | No matching evidence yet or a different action took that revision. Check again or involve dispatch. Never infer success from absence. |
| Customer awaiting_confirmation | The same assignment, shipment and revision still appear on the owner dashboard. Verify the parcel again. |
| Customer changed | The assignment or revision changed. Discard the old selection. |
| Customer shipment_evidence | The server returned owner proof for this shipment. It does not identify the originating assignment. Do not label this as the original assignment receipt. |
| Customer review_required | Proof is missing or legacy. Escalate uncertainty through existing support. |

The server remains authoritative for grants, payment eligibility, custody and expiry. Operator submission refreshes the manifest and compares revision, shipment, custody, pieces, code, expiry, allowed action and any accepted float terms. Customer submission rechecks the latest pending list and code. The existing server revision check remains necessary after these reads.

## Device storage and release

Expo SecureStore keeps up to ten unresolved records per environment, account and app role. Each retains only assignment and shipment IDs, revision, state, action, local start time and activity cursor. Do not store contact data, parcel references, credentials, location or payment amounts. Records survive logout for the same account to recover later. A different device or a wiped secure store requires manual server review. Storage failures before submission block the write. A lost or rejected response can leave a record for review. Failed local cleanup cannot turn a verified action into a second submission.

Run the delivery-recovery suites in all apps. These simulate storage and transport. On QA devices interrupt immediately before POST and after server commit, restart, switch accounts, then sign in as the original actor. Verify no second write, no duplicate ledger entry, rejection of changed offer terms and unchanged custody on a failed scan. Test the expiry of a grant and a replacement assignment. Record device evidence separately.

The screen integration and device rehearsal remain open. Before rollback reconcile outstanding markers. Reverting the mobile service does not undo a server action. A future backend improvement would expose an owner-scoped lookup by assignment and revision so the Customer can verify an exact lost receipt.
