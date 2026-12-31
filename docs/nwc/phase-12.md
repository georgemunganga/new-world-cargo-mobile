# Phase 12 · Review all interrupted deliveries and recover incidents

[Milestones](milestones.md) · [Phase 11 recovery](phase-11.md) · [Incident workflow](phase-5.md) · [Backend operations contract (reviewed commit)](https://github.com/Newworldcargo/Cargo-Mangr/blob/66680ab16cea2a6f0522d1de00908882878c0af8/docs/mobile-operations.md)

## Scope and backend compatibility

Phase 12 extends the existing secure interruption journal, rather than introducing a queue or a new service. Customer, Agent and Driver share the same recovery pattern. The apps never automatically replay a command. Dispatch, payments, custody, grant eligibility and assignment revisions remain authoritative on Laravel. No screen, route, style, native dependency, payment integration or matching engine changes are included.

On 31 December 2026 the three app branch heads were Customer `04adebc`, Agent `2b26cf6` and Driver `2a0ef05` on `feature/mobile-staging-api`. The backend GitHub branch ref returned `c811cfb`, which predates the reviewed mobile operations commit `66680ab` by 49 commits. The latter contains the activity, incident and confirmation-write contracts. A newer backend working copy also implements the exact owner-confirmation GET below; its presence on the staging branch and deployment are not verified. Reconcile the backend branch and deploy its approved migrations and routes before the device rehearsal. Do not infer a deployment from source or a successful mobile test.

## Screen developer handoff (no UI changes in this phase)

Continue to instantiate the authorized recovery service once per active account/grant, with a cancellation function that becomes true on logout, role/grant change or unmount. Clear displayed private records if authorization fails. Use the same instance for submit, check and acknowledgement.

- All apps: `await service.checkAll()` returns an array of `{ record, result }` in local journal order. It performs read-only server calls for up to 10 markers, and returns an empty array without network calls if there are none. `service.check(id)` remains supported. Do not use both for the same refresh. Do not start a competing review or submit while one is running.
- Display each result separately. An incomplete/failed whole review does not clear entries or advance a subset of cursors. A later check invalidates that service instance's prior acknowledgement for the selected entries, even if the later refresh fails. On an access error discard displayed results and recreate only after access resumes.
- Only after the operator or owner has reviewed an individual result and explicitly acknowledged it call `await service.finish(record, true)` with the latest returned record. No clear-all or automatic acknowledgement. A `more` result is not clearable; continue checking. A missing or changed result is not proof of failure or success; involve dispatch/support when unresolved. Refresh the current manifest/dashboard and require a fresh explicit decision before starting any new action.
- Agent and Driver: use `await api.deliveryRecovery(token, cancelled)`. For existing custody/offer decisions call `service.submit({ item, action, reference, confirmed: true })` as in Phase 11. For an incident call `service.submitIncident({ item, action: "report", issue, confirmed: true, stopSharing })`. For an authorized return tender call `service.submitIncident({ item, action: "tender", reference, confirmed: true, stopSharing })`. Provide the live manifest item and printed parcel reference when required. `stopSharing` must revoke local location-sharing consent. Do not call the older direct dispatch write in addition to the recovery service.
- Customer: use `await customerDeliveryRecovery(cancelled)`, then `service.submit(item, true)` only after explicit physical receipt. Proof export remains a separate existing service. Do not turn recovered proof into a new POST or show an exact assignment receipt unless `result.status === "confirmed"`.

## Server reconciliation

| Result | Meaning |
| --- | --- |
| Operator `confirmed` | Same authorized assignment, actor/role, next revision, expected state, action and nonempty receipt. For a report the committed action is `report_<issue>`; for a tender it is `tender`. State remains the original custody state. A tender is not a branch receipt or a completed return. |
| Operator `more` | At most five activity pages per entry per review. Cursor is retained; retry the read only. Shared pages are reused by exact cursor for this one role session and review. |
| Operator `unconfirmed` / `changed` | No exact next-revision event or a conflicting event. Do not re-run the write automatically. |
| Customer `confirmed` | Exact owner confirmation for the saved assignment and shipment and pre-confirmation revision + 1. |
| Customer `awaiting_confirmation` / `changed` | The dashboard still has the assignment revision, or the assignment/revision differs. Recheck physical delivery and current eligibility. |
| Customer `shipment_evidence` | Owner shipment proof exists, but does not identify the exact assignment. |
| Customer `review_required` | Neither a current confirmation entry nor usable proof; refer to support. |

Agent/Driver read `GET /api/v1/mobile/{role}/activity?after=<cursor>` under the original role and grant. Each page contains at most 50 ascending events. The batch caches pages by cursor only within its invocation, so ten markers at cursor zero sharing a single page generate one GET. In the worst case ten different cursors each need five pages; no unbounded paging. Cursor progress commits only after the complete batch validates. Duplicate receipt claims fail closed.

Incident submission revalidates the fresh manifest/revision and server-reported incident permissions, stops foreground sharing, then persists the marker before POST `/api/v1/mobile/{role}/assignments/{id}/incidents`. Failed storage, cancelled access or failed stop-sharing blocks the write. Return tender requires a current authorized hold and the custodian role. The old immediate lost-response read still applies; it never resubmits the POST.

Customer attempts `GET /api/v1/mobile/customer/assignments/{id}/confirmation?revision=<saved revision>` with native bearer session, no CSRF write. It verifies the event ID, assignment/shipment IDs, next revision, actor `customer`, action `confirm`, state `delivered`, receipt UUID and timestamp; it discards unrecognized fields. Only a 404 falls back to the owner dashboard plus the existing shipment proof endpoint. One dashboard snapshot is shared by fallback entries. A 404 is ambiguous (older deployment, missing/replaced assignment, or unauthorized record) and never proves the command failed. A malformed 200 or non-404 error fails the review instead of downgrading evidence. On 401/403 stop; on 429 respect the server's retry delay. No automatic write or acknowledgement.

## Storage, privacy, concurrency and rollback

The existing SecureStore v1 key remains scoped by host, app role and account. Phase 11 markers remain readable. Up to ten markers retain only IDs, revision, state, action, cursor and local start time; no labels, credentials, addresses, locations or payment data. Journal operations share an in-process lock across instances for that key. Duplicate assignment or shipment markers are rejected. No background jobs, new network dependency or unbounded cache.

Before reverting Agent or Driver to Phase 11, reconcile all incident/tender markers with dispatch; that older journal will not accept the new incident action names. Never wipe reminders as a substitute for reconciliation. A source rollback does not reverse a committed server action.

## Verification and release gates

Targeted unit/regression suites ran with pinned source and simulated transports/storage on Node; Customer used a minimal native-module test harness with strict focused TypeScript checking. 62 Customer tests and 87 each Agent/Driver passed (236 total). No full native build or live Laravel/device rehearsal was run. Before enabling UI integration on staging:

1. With the approved synthetic accounts, start one paid local delivery, stop the app before and after each write, reopen and check all reminders. Verify one event and no repeated ledger/custody mutation.
2. Report an incident and tender an authorized return from the actual custodian; force a lost response. Verify exact receipt recovery through scoped activity. Only dispatch may receive the return. Do not restart sharing automatically.
3. Interrupt a Customer confirmation; verify exact lookup matches the committed assignment when deployed, and that a 404 yields only owner shipment evidence or review required. Exercise wrong/replaced assignments.
4. Create ten pending markers, paginate with different cursors, fail a later page, revoke access and switch accounts mid-check. Confirm no partial acknowledgement, no stale result displayed, no new writes and no cross-account leakage.
5. Test actual SecureStore capacity/persistence, app interruption, grant changes, network loss, backend staging route and device UI integration. Reconcile server event, shipment and wallet records independently before release.

Phase 12 is service-layer complete. The UI developer's bindings, approved backend staging rollout and physical-device acceptance remain open.

## Android QA OTA rollout — 31 December 2026

The Phase 12 service-layer source was pushed to `feature/mobile-staging-api`. Publication and installation are separate release gates.

| App | Source commit | Workflow result | Android QA update |
| --- | --- | --- | --- |
| Customer | [d6eb37a](https://github.com/georgemunganga/new-world-cargo-mobile/commit/d6eb37ac7d1a6d2351f3048385fc264c941b2152) | [Run 52978479959](https://github.com/georgemunganga/new-world-cargo-mobile/actions/runs/52978479959) blocked before checkout or tests; GitHub job annotation: account locked due to a billing issue | Not published by this run |
| Agent | [fb6eec1](https://github.com/Greenwebb/ncw-agents/commit/fb6eec122116d05fb1e96f18dc3fcc52c27a9478) | [Run 52978499500](https://github.com/Greenwebb/ncw-agents/actions/runs/52978499500) success; 215 hosted tests passed | [Group 2709c600-422c-4e13-9798-669b6c55d8cb](https://expo.dev/accounts/greenwebbdevs-team/projects/nwc-agent/updates/2709c600-422c-4e13-9798-669b6c55d8cb), update `01a2cc6d-0413-766d-9f50-47642f80cd6d` |
| Driver | [0909b24](https://github.com/Greenwebb/nwc-driver/commit/0909b24e9188f5b0f74df3decdbce3cf495b76ec) | [Run 52978490459](https://github.com/Greenwebb/nwc-driver/actions/runs/52978490459) success; 165 hosted tests passed | [Group 96f65c6b-0183-4f9d-bf54-e3caf96d034c](https://expo.dev/accounts/greenwebbdevs-team/projects/nwc-driver/updates/96f65c6b-0183-4f9d-bf54-e3caf96d034c), update `01a2cc6d-0b11-7a4a-b81d-1d6aa0afad19` |

All three targeted regression suites were rerun against the pinned source: Customer 62/62, Agent 87/87, Driver 87/87 (236/236). Customer focused TypeScript checking passed with a local native-module harness. Agent and Driver hosted QA checks and publish steps also passed. The full Customer hosted release audit has not run; no physical-device, live backend, or end-to-end acceptance is claimed.

### Saved APK compatibility

Inspection of the saved Android QA APK manifests and embedded Expo fingerprint assets found these values:

| App | QA channel | Saved APK runtime | Published Phase 12 runtime |
| --- | --- | --- | --- |
| Customer | `customer-staging-qa` | `c01cf5f2e291554f17a11ee890dcbf1e5fa40382` | Not published |
| Agent | `agent-staging-qa` | `5079c85b36e96583ae8944fe1603a86a2845e1f6` | `7e7f855a6d0b2f891e915d69edb56e04ac755782` |
| Driver | `driver-staging-qa` | `417c625762e75080884ed9116b8fb3f5200b5866` | `3e761f61e06ab5baff582b133cf66ca2c4933c57` |

Agent and Driver published successfully, but these saved APKs cannot receive the published runtime through OTA. The saved Customer package is `com.nwcargo.app.preview.qa`, while the current Customer source targets `com.nwcargo.app`; inspect the native configuration and resolve the fingerprint before publication. Do not override runtime identifiers to make an incompatible update appear eligible.

1. Customer repository owner: resolve the GitHub account billing lock, then rerun the failed original staging QA workflow. Check QA preflight, the full release audit, and the Android EAS publication result. This is an upstream account issue, not an observed application-code failure.
2. For each app, compare the installed APK's project ID, channel and Android runtime with the published update. Use a fresh QA binary built from matching native inputs where needed; alternatively publish for an older runtime only after genuine native-input compatibility has been verified using the established release procedure.
3. Verify the Expo manifest returns the intended Android update ID for the matching runtime. Launch/relaunch on a real QA device and verify the version, authentication, delivery/recovery flows, and scoped API behavior. Confirm the approved staging backend deployment before the cross-role rehearsal.
4. Keep the production channels and identifiers untouched. These verification notes do not change source, native settings or UI. The documentation-only commit intentionally skips another automatic OTA run; rerun the original Customer release after its blocker is cleared.

Release status: **two Android QA updates published; Customer blocked; installation on all three devices remains unverified**.
