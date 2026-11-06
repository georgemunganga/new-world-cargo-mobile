# Play release version 2: launch crash identified

## Finding

The matching release AAB contains a deterministic JavaScript exception during root-layout module evaluation, before the first screen can render:

```text
Missing production mobile environment values: EXPO_PUBLIC_GOOGLE_MAPS_API_KEY, EXPO_PUBLIC_EXPO_PROJECT_ID
```

This explains the immediate launch failure and the React Native `JavascriptException` shown by Play Console. It is separate from the App Links domain-validation warning.

## Artifact evidence

- Inspected local artifact: `C:\Users\chand\Downloads\application-fdd55388-f764-4b0b-ace0-2473b9a42fcc.aab`.
- Actual compiled Android manifest: package `com.nwcargo.app`, versionCode **2**, versionName **1.0.0**, target SDK 36. These match the supplied Play crash report. The embedded Expo config still says versionCode 1; the compiled Android manifest is authoritative.
- AAB SHA-256: `50F2E0F891A6CCEEA9D31A5C8A91B8DC8A4A7A5D03138D3A7EC1AD23369A0300`.
- Embedded `base/assets/index.android.bundle` SHA-256: `B4F90EA2ED47F9AA3502A1A0AEC60794D1413363B0C8A859CB6F5E4A1F7DA4B1`.
- Hermes bytecode version 96; source hash `18254b35851f19793f0d3f3ea9b1ac1f057f85b8`.

The bundle was disassembled locally using the Hermes compiler distributed with React Native 0.81.5. Its environment literal was decoded from the serialized object buffers, rather than inferred from today's `.env` file:

| Compiled setting | Value |
| --- | --- |
| EXPO_PUBLIC_APP_ENV | production |
| EXPO_PUBLIC_API_MODE | laravel |
| EXPO_PUBLIC_MAPS_PROVIDER | native |
| EXPO_PUBLIC_PAYMENTS_PROVIDER | laravel |
| EXPO_PUBLIC_EXPO_PROJECT_ID | explicitly assigned undefined |
| EXPO_PUBLIC_GOOGLE_MAPS_API_KEY | explicitly assigned undefined |

Disassembly evidence in `.tmp/play-release-artifact/bytecode.txt`:

- Lines 545662–545669: environment object construction and explicit undefined assignments.
- Lines 545732–545819: production assertion checks both fields, constructs the error, and throws.
- Lines 686680–686681: root-layout module calls the assertion before font configuration and React rendering.

Local inspection helpers and extracted files are under `.tmp/play-release-artifact/`. They contain application internals and are not uploaded. `inspect-manifest.cjs` reads the AAB protobuf manifest; `inspect-env.cjs` decodes and verifies the environment object.

The older APK under `dist/apk` is a different package (`com.newworldcargo.mobile`, versionCode 1) and was excluded from this diagnosis. `.tmp/newworld-cargo-1.0.0-3.aab` is an incomplete/invalid ZIP and must not be used as a release artifact.

## Fix and release requirements

The working tree removes the assertion from `app/_layout.tsx`. `app.config.ts` now rejects a production build when the Maps key or Expo project ID is missing, so the same incomplete configuration cannot silently reach the store. Existing additional fixes validate cached sessions, handle startup storage failures, and provide a React recovery screen with local error details.

Before building the replacement, provide the real `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` and `EXPO_PUBLIC_EXPO_PROJECT_ID` in the production EAS environment. `.easignore` excludes local `.env` files, and the checked-in production profile does not supply those two values. The Maps key must also be enabled/restricted appropriately for the Android package and Play signing certificate. Do not commit credentials into `eas.json`.

Build an AAB with a versionCode greater than 2, install it through internal Play testing, and verify cold launch before promoting it. These source edits do not change the already installed version 2. No replacement build was uploaded or published during this investigation.

## Validation and remaining limits

- Six standalone startup regression tests pass, including reproduction of the exact two-variable error compiled into version 2.
- Three production-config cases pass: missing Maps key fails; missing project ID fails; both provided succeeds.
- Prior targeted compiler and recovery-screen render checks passed. Full Expo export/build and full Vitest remain unverified because the local dependency tree is incomplete.
- ADB is present at `.tools/platform-tools/adb.exe`. The capture script now finds it. `adb devices -l` reports no connected device, so an on-device launch was not reproduced in this workspace.
- The signed-in Expo account cannot read the project associated with the older APK. Remote build metadata/configuration was therefore not changed; the diagnosis above relies on the matching local version-2 artifact, not remote account assumptions.
