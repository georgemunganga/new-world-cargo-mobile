# New World Cargo system handbook

Edition 1 · 30 December 2026 · Product, Engineering, Operations, Finance and QA

Start with **LD-01**. A customer sends one parcel across Lusaka, a staffed point takes custody, a driver delivers it and the customer confirms receipt. This is the first end-to-end test target. The current pilot requires staff intervention between the booking and the offer.

| Read | Question answered |
| --- | --- |
| [Milestones and decisions](milestones.md) | What can each team deliver next and how do we accept it? |
| [Architecture](architecture.md) | Which system owns each record and which events cross boundaries? |
| [Identity and onboarding](identity.md) | Who may sign in, apply, recover access or see operational data? |
| [Local delivery](local-delivery.md) | What should the customer see and what can break during booking? |
| [Dispatch and custody](operations.md) | Who holds the parcel, acts next and resolves failures? |
| [API handoff](contracts.md) | Which routes already exist and which contracts need design? |
| [Driver earnings](earnings.md) | Who earns what, when does it become payable and how does Finance reconcile it? |
| [Wider workflows](roadmap.md) | How do imports, branch transfers, returns, payments and support fit? |
| [Acceptance and release](verification.md) | How do we prove the workflow works across apps? |

## Evidence boundary

**Observed** means present in reviewed source. **Pilot** means contract present behind staging/testing gates. **Target** describes requested behavior or a proposed implementation. **Open** means a named decision or verification remains. No runtime deployment, payment policy, rate or test pass is implied by this edition.

- [Newworldcargo/Cargo-Mangr · 2ba5317a](https://github.com/Newworldcargo/Cargo-Mangr/tree/2ba5317ae3a83c687ba334951531e699df928571) on `feature/mobile-onboarding`
- [georgemunganga/new-world-cargo-mobile · 67fe218d](https://github.com/georgemunganga/new-world-cargo-mobile/tree/67fe218d2012c3ba1d4bd8a2ec54200413752b7b) on `feature/mobile-staging-api`
- [Greenwebb/ncw-agents · 4f671f76](https://github.com/Greenwebb/ncw-agents/tree/4f671f76fb4a804553cb0a8b81e3481e08fed392) on `feature/mobile-staging-api`
- [Greenwebb/nwc-driver · 4f60d826](https://github.com/Greenwebb/nwc-driver/tree/4f60d826c1c19b4766b8b6d15312aaecead9bc0b) on `feature/mobile-staging-api`

## Maintaining the handbook

Keep this directory together at `docs/nwc/`. The first edition is a portable snapshot for all teams. Proposed long-term owner is the backend repository once accepted there. Until then, use Customer as the editing copy and mirror reviewed changes to Agent and Driver with the same edition. Never put live credentials, customer data or identity documents in examples.

For each change, reference a milestone ID in the pull request, identify affected clients, update the contract and failure paths, link the implementation commit and attach redacted test evidence. Record decisions with date, approver and effective version. Preserve past rates and receipts. A change to a route needs a migration path for already-installed clients. Resolve discrepancies against the pinned route, controller and tests before release.
