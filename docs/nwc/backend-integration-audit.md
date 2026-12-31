# Phase 12 · Cross-app backend integration audit

31 December 2026 · Android QA / staging only · [Handbook](README.md) · [Phase 12](phase-12.md)

**Release decision: HOLD.** Latest mobile service tests pass. Newer backend source contains the required Phase 12 contracts and payment controls, but full authenticated acceptance and physical-device verification remain open. No mobile or backend code, configuration, database or UI was changed by this audit.

## Follow-up on staging source

The later GitHub head [fa24ec7](https://github.com/Newworldcargo/Cargo-Mangr/tree/fa24ec77a201a1b040c0fb7452d3e7841102a6bf) on `feature/mobile-onboarding` includes [the exact confirmation change](https://github.com/Newworldcargo/Cargo-Mangr/commit/e28c8206aee219d104a5225c04ebb6bd1fe2eae6). The earlier branch findings below refer to the recorded baseline. Check the running Laravel revision and authentication separately before release. The Android device QA profile now uses `com.nwcargo.app.preview.qa`. Verify the actual runtime and signing certificate before installation.


## Current result — subsequent branch reconciliation and regression rerun

This section supersedes the initial source-baseline conclusions below. The release is still on **HOLD for authenticated integration and device acceptance**, not because the currently intended backend source lacks the Phase 12 endpoints.

- The backend's actual mobile development branch is [`feature/mobile-onboarding` at fa24ec7](https://github.com/Newworldcargo/Cargo-Mangr/tree/fa24ec77a201a1b040c0fb7452d3e7841102a6bf), confirmed by a fresh GitHub ref lookup. It is eight commits ahead of the earlier candidate `66680ab`. The separately named `feature/mobile-staging-api` backend branch still points at the old `c811cfb`; **do not deploy that legacy ref**.
- [Backend release-readiness record](https://github.com/Newworldcargo/Cargo-Mangr/blob/fa24ec77a201a1b040c0fb7452d3e7841102a6bf/docs/mobile-release-readiness.md) reports the staging checkout at [89192c7](https://github.com/Newworldcargo/Cargo-Mangr/tree/89192c7aa3b9cc871489f457a2ca113fb7667ff4), 148 matched scoped files, 80 auth check PASS lines, 215 registered migrations and zero pending, plus 18 additional negative access checks. It explicitly reports no authenticated sessions or delivery/payment exercise. These are the backend team's recorded results, not a fresh independent server-shell or authenticated verification by this audit.
- Verified directly in GitHub source at both `89192c7` and `fa24ec7`: the exact Customer confirmation GET is registered, Workboard projects incident review status, and Customer wallet deposits return `WALLET_READ_ONLY`. The original source omissions described below are addressed in these newer revisions. The older-branch missing financial protection finding remains relevant only if that old ref is ever deployed.
- The current Workboard projection returns incidentReview id, claimed, overdue and reviewBy; the latest Agent/Driver adapters validate those fields, retain only the non-identifying status fields, and fail closed on missing/malformed values. The current Customer recovery API also allows the screen to bind its current account; the operator recovery service validates the supplied account against token identity and cancels on sign-out. No new backend route is required for these additions. Same-account grant reissue and local secure storage still need real-device testing.

### Latest app source and repeatable regression evidence

The other developer pushed during the audit. Re-read the changed recovery/access/dispatch services and applicable tests, then reran the selected offline suites against these immutable revisions, preserving the other developer's UI and release changes.

| App | Updated tested source | Offline tests passed |
| --- | --- | ---: |
| Customer | [c43ddd2](https://github.com/georgemunganga/new-world-cargo-mobile/tree/c43ddd29b30207b78899cebf8e277ecf80dcdd82) | 173/173 (35 files; focused TypeScript passed) |
| Agent | [98dcf0f](https://github.com/Greenwebb/ncw-agents/tree/98dcf0f54b628bae27a4c2e99a1e0519b6ca5b99) | 204/204 |
| Driver | [c350784](https://github.com/Greenwebb/nwc-driver/tree/c35078447d62018ec9bd2c7ba29852f1bbae42cd) | 168/168 |
| Total | Latest source above | **545/545** |

The candidate's earlier 533 tests below remain historical. The newer backend's compatibility registry pins the three initial app heads and the backend team recorded Laravel fixture replay for that baseline. Its current checker reports REVIEW for all three newer app heads, as expected after non-doc changes; the Python checker unit test passes. Backend owner must replay the latest adapters and record the updated source hashes/revisions before sign-off. Do not update the registry to a tested status without that replay.

**Remaining release gates:** confirm the current running Laravel revision and migration state (a prior staging record is not a current runtime attestation); authorize isolated synthetic Customer/Agent/Driver sessions; confirm account/role/grant denial and execute the full LD-01 booking, approved test payment, custody, incident, conversation and exact-confirmation sequence. The backend record warns that staging collections are live: no payment should be initiated without separate approval and a dedicated test collection setup. Verify the compatible QA binaries and actual loaded updates. The Customer device QA native package was changed by the other developer to the saved QA identifier; verify its fingerprint/signing and publication separately. No UI changes were made by this audit. The earlier OTA notes are historical, not certification of the latest app commits.


---

# Initial audit baseline (historical)

## Immutable source baseline

| Component | Revision reviewed |
| --- | --- |
| Customer | [d2e6e97](https://github.com/georgemunganga/new-world-cargo-mobile/tree/d2e6e9788c368142129f4a0d1e14f0e4ff3e2b00) |
| Agent | [aa71a95](https://github.com/Greenwebb/ncw-agents/tree/aa71a956acf8654429145476fbebc415ddbbfd1f) |
| Driver | [5b9ad5e](https://github.com/Greenwebb/nwc-driver/tree/5b9ad5ef2e000843c0a22d6ddbbfd2826f7f3f90) |
| Laravel named staging branch | [c811cfb](https://github.com/Newworldcargo/Cargo-Mangr/tree/c811cfb4383d9bc40c240078409cbb228e395e06) |
| Laravel newer candidate, **not the current named branch** | [66680ab](https://github.com/Newworldcargo/Cargo-Mangr/tree/66680ab16cea2a6f0522d1de00908882878c0af8) |

All branch refs were fetched from GitHub on this date. [Backend comparison](https://github.com/Newworldcargo/Cargo-Mangr/compare/c811cfb4383d9bc40c240078409cbb228e395e06...66680ab16cea2a6f0522d1de00908882878c0af8) reports 49 commits ahead, zero behind. The older backend tree lacks `routes/mobile-operations.php`, `MobileOperationsController`, the mobile Workboard, delivery incidents, conversation services and associated migrations. Its staging operator authentication and portal routes exist. The candidate includes those services but the candidate's route file does **not** yet contain the exact Customer confirmation GET. A separately reviewed local backend snapshot contains that route, owner-scoped controller and receipt projection; its commit/deployment provenance is unverified. Do not fast-forward or deploy a 49-commit range without backend owner review and migration/rollback checks.

The three mobile diffs from the previously reviewed Phase 11 heads are limited to Phase 12 recovery services, journal, operator dispatch/exception adapters, tests and docs. GitHub blob hashes matched the tested app files; the isolated Customer harness uses a local TypeScript config and native substitutes rather than a complete Expo build.

## Integration matrix (source and offline test evidence)

All app requests use the staged host `https://staging.newworldcargo.com/api/v1` in the corresponding QA profile. Customer uses its native bearer/portal session and CSRF on portal writes where required. Agent/Driver use their role-scoped native bearer and reject redirects; mobile headers alone do not authorize access.

| Workflow | Client implementation / test coverage | Backend source finding and release gate |
| --- | --- | --- |
| Authentication, account setup and session isolation | Customer login, session, recovery and account repositories; role-specific Operator /auth, access controller, onboarding and host isolation | Old branch has portal and basic operator auth; newer candidate adds app-grant, onboarding and Google identity controls. Prove role grants, token revocation, account/branch switches and native header/CSRF enforcement. |
| Customer booking, quote, shipments, billing, saved payment methods | Contract and repository tests, invoice ID validation, payment-status recovery and payer fields | Portal route names exist at both revisions; same routes do not guarantee same semantics. Candidate contains price-bound/mobile collection guards, structured saved mobile payer encryption/masking and read-only wallet enforcement missing on old branch. Confirm approved payment adapter and isolated sandbox only. |
| Operator dashboard, availability, float, work/manifest, current stop | Role-specific API adapters, pagination, terms, purchase status and review-hold tests | Candidate registers GET dashboard, assignments, wallet, current-stop and activity, PUT availability, and scoped writes; old branch lacks these mobile operations. Verify role/branch grant, server state and settlement/ledger reconciliation. |
| Local delivery custody and incidents | Agent and Driver action validation, fresh manifest/revision, stop-sharing, journal, read-only lost-response recovery | Candidate controller accepts revision, action, float/reference for custody; incidents accept report/issue or tender/reference and return Workboard receipts; dispatch transaction validates current grant/custodian and revision. Old branch lacks these routes. Verify a single committed event and no duplicate custody/financial mutation. |
| Activity, notifications, conversations and realtime | Scoped feeds, receipt acknowledgement, refresh/reconnect, rate limits and failure handling | Candidate provides bounded ascending activity (50, nextAfter, hasMore), role-scoped conversation endpoints, persistent read receipts and realtime token behind staging/test gates. Candidate portal notifications add NWC-owned record filtering not in old branch. Verify cross-account denial and background/resume behavior; a 401 is not a functional test. |
| Customer physical confirmation and proof | confirmReceipt, evidence and recovery; exact-event validation; 404 falls back to owner shipment evidence without writing again | Candidate has POST customer confirmation, dashboard and enhanced proof tied to current delivery. Candidate lacks exact GET confirmation. The unpinned local snapshot adds the exact owner/assignment/next-revision GET. A 404 is correctly not treated as command failure; fallback cannot prove exact assignment. Verify and commit/deploy that route before full Phase 12 acceptance. |
| Phase 12 multi-marker recovery | Ten bounded markers, cursor reuse, duplicate receipt rejection, read-only checks, explicit per-record acknowledgement | Workboard event IDs, assignment ID, revision, actor, action, state, receipt and occurredAt match operator reconciliation; candidate reports incident action as report_<issue> or tender. Exact Customer projection must also include shipmentId. Validate both against actual Laravel-generated fixtures and deployed migrations. |

### High-priority gaps

| Priority | Gap | Required action / owner |
| --- | --- | --- |
| P0 | Backend branch/deployment provenance | Backend owner identifies deployed SHA, route cache and migration status, reconciles the reviewed candidate and exact-confirmation change through normal review, and provides an authenticated release evidence record. Never roll staging back to the old ref simply to make GitHub match. |
| P0 | Financial safeguards missing in the old branch | The old Customer wallet controller credits available balance without external payment confirmation. The newer candidate explicitly returns WALLET_READ_ONLY (403). Older checkout and saved payer handlers also differ. Verify the newer safeguards and payment reconciliation on the deployed revision using isolated synthetic records; do not probe credit creation or use real funds. |
| P1 | Exact Customer confirmation endpoint absent in pinned candidate | Backend owner pins the owner-scoped implementation and test suite, checks same shipment/current assignment and exact next revision plus 404/authorization paths. Preserve safe fallback for older backend versions. |
| P1 | Backend mobile review registry is stale | The candidate's `scripts/check-mobile-contracts.py` returns REVIEW for all three apps. After backend review, update pinned revisions and hashes in `tests/mobile/clients.json` and `docs/mobile-client-review.md`; do not declare a new compatible baseline without executing its Laravel fixtures. |
| P1 | Same-account grant reissue | Operator /auth/me projects role and user ID, not a grant ID in the app identity helper. Journals are host/role/account scoped and backend activity is grant scoped. Verify cancellation, regrant and handoff on a device; unresolved older-grant reminders must be escalated to dispatch rather than acknowledged as a new grant's confirmed receipt. This is an acceptance risk, not an observed leak. |
| P1 | App installation and UI handoff | [OTA record](phase-12.md#android-qa-ota-rollout--31-december-2026) records Agent/Driver publication but incompatible saved runtimes; Customer workflow blocked by billing. Use compatible binaries after billing recovery and have the UI developer bind approved services without duplicate writes, automatic acknowledgement or stale private records. |

## Regression evidence

| App | Offline tests | Result |
| --- | ---: | --- |
| Customer | 35 selected files, 172 tests | All passed; focused strict TypeScript check also passed |
| Agent | 33 selected Node test files, 202 tests | All passed |
| Driver | 23 selected Node test files, 159 tests | All passed |
| Total | 533 tests | No assertion regression in the executed suites |

The suites were run from isolated source copies with transport mocking and native storage stubs. A deny-live-fetch default prevented unintended network access during regression runs; individual test mocks supplied expected responses. Initial collection errors due to incomplete checkout were resolved by fetching pinned dependencies. Customer server-router logout test and unrelated UI/native release suites were excluded; a complete Expo release audit was not run. The backend's Python contract-checker unit test passed (one test); the actual checker reported REVIEW for all three against the candidate's recorded client heads. PHP/Composer, full Laravel checkout/database and the generated Laravel fixture replay were unavailable here. The test results are mobile contract simulations, not a successful authenticated Laravel API run.

## Live staging observation

Unauthenticated read-only probes returned HTTP 401 JSON from the Customer dashboard, conversations and exact confirmation path. A separate non-contract /auth/me path returned 401 HTML; Customer actually uses /session, and generic gateway rejection can mask missing routes. Therefore neither routing to a particular Laravel controller nor exact lookup availability has been proven by these responses. Further live probes were restricted by the execution environment. No authenticated Customer, Agent or Driver request or payment/dispatch mutation was verified. Do not infer service health, backend commit, data scope, or end-to-end success from anonymous HTTP 401.

## Required authenticated acceptance (backend and QA owners)

1. Record deployed staging Git SHA, route list and migration status; compare against an approved immutable revision including exact confirmation, payment guards, grants, receipts, conversations and background workers. Run backend PHPUnit mobile/portal regression, Laravel-generated fixture replay against all three current adapters and the mobile review checker (see [backend mobile-client-review](https://github.com/Newworldcargo/Cargo-Mangr/blob/66680ab16cea2a6f0522d1de00908882878c0af8/docs/mobile-client-review.md)).
2. Use three approved synthetic role accounts with one isolated branch/shipment and test-only payment setup. Login, inspect Customer profile/booking/quote/read-only wallet/bills, Agent and Driver role/me/dashboard/manifest/activity/current-stop/wallet. Confirm bearer grant, account and branch isolation, expired credentials, 401/403/404/409/422/429 and 5xx handling. Never use real customer data or live money.
3. Run LD-01: create one synthetic local booking, reconcile one test collection, staff dispatch, operator acceptance and parcel collection, agent-to-driver custody handover, presentation, Customer physical receipt. Match assignment and shipment IDs, revision, event/receipt and ledger; verify wrong-role, duplicate and stale-revision rejection. Test alternate pricing/manual review and incident/authorized tender.
4. Interrupt each write before and after response, restart one app, check all reminders, regrant/revoke, switch accounts, reconnect conversations and verify exact Customer confirmation read. Check storage persistence, no repeated writes, no stale or cross-account records; per-record acknowledgement only. Verify 404 fallback never claims exact proof.
5. Execute the test on compatible QA binaries on physical devices. Review backend logs for duplicates, unauthorized access and failed jobs without storing tokens, phone numbers, addresses or sensitive response payloads. Record results and evidence per application; release only when every gate is green.

No automatic deployment or application/source change was required to produce this audit. Documentation-only commits skip duplicate OTA CI; previous published source releases remain unchanged.
