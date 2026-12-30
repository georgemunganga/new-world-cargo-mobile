# Phase 4 acceptance · 30 December 2026

**Decision — keep the device and provider release gate open.** The mobile rehearsal passed with simulated responses. No real or sandbox money moved. No approved device session was available.

## Revisions and results

| Component | Revision | Evidence |
| --- | --- | --- |
| Customer | 1717ae7 | 260 unit and integration tests, 6 startup checks |
| Agent | ee2c578 | 151 tests |
| Driver | 6b3e850 | 101 tests |
| [Backend](https://github.com/Newworldcargo/Cargo-Mangr/tree/84a9ce6cfed034d5f72507a152b7a18bdc972448) | 84a9ce6 | Three reviewed heads matched. Eight Python tests passed. Source hashes matched for the nine files in clients.json. |
| Customer QA candidate | This branch | 263 tests plus 6 startup checks and release audit passed. Agent and Driver unchanged. |

**Checkout defect reproduced.** Select a complete saved mobile-money method, then a legacy record with only a masked label. The release kept the first number. The QA candidate clears it and prompts for new details. The isolated selection sequence passed after the fix. No collection was initiated. Test again on a phone before promotion.

## Reproduce the simulated handover

Place trusted Customer, Agent and Driver source checkouts in sibling directories named `customer`, `agent` and `driver`. From their parent, run with Node 24.

```sh
node customer/scripts/phase-4-rehearsal.cjs .
```

The script exercises the mobile adapters with synthetic transport and storage. It checks draft submission, invoice recovery after a lost response, a single collection request, both offer acceptances, parcel collect, release, receive, present and a repeated Customer confirmation with revision 7. Only the fake server supplies allocations, state transitions and replay results. This does not prove database idempotency. The backend's adapter harness also passed using synthetic response shapes for saved methods, pagination and review holds. No Laravel-generated fixtures or PHPUnit run were available here.

## Remaining acceptance checks

- All three mobile dashboard routes returned HTTP 401 JSON to unsigned requests. The health URL returned a gateway 401. Neither establishes the deployed backend revision. Verify the deployed migrations and provider mode with the staging operator.
- No Android devices were attached. Use three distinct approved test identities and record actual app build and update IDs. Confirm Customer includes this candidate before testing the saved method fix.
- Follow the [Phase 4 checklist](phase-4.md) with an authorized sandbox and disposable local shipment. Verify the staff release gate for unpaid and refunded shipments, custody, callback, receipt, ledger postings, review holds and reversal history. Record redacted evidence only.
- Check that a stale method cannot populate the next payer, and that selecting or saving a method never starts payment. Reconcile the provider collection with one invoice allocation and matching role entries before sign-off.
