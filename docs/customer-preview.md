# NWC Customer Android preview

The consolidated branch is main. Its starting point is 1fb7350dc5b04a39e2582d28f7e36bf1fffa9d61, which includes the earlier main, updates and September UAT histories. Keep the customer, Agent and Driver repositories separate.

## Preview release

The customer preview project is [greenwebbdevs-team/nwcargo-mobile](https://expo.dev/accounts/greenwebbdevs-team/projects/nwcargo-mobile). The channel is customer-preview. All profiles use `com.nwcargo.app` on both platforms. Preview and store builds cannot coexist on one device. Use a dedicated test device. Switching signing keys requires uninstalling the existing Android app and clears its local data. The preview still uses the configured NWC customer API. Use approved test accounts and avoid real orders or payments when testing updates.

1. Connect the Expo GitHub App to georgemunganga/new-world-cargo-mobile in the preview project's GitHub settings. Limit installation access to this repository.
2. Configure EXPO_PUBLIC_GOOGLE_MAPS_API_KEY in Expo preview for native maps and restrict it to `com.nwcargo.app` and the preview signing certificate. Without it, preview shows a map availability message. Adding the key changes the native runtime.
3. Use the team's preview signing credentials. If no Android key exists yet, initialise it interactively with `eas build --profile preview --platform android` from a clean main checkout while signed into the team. Keep the signing key in EAS. Do not use the store upload key for the preview.
4. Run the customer workflow in Expo after connecting GitHub. Later pushes to main trigger it automatically. It checks types, tests, lint, native configuration and Android export. A matching preview fingerprint publishes an update. A missing compatible build requests a new internal APK.
5. Install the first preview APK once. Launch while online to download an update, then fully close and reopen to apply it. Native changes require installing the replacement build. Verify the channel, runtime and Android update in Expo before reporting a delivery issue.

## Local verification

Use Node 22.16 or later and pnpm 9.12.0. Run `pnpm install --frozen-lockfile`, `pnpm release:audit`, `pnpm lint`, `pnpm exec expo config --type introspect` and `pnpm exec expo export --platform android`. The test command includes Vitest and the startup regression suite.

## Store separation

The main workflow never submits to Play. Production and staging retain their own configuration and do not receive customer-preview updates. Supply the original store project, signing identity and production environment values before any store build. Do not set a store project ID in the preview environment.
