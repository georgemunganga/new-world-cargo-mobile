# Phase 3 · Payments, float and commissions

[Handbook](README.md) · [Milestones](milestones.md) · 30 December 2026

Mobile integration on `feature/mobile-staging-api`. Backend source reviewed at [1cfb23b](https://github.com/Newworldcargo/Cargo-Mangr/commit/1cfb23b34206726f545043dc6503df50ac701053) on `feature/mobile-onboarding`. This describes source behavior. Confirm deployment, provider configuration and test accounts separately. Earlier proposals in [earnings](earnings.md) and [float](operator-float.md) remain design inputs wherever broader than this scope.

## FIN-01 · Customer

Use Bills for a backend-issued invoice. A local delivery quote alone cannot start payment. Mobile supports ZMW mobile money for a Zambian number. USD card checkout remains outside the mobile flow. A branch must handle unsupported invoices.

1. On opening payment, check the durable invoice operation first. With no stored operation, read `GET /api/v1/payments/invoices/{invoice}/intent`. Only a missing or explicitly failed/retryable matching attempt permits a new explicit Pay.
2. Read `GET /api/v1/payments/invoices/{invoice}/checkout`. Require the same invoice, positive total in ngwee, ZMW and an allowed mobile-money method. A changed amount requires fresh review.
3. Persist the original UUID, invoice and amount before `POST /api/v1/payments/intents`, sending the UUID as both `Idempotency-Key` and `idempotencyKey`. No amount, PIN or card data is supplied by the app. Persist the intent reference when returned. On restart, timeout or lost response, check only the exact request UUID or known intent ID with GET; never create another operation while uncertain.
4. Match invoiceId, mobile-money method, intent reference, currency and amount. On succeeded, read `GET /api/v1/invoices/{invoice}` and require a matching paid invoice before confirmation. An explicitly retryable failed intent also requires a matching unpaid invoice before releasing the record. Unknown, missing or conflicting results remain confirmation pending. Leaving the screen does not cancel the provider request. See [P0.2 recovery and rollout](payment-recovery.md).
5. The backend now refuses direct customer wallet deposits. Keep wallet history readable and wallet invoice spending disabled. See [Phase 4](phase-4.md) for checkout expiry, provider errors and dispatch release.

## FIN-02 · Agent and Driver

Open Performance with a current grant. Each role uses its own bearer session and `/api/v1/mobile/{role}/wallet`. Refresh on entry, foreground return and dashboard refresh. A wallet error must leave accepted custody tasks accessible.

| Backend value | Mobile treatment |
| --- | --- |
| availableMinor, reservedMinor, minimumMinor, shortfallMinor | Show separately. Available already excludes holds. |
| fixedCommissionMinor, commissionBps | Show approved terms. 100 basis points represent 1%. Under TERMS_REVIEW treat prior values as historical. |
| floatQuote.commissionMinor | Estimated for this offer. The backend owns the basis and rounding. |
| pendingCommissionMinor | Pending earnings after delivery confirmation. Exclude from float and payouts. |
| entries | Use nextBefore for older pages of up to 50 entries. Deduplicate by entry ID. Display references and settlement decisions separately from server balances. |
| exempt, unconfigured | Do not fabricate a zero balance. Use server eligibility for new work. |

The existing acceptance flow confirms the server fee and terms. Daily fees require the quoted expiry and explicit go-online confirmation. Fixed or percentage holds reduce available float on acceptance. Customer confirmation posts the delivery fee and pending commission. Check expiry and release with dispatch. Never infer driver revenue from the customer bill or aggregate delivery counts.

Only offer a purchase when the backend enables it. Enforce the returned limits and collect explicit consent. POST `wallet/purchases` with a UUID requestId, phone and integer amountMinor. Secure storage keeps opaque references per environment, role and user. The backend binds retries to the original payer and amount. Use identical details after an uncertain response. Recover pendingPurchase via GET and explicitly POST `wallet/purchases/{id}/verify` to check. Pending blocks a second collection. Credited requires a refreshed balance. Failed permits a new request. Check reviewPurchases across devices. An unresolved review blocks new collections and requires Finance reconciliation. Funding never switches availability on.

## FIN-03 · Release gates

- Operator collection currently requires the backend's Lipila sandbox and approved callback host. Keep production collection off until Finance signs off on provider reconciliation and exception handling.
- Backend now supports cross-device holds, statement pagination, dual approval and append-only reversals. Payout and refund approvals record decisions only. Confirm actual transfers with Finance. A fee reversal restores float. A commission reversal reduces pending earnings.
- Finance must approve commission basis, withholding, timing, dispute handling and dual approval. Reconcile provider collection reference, currency, amount, invoice allocation or float credit, ledger entry and exception owner. Keep customer receipts, purchased float and operator earnings separate.
- UI team owns layout and visual refinement. Keep the existing Bills and Performance entry points. Preserve explicit consent, separate balances, readable errors and read-only status checks.

## Acceptance rehearsal

Use controlled accounts and a sandbox provider. Record sanitized IDs and actual results. Automated checks use simulated responses.

1. Pay one eligible ZMW invoice. Interrupt after POST, restart and check again. Confirm one provider request, one allocation and one matching receipt. Repeat with a stale price, USD, a declined payment and delayed allocation.
2. Use the same identity with Agent and Driver grants. Fund only one role, repeat verification and confirm exactly one ledger credit with no balance change in the other role. Test minimum, maximum, fractional ngwee, review, denial and offline recovery.
3. Accept a priced job. Compare the hold, offer commission and delivery posting. Confirm once, replay and verify no duplicate entries. Check daily cutoff in Africa/Lusaka, exemption and grant replacement.
4. Reconcile exceptions against the provider statement before enabling live money movement. Device and provider acceptance remain open.
