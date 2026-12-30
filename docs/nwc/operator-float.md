# FIN-04 · Purchased float and work eligibility

[Handbook](README.md) · [Backend proposal](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/local-delivery-earnings.md) · [Compensation controls](earnings.md)

**Design for review.** Backend commit 6eaf7fb7 documents proposed rules. It introduces no spendable credit, payment endpoint or active float restriction. Do not turn on a new gate based on this chapter.

## Three independent balances

| Account | Source and use | Protection |
| --- | --- | --- |
| Customer payment | Verified payment against the customer's invoice in the mobile app. First proposed scope is standalone Lusaka local service in ZMW. | No physical cash collection by operators. No use of unverified wallet credits. |
| Purchased operator float | Verified purchase by the operator to qualify for new work under approved terms. | No automatic use of commission or customer balances. No implied per-trip deduction. |
| Earned compensation | Approved entitlement for a completed service leg, tied to a stable payee and role. | Separate from float, employment salary and gross shipment transaction values. |

Reconcile the existing shipment payment summary and mirrored receipts once. The backend design flags an existing USD customer credit path that lacks provider verification in its top-up method. Review and restrict that path before enabling any reliance on those funds. Do not combine currencies. Fuel, operating expenses, international legs, payroll execution and automatic withdrawals are outside this first design.

## Membership and screens

- Internal Agents and Drivers are exempt under the proposal. Salary-only workers see work metrics. Approved incentives can coexist with salary.
- External Agent partners would require float. External Driver participation still needs an explicit decision. A partner organization requires a verified payee identifier.
- Determine each role independently. Resolve membership, branch, terms and availability on the server. A web role or customer login cannot confer an exemption.
- Display approval separately from current work status. On FLOAT_REQUIRED show **Buy float**, current available amount and approved minimum. Keep profile, support, balances, history and accepted work accessible. Missing terms require review. Never label an unconfigured person as owing funds.
- Proposed fields are `floatRequired`, `availableFloatMinor`, `minimumFloatMinor`, `currency`, `canGoOnline`, `canAcceptNewWork` and `reasonCode`. Refresh on login, foreground, status changes and purchase settlement. Never use a cached client balance to authorize acceptance.

## Purchase and work sequence

1. Verify the payee and membership. Present the selected amount, currency, applicable terms and provider. Create an operator-specific payment intent with a stable reference. Separate shipment payment intents from purchases.
2. A pending purchase shows pending with a recovery reference. On callback verify provider authenticity, owner, currency, amount and event uniqueness. Post one balanced journal credit after verified settlement. Reject mismatches and route uncertain outcomes to reconciliation.
3. Recalculate eligibility. Invite the operator to choose **Go online** after sufficient funds arrive. Always permit going offline.
4. Check when going online, selecting both operators, exposing a new Driver offer and accepting. Recheck under transaction lock at acceptance. Existing obligations remain actionable after a shortfall, including release and receipt. Reversal of a purchase triggers a fresh check for future work only.
5. Choose one approved policy before posting debits. A maintained minimum consumes nothing. A usage fee requires one reservation per job, explicit release rules for cancellations or expired downstream offers and one agreed posting event. A subscription requires renewal and expiry rules. None of these prices is set.

## Shadow settlement

Save approved terms at acceptance. Determine the eligible charge base from local base fee, distance, weight and vehicle less qualifying discounts. Exclude tax, insurance, goods value and unrelated services. Hold ambiguous allocations. Enforce a combined allocation ceiling. Use integer minor units and a documented rounding rule.

Agent service evidence occurs when the Driver acknowledges receipt. Driver service evidence occurs when the owning Customer confirms delivery. The proposed release gate for both requires completed service, full verified payment and expiry of the agreed dispute window with no unresolved hold. Handle payment before or after proof. A partial payment, failed delivery or unresolved return must remain in review.

**Synthetic percentage example from the backend proposal.** K125 billed includes K25 excluded. On K100 eligible, 30% for Driver and 10% for Agent yield K30 and K10 respectively. K60 remains from eligible charges before expenses. Count the customer fee once. Float purchases do not increase this job's earnings. The separate fixed and distance examples in the earnings chapter are alternative test scenarios only.

## Release checks

| Case | Expected result |
| --- | --- |
| Internal Agent and external Driver share one identity | Evaluate each grant and its approved policy independently. |
| Two offers race for one remaining usage reservation | At most one reservation succeeds when the usage model applies. No debit under a threshold-only policy. |
| Duplicate settlement or wrong amount | Exactly one valid credit. Mismatch receives no credit and opens a reconciliation case. |
| Funds reversed in transit | Block new work if necessary. Preserve the accepted delivery and recompute after resolution. |
| Full payment arrives after Customer proof | Each approved service leg becomes eligible once after remaining holds clear. |
| Refund after payout | Record linked compensating entries and route recovery to Finance. Never deduct from unrelated float. |

Use separate approvals for terms, adjustments and payouts. Start with shadow calculations and branch-scoped read-only reports. Reconcile by currency and payee before posting. Keep a switch to pause new postings while retaining all history.
