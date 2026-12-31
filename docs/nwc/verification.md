# Acceptance and release runbook

[Handbook](README.md) · Test plan. Results remain unverified until evidence is attached.

## Cross-app rehearsal

Use a test environment, synthetic evidence, one eligible whole shipment, distinct approved Agent and Driver accounts, an owning Customer, an unrelated Customer and an authorized dispatcher. Record app version, OS, runtime, backend revision and enabled features. Use a second recipient for the exception run. No live charges or real payouts are needed.

| Test | Action | Required evidence |
| --- | --- | --- |
| T01 · Access | Sign in, restart, log out of one app, reset password and retest. | Independent logout and shared invalidation. Verify recovery destination without logging the code. |
| T02 · Booking | Run LD-01 with manual pickup, edit route and interrupt submit. | One booking reference and correct quote after recovery. |
| T03 · Dispatch | Staff convert, queue and offer. Toggle each worker available. Decline once and repeat with a fresh offer. | No premature contact disclosure, correct expiry, web dispatch preserved. |
| T04 · Collect | Accept on both devices. Deny camera access. Type a wrong then correct label. Collect. | Only explicit collection changes holder. One receipt. |
| T05 · Transfer | Release, interrupt Driver receive response and retry original action. | Agent remains responsible until committed receive. Duplicate retry returns the same receipt. |
| T06 · Stop | Select eligible stop. Deny GPS, grant temporarily, withdraw and disconnect the socket. | No unauthorized point, sharing ends, REST recovers and no other stops leak. |
| T07 · Proof | Present. Attempt confirmation as Driver and unrelated Customer, then confirm as owner. | Two denials, one final receipt. All devices converge after refresh. |
| T08 · Exception | Repeat with another recipient or missing piece. | No false owner confirmation, no automatic completed fee. Escalation retains custody history. |
| T09 · Accounting | Replay proof, hold K10 of the example K50, settle K40, release and settle K10. | One entitlement, zero outstanding, duplicate provider event ignored. Use fixtures only. |
| T10 · Recovery | Revoke the grant mid-session, reopen app, reconnect on a shared device. | No stale identity data, tracking or privileged actions. |
| T11 · Manual flow | Disable cameras and complete all four physical actions without a separate scan call. | One receipt per action. Wrong case, mismatched code and blank reference cannot move custody. |
| T12 · Branch balance | Rehearse the [closing example](branch-operations.md) before and after Driver receipt. | Nine pieces before receipt and six afterward. |
| T13 · Eligibility | Simulate a top-up reversal during an accepted trip under the proposed float model. | Existing work remains actionable. New work follows the revised balance. |
| T14 · Approval | Attempt self-approval and planned suspension with active stock. | Self-approval fails. Reconcile active stock before scheduled revocation. |

Capture a redacted event sequence with expected and actual result, server time, anonymous test actor, revision, receipt reference, defect link and reviewer. Mark blocked cases explicitly. A passing screen test cannot substitute for a multi-device custody run.

## Build and configuration checks

| App | Android package from release work | QA update channel |
| --- | --- | --- |
| Customer | `com.nwcargo.app.preview.qa` | `customer-staging-qa` |
| Agent | `com.newworldcargo.agent` | `agent-staging-qa` |
| Driver | `com.newworldcargo.driver` | `driver-staging-qa` |

Historical Android certificate SHA-1 values for comparison with local APKs follow. Verify the installed artifact independently. Store-distributed certificates may differ.

- Agent `3B:DF:2F:A4:12:B4:A1:6B:C8:68:AF:24:1B:9E:A9:FA:78:8B:2F:0D`
- Driver `98:A0:B2:75:88:C2:A4:0F:49:5C:92:F6:60:98:5C:02:92:7F:4B:81`

Keep Customer signing changes on hold until the Play signing and upload certificate requirements are verified. Check each iOS bundle ID and platform OAuth client independently. Never place private keys, Expo tokens or provider secrets in the repository.

Use the configuration name `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` across projects. Treat embedded values as public and restrict them by app, platform and necessary APIs. Verify key injection in the actual build and exercise maps on device. A shared name does not require the same unrestricted value.

For `feature/mobile-staging-api` pushes verify workflow result, Expo project, target branch, channel mapping, platform, runtime compatibility and installed update ID. A Git push alone cannot prove installation. Native identifiers, signing, native map configuration and native dependencies require a compatible binary rebuild. Verify release endpoints and data separately from package names.

## Release gate

- Test Android and iOS device layouts, keyboard, large text, screen readers, weak network, foreground recovery and permission denial.
- Use consistent reusable popups for brief feedback, inline correction for field errors and confirmation dialogs for irreversible actions. Remove demo labels and technical environment wording from customer-facing copy.
- Check server migrations, role guards, throttling, redacted logging, provider configuration and operational support. Monitor failed submissions, duplicate references, stuck handovers, aging proof requests and unsettled payouts.
- Roll out by approved cohort. On regression pause affected writes, retain evidence, restore a known compatible client and reconcile outstanding actions before reopening. Never roll back custody or financial history by deleting receipts.

### Android release checks

Run `node test-device.cjs --check` from the app root before publishing. The staging workflow verifies the published update ID against Expo for the exact Android channel and fingerprint. It reports whether that fingerprint matches the archived Phase 12 QA binary. A mismatch requires a compatible internal build. Never override a fingerprint.

For a fresh APK use `npx eas-cli@28.5.0 build --profile device-qa --platform android` with the approved Android signing identity and a Maps key restricted to the QA package and signing certificate. Check the resulting APK and loaded update on the intended device before accepting the release.
