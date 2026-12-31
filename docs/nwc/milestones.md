# Delivery milestones and decision register

[Handbook](README.md) · Proposed sequence for joint review. Status describes the pinned snapshot. Owners are responsible teams, pending assignment. These are planning IDs in Markdown.

| Phase / ID | Owner | Current position and next deliverable | Exit evidence |
| --- | --- | --- | --- |
| 1 · AUTH-01 | Identity + all apps | Login, recovery and grants have contracts. Verify independent sessions, mailbox delivery and validation. | Restart, logout and shared reset test matrix. |
| 1 · AUTH-02 | Agent, Driver + Admin | Application contracts available. Prove review, corrections and access changes. | Two Agent kinds and one Driver application tested through approval and revocation. |
| 1 · AUTH-03 | Identity + Release | Google linking and platform configuration require device verification. | Audience, nonce, password proof, privileged isolation and cancellation tests. |
| 2A · DASH-01 | All apps | Connect pilot aggregates and role activity. Retain navigation and Profile settings. | More than 50 records reconcile to server. Offline, empty and denied states distinct. |
| 2B · LD-01 | Customer + Booking | [Manual routing and draft recovery implemented](phase-2b.md). Verify pricing and submission replay on device. | One recoverable booking reference under all [booking cases](local-delivery.md). |
| 2B · OPS-01 | Dispatch + Agent + Driver | Offers, availability, typed references and verified receipts connected. Requires approved grants and eligible shipment. | Paired devices agree after a lost response and stale revision. |
| 2B · POD-01 | Customer + Operations | Owner confirmation connected. Decide third-party proof and exception handling. | Owner succeeds, unrelated actor denied, unresolved cases visible. |
| 2C · LOC-01 | Mobile + Dispatch | [Foreground tracking integrated](phase-2c.md). Verify on devices after OPS-01. | Sharing ends on withdrawal and grant loss. REST recovery tested. |
| 2C · CASE-01 | Support + Operations | Branch contacts and dispatch messaging connected. Incident ownership and escalation deadlines remain open. | One missing parcel case traced through closure with redacted audit. |
| 3 · FIN-01 | Billing + Finance | [Invoice checkout and allocation checks connected](phase-3.md). Verify on devices. Refunds remain open. | Provider statement matches allocations and exceptions. |
| 3 · FIN-02 | Finance + Agent + Driver | [Role wallets and pending commissions connected](phase-3.md). Approve terms and reconcile after POD-01. | Approved policy, duplicate protection and reconciled trial statement. |
| 3 · FIN-03 | Finance + Backend | Backend review and dual approval added. Confirm provider settlement separately. | Dual approval, failure recovery, settlement and reversal evidence. |
| Expansion · EXT-01 to EXT-08 | Product + Cargo | Prioritize [additional services](roadmap.md) separately. | Each service passes its own custody, access and exception criteria. |
| 4 · LD-04 | Dispatch + Mobile | [Paid local delivery integrated](phase-4.md). Verify deployed contracts and rehearse with three accounts. | One allocation and receipt, correct custody and reconciled role ledgers. |
| 4 · REL-01 | QA + Release | Gate each enabled service on production controls. | Signed builds, device evidence, monitoring and rollback rehearsal. |
| 5 · EXC-01 | Mobile + Dispatch | [Local exception services](phase-5.md) available. UI integration and server-side operator case handling remain open. Customer refunds excluded. | Verify cancellation conflicts, custody, case follow-up and lost responses on devices. |
| 7 · COM-01 | Mobile + Support | [Operational inbox integration](phase-7.md) available. See Phase 8 for server acknowledgement support. | Verify role isolation, reconnect, read recovery and incident alerts on devices. |
| 8 · POD-01 and COM-02 | Mobile + Operations | [Owner evidence checks and persistent activity reads](phase-8.md) implemented in mobile services. | Verify deployed migration, device export, cross-device replay and grant isolation. |
| 9 · MSG-02 and CASE-03 | Mobile + Dispatch | [Shared conversation services and explicit support requests](phase-9.md) implemented. | Verify deployment, account isolation, interrupted sends and overdue dispatch handoff on devices. |
| 10 · MSG-01 | Mobile + QA | [Foreground conversation sync](phase-10.md) implemented. Screen binding and device acceptance pending. | Verify background pause, reconnect, grant loss and cross-device read state. |
| 11 · REC-01 | Mobile + Operations | [Interrupted delivery recovery services](phase-11.md) implemented. Screen integration pending. | Interrupt before and after commit, reopen and reconcile without duplicate custody or ledger writes. |
| 12 · REC-02 | Mobile + Operations | [Batch recovery, incident/tender checkpoints and exact owner confirmation lookup](phase-12.md) implemented. Backend rollout and UI binding pending. | Review ten markers; recover after interruption without additional writes, reconcile all three roles and verify the deployed contract. |

## Edition 2 additions

Track TEAM-01, LD-02/03, DSP-01, OPS-02/03, CASE-02, POD-02, FIN-04 and MSG-01 in the [implementation register](implementation-register.md). OPS-04 is optional camera entry and does not block launch. D07 requires Finance to approve float policy and external Driver applicability before enabling restrictions.

## Decisions to record before enabling affected features

| Decision | Accountable team | Safe behavior while open |
| --- | --- | --- |
| D01 · Supported areas, vehicle limits, quote lifetime and dispatch windows | Operations | Respect server eligibility. Avoid guaranteed pickup times. |
| D02 · Sender versus recipient proof, delivery attempts and disputes | Product + Operations | Owner-only pilot with supervised exceptions. |
| D03 · Worker classification, beneficiary, rates and settlement | Finance | Show recorded activity only. |
| D04 · GPS audiences, document retention and incident evidence | Privacy + Operations | Minimize collection. Keep live sharing opt-in and bounded. |
| D05 · Pilot promotion, app identities and signing authority | Release | Keep production rollout separate from development branches. |
| D06 · Credit accounts, refunds and payment providers | Finance | Enable verified methods only. |

## Issue template

Copy into the responsible repository with a link back to this edition.

- ID, outcome, primary actor, owner and dependencies
- Observed behavior and pinned source
- Target interaction, permissions and state transition
- Request, response, error, retry and backwards compatibility
- Data retained, redaction, monitoring and rollback
- Given / when / then tests including denied access and lost responses
- Decision references, implementation PRs, tested build and reviewer sign-off
