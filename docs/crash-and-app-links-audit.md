# Android crash and App Links audit — 4 November 2026

**Updated finding:** the matching version-2 release AAB has now been inspected. Its compiled production JavaScript explicitly lacks both the Maps key and Expo project ID and calls the throwing assertion before rendering. See [confirmed release-artifact diagnosis](play-store-launch-crash.md). This supersedes the earlier uncertainty below. ADB was also located in `.tools/platform-tools`; no phone is connected.

## Confirmed domain failure

GET https://app.newworldcargo.com/.well-known/assetlinks.json returned HTTP 200 with Content-Type text/html and the website index page, served by Vercel. Android needs a Digital Asset Links JSON document here. Changing the Laravel API alone will not repair this Vercel response.

Generate the document using the SHA-256 app signing certificate fingerprint from Play Console > App integrity (not the upload certificate):

```powershell
node scripts/generate-assetlinks.mjs 'AA:BB:...actual complete fingerprint...'
```

Deploy the generated `.well-known/assetlinks.json` to the website serving app.newworldcargo.com. Ensure the SPA fallback does not rewrite this path. The response must be HTTPS 200, application/json, without redirects, and contain the exact published package and signing fingerprint. If Play signing key rotation is active, include the applicable old and new fingerprints as separate arguments. The generator defaults to com.nwcargo.app; set EXPO_PUBLIC_APP_ID explicitly if the published package differs.

Android configuration now separates verified HTTPS links from custom schemes. Build and publish an updated AAB after verification. On a device with the Play-signed app installed:

```text
adb shell pm verify-app-links --re-verify com.nwcargo.app
adb shell pm get-app-links com.nwcargo.app
```

Wait for verification and confirm app.newworldcargo.com reports `verified`. Test a real supported tracking link.

## Crash risks corrected

User confirmed the installed app crashes on launch before any testing is possible. Prioritize cold launch over downstream flows. The previous root-level production assertion is consistent with that timing, but the installed build's configuration and stack trace are still needed to confirm it as the reported crash.

- Root layout previously called a production assertion at module evaluation. Missing Maps key or Expo project ID could throw before rendering. Required native configuration is now checked in app.config.ts during production build/config evaluation instead.
- Notifications used require(moduleName). Metro requires a literal dependency name; the native lazy load now uses require("expo-notifications").
- Network failure handling used instanceof DOMException. Runtimes without that global could throw while handling the original failure. Abort detection now checks the error name without that global.

These are code findings, not a confirmed diagnosis of a reported device crash. Obtain the Play Console Android vitals stack trace or `adb logcat -b crash -d`, plus the affected versionCode, phone model, Android version, and triggering action. Reproduce on a release build. Unit tests mock native modules and cannot establish native crash freedom.

## Backend review

Backend located at F:\Cargo-Mangr. CustomerPortalApi is enabled in modules_statuses.json. Its provider mounts /api/v1 with mobile-token authentication support, and the route file contains the app's auth, shipment, invoice, booking, notification, and payment endpoints.

Both https://api.newworldcargo.com/api/v1/healthz and https://admin.newworldcargo.com/api/v1/healthz returned HTTP 200 JSON identifying customer-portal-api. This confirms basic routing/reachability only.

HealthController::ready unconditionally returns ready; it does not check database, queues, storage, or payment providers. Backend runtime dependencies and PHP/ADB tools were not available in this checkout environment during initial inspection. No backend changes or authenticated production mutations were made.

## Remaining verification

Validation completed: generator JavaScript syntax check and git diff whitespace check passed. Type checking could not run because tsc was unavailable; unit tests likewise require dependencies. A frozen-lockfile dependency installation made extremely slow progress (8 of 1166 packages linked over several minutes) and was stopped. Regression tests were added for missing DOMException and native AbortError; release-config expectations were updated, but these tests have not run. No Android release build or device crash reproduction has been completed.

Additional startup validation passed using `node --experimental-strip-types scripts/check-startup-config.mjs`: production config evaluation rejects a missing Maps key, rejects a missing Expo project ID, and loads successfully with both provided. These checks use dummy configuration values and do not validate credentials or native runtime startup. This validation runs without project dependencies.

## Deeper launch investigation

Play Console evidence identifies a fatal React Native JavaScript exception in versionCode 2 (1.0.0), with 8 events affecting 2 users. Its supplied Java stack contains the reporting bridge only, without the underlying JavaScript exception message. It does not identify a particular source line.

A direct reproduction of the old assertion confirms it throws before the first render when production mode lacks EXPO_PUBLIC_EXPO_PROJECT_ID. The checkout's local environment contains a Maps key but no project ID; eas.json also does not define that ID. Remote EAS environment values and the installed build's embedded configuration remain unknown, so this is a reproduced code failure and a strong candidate, not a confirmed diagnosis of every Play crash.

Additional findings corrected:

- Stored session JSON was trusted as AuthSession. A cached token without a customer could make the startup restoration catch block itself throw while reading customer.portalEnabled. Stored customer and credential fields are now validated before use; incompatible cached sessions are ignored so server restoration or fresh sign-in can proceed.
- Startup onboarding persistence and session-expiry cleanup could leave rejected promises unhandled. They now handle storage failure while allowing in-memory recovery to continue.
- Telemetry used a duplicated /api/v1/api/v1 prefix with the configured API base. Its URL builder now targets the backend route once.
- The root route now exports a provider-independent error boundary. Caught React render/effect failures show a retry screen with optional selectable, redacted local error details. This cannot catch all native crashes, module-evaluation failures, or arbitrary asynchronous/event errors.

Automatic review rejected proposed transmission of exception messages and stack frames because they might contain sensitive data. That proposal was not applied. No automatic exception-upload handler or custom entry point was added; the recovery details stay on-device.

Latest validation:

- `node --experimental-strip-types --test scripts/tests/startup-regression.test.mjs`: 5 tests passed (corrupt/valid sessions, telemetry bases, reproduction of previous production assertion).
- `node --experimental-strip-types scripts/check-startup-config.mjs`: 3 production configuration cases passed.
- A separately installed TypeScript 5.9.3 compiler transpiled 10 changed TS/TSX modules without syntax errors; strict type checks passed for the session-validation and telemetry-URL helpers. This is not a full-project type check.
- React server rendering with mocked native views verified the recovery screen works without app providers and hides/redacts example credentials and email addresses. This is not an Android UI test. Local harness: .tmp/verify-startup.cjs.
- Changed tracked files passed git diff --check. Capture script passed node --check.
- Full frozen-lockfile installation remained too slow on both F: and a temporary C: checkout; the installation attempts were stopped. Full Vitest, Expo Android export/build, and device launch remain unverified.

## Capturing the installed Play app without the Console detail page

`node scripts/capture-launch-crash.mjs` discovers one USB-authorized Android phone, resolves the installed com.nwcargo.app launch activity, records logs while restarting that app, waits seven seconds, and saves launch output, process state, and crash buffers under ignored .tmp/launch-crash-*/. It does not clear existing logs, erase app data, or upload anything. An optional first argument selects a different published package.

The capture command was attempted here and could not proceed because adb is not installed. Install Android platform-tools, enable USB debugging on a connected phone, and run it to investigate the existing Play release before distributing another build. If proceeding with the corrected build, configure the real Maps key and Expo project ID, produce an incremented AAB, install it through an internal Play testing track, and verify a cold launch before broader testing. No build was published or deployed during this investigation.

- Confirm the production EAS environment contains the Maps key and Expo project ID. No key values should be committed. Maps restrictions must match the Play signing certificate/package.
- Native map camera promises currently lack rejection handlers in several callbacks; investigate if failures occur while leaving or retrying maps.
- iOS has no associatedDomains configuration; HTTPS universal links on iOS require separate Apple association setup.
- Run type checking, unit tests, and an Android production bundle/export. Test cold launch, offline startup, login/session expiry, maps, booking, uploads, push permission denial, and payment return on device.
