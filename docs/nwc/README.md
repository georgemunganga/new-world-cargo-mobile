# New World Cargo system handbook

Edition 14 · 31 December 2026 · Product, Engineering, Operations, Finance and QA

See [P0.2 invoice collection recovery](payment-recovery.md) for durable payment operations, exact-request reconciliation and release gates.

See [P0.1 upload destination security](upload-security.md) for the Customer credential-isolation fix and the upload configuration/device release gate.

See the [31 December backend integration audit](backend-integration-audit.md) for the latest verified source, regression evidence, backend gaps and release decision.

See [Phase 12 batch recovery and interrupted incidents](phase-12.md) for the current read-only recovery interface and release gates.

See [Phase 11 interrupted delivery recovery](phase-11.md) for device restart checks, secure storage and the screen handoff.

See [Phase 10 foreground conversation sync](phase-10.md) for refresh, reconnect, read-state recovery and screen integration.

See [Phase 9 delivery conversations](phase-9.md) for shared assignment history, message retries and dispatch review.

See [Phase 8 delivery evidence and persistent reads](phase-8.md) for confirmation checks, exports and operator acknowledgements.

See [Phase 7 operational notifications](phase-7.md) for read state, reconnect behavior and communication gaps.

See the [Customer Android OTA release record](customer-android-ota.md) for the installed APK runtime, delivery check and GitHub Actions status.

See [Phase 5 local delivery exceptions](phase-5.md) for cancellation, return, incident and custody recovery contracts.

See [Phase 4 paid local delivery](phase-4.md) for staff dispatch, role handover and the three-device rehearsal.

See [Phase 3 payments and operator earnings](phase-3.md) for the latest backend review, mobile implementation and open settlement controls.

See [Phase 2C tracking and operational updates](phase-2c.md) for the new foreground tracking flow and device rehearsal.

See [Phase 2B implementation and acceptance](phase-2b.md) for the current mobile behavior and remaining backend work.

Start with **LD-01**. A customer sends one parcel across Lusaka, a staffed point takes custody, a driver delivers it and the customer confirms receipt. This is the first end-to-end test target. The current pilot requires staff intervention between the booking and the offer.

| Read | Question answered |
| --- | --- |
| [Implementation register](implementation-register.md) | Which team owns each gap and how is it tested? |
| [Manual handover](manual-handover.md) | How can staff complete delivery without camera scanning? |
| [Branch procedures](branch-operations.md) | How do supervisors manage approval, dispatch, exceptions and stock? |
| [Purchased float](operator-float.md) | Which funds qualify an operator for work under the proposed rules? |
| [Milestones and decisions](milestones.md) | What can each team deliver next and how do we accept it? |
| [Architecture](architecture.md) | Which system owns each record and which events cross boundaries? |
| [Identity and onboarding](identity.md) | Who may sign in, apply, recover access or see operational data? |
| [Local delivery](local-delivery.md) | What should the customer see and what can break during booking? |
| [Dispatch and custody](operations.md) | Who holds the parcel, acts next and resolves failures? |
| [API handoff](contracts.md) | Which routes already exist and which contracts need design? |
| [Driver earnings](earnings.md) | Who earns what, when does it become payable and how does Finance reconcile it? |
| [Wider workflows](roadmap.md) | How do imports, branch transfers, returns, payments and support fit? |
| [Acceptance and release](verification.md) | How do we prove the workflow works across apps? |

## Edition 2 changes

Start with manual parcel code entry. Camera scanning is deferred. The earlier backend review added Shipment Team controls and a separate proposal for operator float. Read the implementation register alongside the existing milestones. The mobile source baseline below identifies the app behavior reviewed before documentation-only commits.

## Evidence boundary

**Observed** means present in reviewed source. **Pilot** means contract present behind staging/testing gates. **Target** describes requested behavior or a proposed implementation. **Open** means a named decision or verification remains. No runtime deployment, payment policy, rate or test pass is implied by this edition.

- [Newworldcargo/Cargo-Mangr · 6eaf7fb7](https://github.com/Newworldcargo/Cargo-Mangr/tree/6eaf7fb735a6dff9f330255fc37feb9977b61c25) on `feature/mobile-onboarding`
- [georgemunganga/new-world-cargo-mobile · 67fe218d](https://github.com/georgemunganga/new-world-cargo-mobile/tree/67fe218d2012c3ba1d4bd8a2ec54200413752b7b) on `feature/mobile-staging-api`
- [Greenwebb/ncw-agents · 4f671f76](https://github.com/Greenwebb/ncw-agents/tree/4f671f76fb4a804553cb0a8b81e3481e08fed392) on `feature/mobile-staging-api`
- [Greenwebb/nwc-driver · 4f60d826](https://github.com/Greenwebb/nwc-driver/tree/4f60d826c1c19b4766b8b6d15312aaecead9bc0b) on `feature/mobile-staging-api`

## Maintaining the handbook

Keep this directory together at `docs/nwc/`. This edition is a portable snapshot for all teams. Proposed long-term owner is the backend repository once accepted there. Until then, use Customer as the editing copy and mirror reviewed changes to Agent and Driver with the same edition. Never put live credentials, customer data or identity documents in examples.

For each change, reference a milestone ID in the pull request, identify affected clients, update the contract and failure paths, link the implementation commit and attach redacted test evidence. Record decisions with date, approver and effective version. Preserve past rates and receipts. A change to a route needs a migration path for already-installed clients. Resolve discrepancies against the pinned route, controller and tests before release.
