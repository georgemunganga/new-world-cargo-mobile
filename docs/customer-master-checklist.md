# NWC Customer • Local delivery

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

1. Open Sign in and confirm the staging message. Keep Remember me selected. Use the synthetic Customer email and latest password from the VPS reset.
2. Try a wrong password once. Verify a useful error and no authenticated access. Sign in successfully and verify the correct identity or role.
3. Force-stop and reopen online. Verify session restoration. Repeat in airplane mode, then reconnect and check the session again. A network failure must not erase credentials or imply a fresh validation.
4. Sign out, force-stop and reopen. Verify the previous account stays signed out.
5. Test Forgot password using the approved mailbox only. Confirm an incorrect code fails, complete recovery, then sign in with the new password. Space requests at least 65 seconds apart. A mobile reset changes the test password. Update the protected VPS fixture privately before the next automated run.
6. Verify logout again after restart. Check small-screen keyboard access and back navigation. Do not place orders or trigger payments during this test.

## Phase 1 — booking fundamentals
- [x] Keep submitted requests separate from shipments and tracking.
- [x] Read booking history, pending and declined details, and approved shipment links.
- [x] Remove example drafts and isolate active drafts across accounts.
- [x] Recover uncertain submissions against the original server draft.
- [x] Check local currency, price status and scheduled pickup data.
- [x] Test with Laravel-shaped responses and run the Android release checks.

## Later phases
- [ ] Collection methods, remote addresses, capacity and slot availability.
- [ ] Customer assignment, collection verification and cancellation screens.
- [ ] Server dispatch, atomic reservations, realtime notifications and device testing.

## Phase 1 verification

TypeScript, 225 unit and contract tests, six startup checks, Expo lint and Android export passed locally. API tests use fixtures. No customer orders or payments were placed.

- [ ] On the preview APK open Send → My bookings. Check empty, paginated, offline and pull-to-refresh states with an authorised test account.
- [ ] Verify that an OBR request opens booking details. Approve a test booking in staging and confirm that only the linked numeric shipment opens tracking. Decline a different booking and check the support option.
- [ ] Simulate a dropped response after submit in staging. Restart, open My bookings, then recover the booking or review the same draft. Check that only one booking exists.
- [ ] Check account switching and an expired scheduled collection on device.

## Server follow-up

- [ ] Return rejection reason and authoritative price state in booking detail. The client uses support when a reason is absent.
- [ ] Guarantee idempotency across devices and reinstalls. The client persists only the unresolved draft ID per account before submit and sends the draft revision. A lost draft creation response may leave an unsubmitted draft.
- [ ] Validate the exact scheduled instant and preserve it through dispatch. The client retains it in form.scheduledAt and draft, and checks quote freshness locally. The existing quote validator accepts only the schedule category.
- [ ] Resolve branch selection, unit weight times quantity, parcel dimensions, capacity, and quote consistency before dispatch.
