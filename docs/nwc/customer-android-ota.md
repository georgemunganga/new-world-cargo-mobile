# Customer Android OTA · Phase 3

[Handbook](README.md) · [Phase 3](phase-3.md) · 30 December 2026

Published manually through EAS CLI 28.5.0 at 19:29 CAT. Expo returned HTTP 200 with the expected update ID for the saved Customer APK. Installation on a physical phone remains unverified.

| Release field | Value |
| --- | --- |
| Customer source | [1494736](https://github.com/georgemunganga/new-world-cargo-mobile/commit/14947362e2a74eb427ce6e0daf6668c3d052cb24) |
| Branch | `feature/mobile-staging-api` |
| Channel and EAS branch | `customer-staging-qa` |
| Expo project | `ec25eeec-6f29-46f8-8cfd-b57f04505295` |
| Installed APK package | `com.nwcargo.app.preview.qa` |
| Android runtime | `c01cf5f2e291554f17a11ee890dcbf1e5fa40382` |
| [EAS update group](https://expo.dev/accounts/greenwebbdevs-team/projects/nwcargo-mobile/updates/797a480b-b0c9-4a69-83f4-a49226ffc7af) | `797a480b-b0c9-4a69-83f4-a49226ffc7af` |
| Android update ID | `01a2c800-2d4d-767e-b31a-1bf8a7cfbe46` |

## Compatibility procedure

1. Inspect the installed APK with Android SDK tools. Read the package, Expo project URL, channel and runtime. Matching the channel alone is insufficient.
2. Compare the native inputs with the target runtime using `eas fingerprint:compare`. For this release only the Expo configuration differed. The current repository targets `com.nwcargo.app`.
3. For this older APK, the release used an isolated copy of the current JavaScript with the [original native configuration](https://github.com/georgemunganga/new-world-cargo-mobile/blob/d71132fcba59f5e6001b29b290779256e060aaf2/app.config.ts). The native Maps configuration remained empty as in that build. JavaScript used the preview environment. An OTA cannot install a native Maps key.
4. Recalculate the Android fingerprint using `expo-updates runtimeversion:resolve --platform android --workflow managed` under the device QA profile. Stop on any mismatch. Never force the runtime string or overwrite the production identifiers. Native changes require a compatible binary.
5. After publishing, verify the manifest and reopen the app online. Check Bills on a test account. Record device results separately. Sign out of temporary CLI sessions.

## Read-only delivery check

Run in Bash. The command prints the Phase 3 update ID while Expo serves this release. If another update supersedes it, compare the channel history and runtime before republishing.

```bash
set -o pipefail
curl --fail --silent --show-error --max-time 30 \
  -H 'expo-platform: android' \
  -H 'expo-channel-name: customer-staging-qa' \
  -H 'expo-runtime-version: c01cf5f2e291554f17a11ee890dcbf1e5fa40382' \
  -H 'expo-protocol-version: 1' \
  -H 'accept: multipart/mixed,application/expo+json,application/json' \
  https://u.expo.dev/ec25eeec-6f29-46f8-8cfd-b57f04505295 \
  | grep -aoF '01a2c800-2d4d-767e-b31a-1bf8a7cfbe46'
```

## GitHub Actions

[Workflow fix d204193](https://github.com/georgemunganga/new-world-cargo-mobile/commit/d20419367325c874a3163603a513982236a40c9b) scopes QA overrides to publishing. Run `node test-device.cjs --check` and `pnpm run release:audit` without global QA overrides. The local audit passed with 262 tests. [GitHub run 52801485827](https://github.com/georgemunganga/new-world-cargo-mobile/actions/runs/52801485827) was blocked by an account billing lock before any steps ran. Hosted execution remains unverified. The standard workflow targets the current source configuration. Check the runtime before assuming it will reach this older APK.

## Backend handoff

[Backend af760e3](https://github.com/Newworldcargo/Cargo-Mangr/blob/af760e32a1f24c2c8a422e396f573b386d88ed14/docs/mobile-phase-3.md) adds mobile checkout guards, blocks direct customer deposits and extends operator statements and settlement controls. Verify deployment separately. Follow-up work includes matching the returned invoice ID, handling stale checkout responses, and testing cross-device review holds and statement pagination in Agent and Driver.

## Phase 12 rollout — 31 December 2026

[Phase 12 cross-app rollout and release gates](phase-12.md).

The source commit [d6eb37a](https://github.com/georgemunganga/new-world-cargo-mobile/commit/d6eb37ac7d1a6d2351f3048385fc264c941b2152) triggered [GitHub run 52978479959, job 164031502279](https://github.com/georgemunganga/new-world-cargo-mobile/actions/runs/52978479959/job/164031502279). GitHub's job annotation states: "The job was not started because your account is locked due to a billing issue." No workflow steps ran, and no Phase 12 EAS publication resulted from this run. No application-code failure is indicated.

The focused Customer TypeScript check and 62 targeted regression tests passed again using the local native-module test harness. The full hosted release audit remains pending. The existing Phase 3 manifest ID above is historical and must not be presented as the Phase 12 release.

### Recovery checklist

- Repository owner resolves the billing lock on the GitHub account; rerun the original failed job in GitHub Actions.
- Before claiming an OTA will reach the saved APK, match its project `ec25eeec-6f29-46f8-8cfd-b57f04505295`, channel `customer-staging-qa`, package `com.nwcargo.app.preview.qa` and runtime `c01cf5f2e291554f17a11ee890dcbf1e5fa40382`. The current source package is `com.nwcargo.app`. Do not force a runtime or change production identifiers. A new compatible QA build is required if native inputs cannot be matched.
- Verify the full hosted preflight and release audit, Android update group/ID and exact resolved fingerprint. Run the manifest check above with the newly verified project/channel/runtime/update ID, then verify installation on a matching physical QA device.
- Exercise Customer's existing authentication, delivery history, and Phase 12 owner-confirmation/recovery services against the approved staging backend with synthetic test records. Record device and backend acceptance independently of Expo publication.

Status: blocked at GitHub account billing; no Phase 12 Customer OTA or device installation verified.
