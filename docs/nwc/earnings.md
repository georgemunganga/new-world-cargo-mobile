# FIN-02 · Driver compensation and NWC contribution

[Handbook](README.md) · **Proposal for Operations and Finance review**. No NWC rate, employment term, payout promise or accounting policy is approved by this document. The existing pilot exposes activity counts. Do not calculate a cash balance from those counts.

## Scope for local delivery

Follow [the latest proposed release gates](operator-float.md) for both Agent and Driver. Hold both earnings until completed service, full verified customer payment and dispute clearance. Purchased float stays separate. Initial calculations are shadow records only. The detailed payout and dispute routes below are future design ideas.

## Who gets paid?

| Relationship to verify | Recommended treatment | Driver screen |
| --- | --- | --- |
| Salaried employee | Payroll owns salary. Export separately approved incentives with a unique payroll reference. | Delivery history and authorized incentive detail. No duplicate cash-out. |
| Independent driver | One earning for each qualifying job or leg under the effective agreement. Settle to the verified beneficiary. | Estimated, pending, available, held and paid amounts with reasons. |
| Fleet driver | Identify the contracted payee before acceptance. A fleet may receive the entire fee. | Show work evidence. Expose money only to authorized parties. |
| Agent or branch | Define a separate handling agreement for collection, storage or release if applicable. | Keep handling compensation outside driver earnings. |

**Fixed-fee option.** One fixed fee per completed local assignment for an eligible independent driver. Agree the beneficiary, amount and exceptions before showing any offer value. Run a shadow calculation and compare with manually approved statements before enabling payment. A distance tariff or revenue share can follow if contracts require it.

## Calculation rules to approve

Freeze policy ID, version, currency, service area, vehicle, earning unit, payee and rate inputs at acceptance. Store monetary amounts as integer ngwee for ZMW. Record approved distance in metres and time in seconds. Define rounding per line, minimums, caps, effective dates and Lusaka cutoff before release. Reject overlapping policies. If no policy matches, route to review and never imply zero pay.

- **Fixed fee** uses a single agreed amount per eligible unit. Multiple package rows on a whole-shipment assignment count once.
- **Distance tariff** adds base, authorized route distance, approved extra stops, eligible wait and bonuses. Use a reproducible route snapshot. A detour, phone movement or GPS gap cannot silently change pay.
- **Revenue share** uses an agreed share of a defined eligible freight base. Specify treatment of discounts, taxes, refunds and surcharges. Apply one pricing model unless an agreement explicitly combines them.
- **Net payable** equals earned lines plus approved signed adjustments less authorized deductions. A hold reserves funds without reducing lifetime earned. A successful payout reduces outstanding liability. Failed transfers leave that liability outstanding.
- **Driver take-home after operating costs** depends on actual fuel, maintenance, lease and other expenses. The app cannot infer driver profit from payout alone.

## Worked example for testing only

An illustrative distance tariff deliberately exercises several components. These amounts are synthetic. The calculation excludes tax and assumes no other variable costs.

| Line | Ngwee | ZMW |
| --- | ---: | ---: |
| Base | 3000 | 30.00 |
| 6 km × K2.50 | 1500 | 15.00 |
| One approved extra stop | 500 | 5.00 |
| Bonus | 300 | 3.00 |
| Gross driver earning | 5300 | 53.00 |
| Approved correction of duplicate bonus | -300 | -3.00 |
| Driver obligation after correction | 5000 | 50.00 |

If the eligible customer fee is K85, driver cost K50, agent handling K8 and payment processing K2, the job contributes **K25** before fixed overhead. That is 29.41% of the example fee. Finance must determine revenue recognition and principal or agent treatment. The K25 is a management estimate. It is neither a driver deduction nor a promise of net profit.

If K10 of the K50 is disputed, K40 can be available and K10 held. After K40 settles, K10 remains outstanding. Release and settle that K10 to reach zero. A repeated callback changes nothing. For local deliveries all customer payments go through the app. Operators cannot collect cash. Never credit the customer's entire payment to the driver.

## Lifecycle and controls

1. **Estimate.** Show an estimate only to an authorized payee. Save the accepted policy snapshot. An offer, scan, release or driver presentation alone earns no completed-delivery fee.
2. **Accrue.** In the pilot, the committed owner confirmation receipt qualifies the delivery for evaluation. Verify assignment, actual worker, leg, beneficiary and completion evidence. Create a pending entry exactly once. A missing confirmation goes to an aging queue for independent review.
3. **Review.** Check exceptions, disputes and fraud holds. Release approved funds to available. Show the driver the affected job, amount, reason and appeal path. Require separate request and approval actors for manual corrections.
4. **Reserve.** Lock eligible entries in one payout batch per verified beneficiary and currency. A transaction must prevent two batches reserving the same money. Assign a stable provider reference before sending.
5. **Settle.** Track reserved → submitted → paid or failed. Unknown provider results stay in reconciliation. Verify provider evidence before retry. Release a failed reservation only after definitive failure. Notify the payee after settlement.
6. **Correct.** Keep immutable original lines. Post linked reversals or adjustments with reason, authority and timestamp. Escalate a post-payment reversal for policy review. Never silently debit a future job.

## Proposed data and API contract

| Record | Minimum stored fields and constraint |
| --- | --- |
| Policy snapshot | policyId, version, effectiveAt, agreementId, rateInputs, currency, payeeId, acceptanceTime. Immutable after acceptance. |
| Earning | earningId, assignmentId, shipmentId, legId, sourceReceipt, driverId, beneficiaryId, component, amountMinor, currency, state, occurredAt. Deduplicate source event and enforce one base entitlement per economic leg. |
| Adjustment or hold | entryId, originalId, reasonCode, signedAmountMinor, evidenceRef, createdBy, approvedBy, releasedAt. Disallow self-approval. |
| Payout and allocation | batchId, beneficiaryId, providerRef, providerEventId, status, entryId, allocatedMinor, settledAt. Reject duplicate events and excessive allocations. |
| Dispute | caseId, earningId, claimantId, disputedMinor, reason, state, resolution and audit times. Restrict access to parties and assigned reviewers. |

Suggested routes under `/api/v1/mobile/{role}` for authorized Agent and Driver payees, pending backend review. Derive the payee from the authenticated grant. Never accept a client-supplied rate, total or beneficiary as authority.

| Method and path | Expected result |
| --- | --- |
| GET `/earnings/summary?from=...&to=...` | period, timezone, currency, grossMinor, adjustmentsMinor, pendingMinor, heldMinor, availableMinor, reservedMinor, paidMinor, asOf. Separate period flows from balances as of cutoff. |
| GET `/earnings/entries?cursor=...` | Stable timestamp and ID order, job reference, line breakdown, policy version, status history and any payout reference. |
| GET `/payouts` and GET `/payouts/{id}` | Masked destination, allocations, amount, status, settlement time and failure guidance. |
| POST `/earnings/{id}/disputes` | Reason, evidence references and idempotency key. Return case ID. Conflicting key reuse returns 409. |

Finance-only actions require scoped permissions, maker and checker, immutable audit and reconciliation reports. Daily control by currency and beneficiary is opening outstanding + new obligations + signed adjustments − settled allocations = closing outstanding. Reconcile the closing amount to pending + held + available + reserved, using mutually exclusive buckets. Compare provider statements to settled allocations and route unmatched references to Finance.

## Decisions and acceptance

Finance and Operations must sign off employment classes, fee basis, rates, cancellations after travel, waiting thresholds, failed delivery, returns, shared trips, reassignment, dispute deadlines, payment method, tax handling, settlement cadence and access to statements. No release until approved. Test duplicate proof, simultaneous payout runs, changed tariff after acceptance, partial hold, unknown provider timeout, delayed success, reversed payment, fleet payee privacy and mismatched currency.
