# Phase 4 · Paid local delivery and dispatch

[Handbook](README.md) · [Payments and operator statements](phase-3.md) · [Backend rehearsal](https://github.com/Newworldcargo/Cargo-Mangr/blob/1cfb23b34206726f545043dc6503df50ac701053/docs/mobile-phase-4.md)

Reviewed 30 December 2026 against Cargo-Mangr `feature/mobile-onboarding` at [1cfb23b](https://github.com/Newworldcargo/Cargo-Mangr/commit/1cfb23b34206726f545043dc6503df50ac701053) including [af760e3](https://github.com/Newworldcargo/Cargo-Mangr/commit/af760e32a1f24c2c8a422e396f573b386d88ed14). Confirm which revision is deployed before rehearsal. Mobile uses `feature/mobile-staging-api`. All three roles retain their existing navigation.

## One shipment, three identities

Use a new local booking, a customer, an approved branch agent and a separately approved driver. Staff need dispatch and shipment payment permissions. Confirm the operator settlement migration is applied and use only a configured sandbox with test identities. The backend handoff reports collection disabled. Never edit a paid flag to pass this test.

| Step | Owner and expected evidence | Stop or retry |
| --- | --- | --- |
| 1. Booking | Customer submits a local draft. Staff review pickup, route, recipient and cargo, convert the booking and send it to Dispatch. | A quote alone is insufficient for payment. |
| 2. Billing | Staff open Mobile delivery and issue a ZMW bill. Preserve signed pricing. Enter an agreed price only for an unpriced booking. | Escalate discrepancies to Finance. Never assign a cash collection to the driver. |
| 3. Customer payment | Bills checks for an existing attempt on entry. A pending or review attempt allows status checks only. Pay rechecks the latest attempt and exact checkout amount. | Test a lost response and reopen. A 422 requires a fresh review. A 503 means service unavailable. Verify one receipt and one invoice allocation. |
| 4. Release | The backend verifies a completed invoice, successful matching collection and valid non-refunded receipt. Staff assign the driver and send a directed offer to the branch agent. | Verify unpaid and refunded shipments are blocked. A queue entry alone grants no custody. |
| 5. Acceptance | Agent accepts agent_offer. Driver accepts driver_offer. Confirm each role's fee and terms. Expect assigned. | Check online status, grants, float and expiry. A conflict requires refresh and renewed consent. |
| 6. Handover | Agent collects and releases the labelled parcel. Driver receives the matching parcel. Expect collected, handover and in_transit in order. | Agent retains custody until receive succeeds. GPS interruption must leave manual entry usable. |
| 7. Delivery | Driver presents. Only the owning customer confirms awaiting_customer. Verify delivered and matching receipt. | Replay a lost confirmation with the same assignment, revision and body. Check exactly one ledger posting per applicable fee and commission. |
| 8. Reconciliation | In Performance compare role-specific references, holds, pending commission and server balances. Review adjustments with Finance. | Check page boundaries, cross-device holds and reversals. Approval alone is insufficient evidence of transfer. |

## Payment recovery · 31 December 2026

[Backend d9c9be3](https://github.com/Newworldcargo/Cargo-Mangr/blob/d9c9be325ba8f2d30877caf517ba0ba9b543e281/docs/mobile-phase-4.md) supports real collections on staging. The checkout and wallet payloads do not identify which provider mode is active. Treat every mobile money prompt as a potential debit. Use simulated responses for free rehearsals. Never authorize a real prompt during QA.

- Customer displays the amount and mobile number before submission. Returning to an open pending or delayed status screen checks the existing invoice only. Confirm the receipt only after the matching paid invoice is available.
- Agent and Driver refresh their wallets on return. When a pending purchase disappears after a callback, check its original ID before starting another purchase. An unresolved check keeps the purchase blocked. Secure storage holds opaque references, never the payer number.
- Verify that a hold still prevents purchases, an offline check cannot create a charge, and a final response clears the matching stored reference. Device verification remains open after Android system startup timeouts.

From the parent of trusted checkouts named `customer`, `agent` and `driver`, run this isolated component rehearsal with Node 22. It uses simulated native events, storage and transport. No device or payment provider is contacted.

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --no-audit --no-fund react@18.3.1 react-test-renderer@18.3.1 esbuild@0.21.5
node customer/scripts/payment-resume.cjs "$deps"
```

## Release evidence

Automated mobile tests exercise mocked invoice checks, the role restrictions on each handover step, repeat confirmation bodies, statement pagination and review holds. They cannot establish actual provider settlement or device delivery. Record the deployed backend revision, three mobile runtimes, redacted assignment and ledger references, receipt count and any exception owner. Keep credentials and personal data out of Git.

The remaining release gate is a controlled three-device rehearsal with Finance reconciliation, followed by monitoring and rollback checks. Provider transfers, automatic payouts and salaries remain outside the mobile contract.
