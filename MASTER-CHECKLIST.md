# NWC Customer • Local delivery

## Account identifiers

- [x] Sign-in and password recovery accept email or exactly ten digits. Check on blur and submit, clear inline errors on edit, and send reset codes by email.
- [ ] On device, type a numeric email prefix, finish the email, then try short and long numbers. Check blur, correction, submission and reset delivery.

## Staging device sessions and updates

- [x] Keep saved credentials on a staging Basic challenge or an old request failing after account switch. The approved testing network is still required.

- [x] Configure Android updates for the linked repository's `feature/mobile-staging-api` branch on `customer-staging-qa`. Validate the internal project and run tests before publication.
- [ ] Confirm an OTA lands on a phone. The team reached its free workflow limit on 29 December. After pulling this branch, an authenticated developer can run `node test-device.cjs --publish-staging` from a clean checkout with dependencies installed to verify and publish directly using the preview environment. Check that Expo reports the same runtime as the installed QA build.
- [ ] Deploy Cargo-Mangr staging commit c811cfb with the device grant migration. Run the staging session suite and sign in again to issue a new grant.
- [ ] Confirm the installed APK restores the same identity after restart and a compatible update. Test offline retry, logout and password reset. A native runtime change needs a new APK.

## Authentication UI · 29 December 2026

- [x] Require a valid customer session for private routes. Keep guest tracking available and block simulator routes.
- [x] Remove inactive login options and the unused persistence checkbox. Separate verification and password reset challenges and use one recovery flow from account settings and sign-in.
- [x] Read permission state from the OS and refresh after returning from Settings.
- [ ] Verify registration, login, cold restart, guest deep links, recovery and logout on a physical device using approved test accounts.
- [x] Local checks passed including 238 unit and contract tests plus 6 startup checks, staging configuration and Android and iOS bundle exports. Device testing is still pending.

## Architecture audit · 29 December 2026

- [x] Compare the staging branch with the local working copy and inventory all 77 routes.
- [x] Separate Expo Router entries from bootstrap, feature state, business rules, infrastructure and shared UI.
- [x] Update Tailwind scanning, lint targets, startup imports and build profile assertions.
- [x] Pass TypeScript, 234 Vitest checks, six startup checks, source lint with zero warnings, and Android and iOS device QA bundle exports.
- [x] Verify all 77 route entries and their targets. Check dependency direction and runtime import cycles.
- [x] Cover Android notification permissions before and after API 33, denied push and missing contacts modules using mocks.
- [ ] Exercise actual login, password recovery, deep links, notifications, maps and booking drafts on physical devices. Verify the keyboard and spacing after the NativeWind scan change.
- [ ] Remove remaining dependencies on demo fixtures from billing, tracking and draft presentation where appropriate.

See the [architecture guide](docs/ARCHITECTURE.md) for module ownership and contribution rules.

## Mobile authentication on staging · 29 December 2026

- [x] VPS report for backend 9c106cb5 on staging.newworldcargo.com confirms all 191 migrations applied, zero pending and zero reported failures.
- [x] Customer, Agent and Driver passed login, session validation, logout and revocation. Agent and Driver cross-role checks passed.
- [x] All three test accounts passed email recovery, single-use OTP, previous password rejection, previous session invalidation and login with the new password. Global mail remains on log.
- [ ] Verify this app on a physical phone using the steps below. Record model, OS, Git revision, build ID and pass/fail for each step. Keep credentials, codes and tokens out of reports.
- [ ] Verify a compatible update after a second QA publication and cold restart. The main branch preview pipeline does not publish these QA channels.
- [ ] Phase 2 covers operational dashboards and live order exchange. Authentication checks do not establish that dispatch works.

### Customer device test

Use a clean checkout of `feature/mobile-staging-api` on the development PC. Run these commands in this repository. The internal Android APK uses the existing pilot package and can replace that pilot on the phone. Use a QA device. The build requires access to the team's Expo project and signing credentials.

```powershell
npx pnpm@9.12.0 install --frozen-lockfile
node test-device.cjs --check
npx eas-cli build --platform android --profile device-qa
```

Install the APK from the resulting Expo build page. Channel `customer-staging-qa` uses the internal Expo project with updates checked on launch. Keep the profile environment when publishing later updates. For a quick UI check with compatible Expo Go on the same Wi-Fi, run `node test-device.cjs` and scan the QR. Use the APK for native and update testing.

1. Open Sign in and confirm the staging message. Session persistence is automatic. Use the approved tester network. Use the synthetic Customer email and latest password from the VPS reset.
2. Try a wrong password once. Verify a useful error and no authenticated access. Sign in successfully and verify the correct identity or role.
3. Force-stop and reopen online. Verify session restoration. Repeat in airplane mode, then reconnect and check the session again. A network failure must not erase credentials or imply a fresh validation.
4. Sign out, force-stop and reopen. Verify the previous account stays signed out.
5. Test Forgot password using the approved mailbox only. Confirm an incorrect code fails, complete recovery, then sign in with the new password. Space requests at least 65 seconds apart. A mobile reset changes the test password. Update the protected VPS fixture privately before the next automated run.
6. Verify logout again after restart. Check small-screen keyboard access and back navigation. Do not place orders or trigger payments during this test.

## Booking work awaiting reconciliation

The original staging branch did not contain the separate local booking-history and draft changes. Verify these items against the integrated source before marking them complete.
- [ ] Keep submitted requests separate from shipments and tracking.
- [ ] Read booking history, pending and declined details, and approved shipment links.
- [ ] Remove example drafts and isolate active drafts across accounts.
- [ ] Recover uncertain submissions against the original server draft.
- [ ] Check local currency, price status and scheduled pickup data.
- [ ] Test with Laravel-shaped responses and run the Android release checks.

## Later phases
- [ ] Collection methods, remote addresses, capacity and slot availability.
- [ ] Customer assignment, collection verification and cancellation screens.
- [ ] Server dispatch, atomic reservations, realtime notifications and device testing.

## Phase 1 verification

API tests use fixtures. No customer orders or payments were placed. The booking-history steps below depend on integrating the pending changes.

- [ ] On the preview APK open Send → My bookings. Check empty, paginated, offline and pull-to-refresh states with an authorised test account.
- [ ] Verify that an OBR request opens booking details. Approve a test booking in staging and confirm that only the linked numeric shipment opens tracking. Decline a different booking and check the support option.
- [ ] Simulate a dropped response after submit in staging. Restart, open My bookings, then recover the booking or review the same draft. Check that only one booking exists.
- [ ] Check account switching and an expired scheduled collection on device.

## Server follow-up

- [ ] Return rejection reason and authoritative price state in booking detail. The client uses support when a reason is absent.
- [ ] Guarantee idempotency across devices and reinstalls. Verify draft revisions and recovery after a lost creation response.
- [ ] Validate the exact scheduled instant and preserve it through dispatch. Check both quote and submission contracts on staging.
- [ ] Resolve branch selection, unit weight times quantity, parcel dimensions, capacity, and quote consistency before dispatch.
