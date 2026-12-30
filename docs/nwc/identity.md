# Identity, access and applications

[Handbook](README.md) · AUTH-01 to AUTH-03

## Required behavior

- Present one identifier input. Keep the email keyboard usable, allow a numeric email prefix and avoid truncating at ten characters. On blur or submit, trim whitespace. Digits alone require ten local digits. Otherwise validate a complete email. Keep errors inline and focus the first invalid field on submit. Server validation remains authoritative. A delivery contact who must be reachable by telephone has a phone-specific field.
- Restore the app's own session after restart, then verify it. Distinguish offline from expired. Signing out of Driver must leave Customer and Agent intact. A shared password reset invalidates sessions across apps. Place account details, permissions and sign-out in Profile and Settings.
- Request recovery with the identifier. Give a neutral response regardless of account existence. Send the six-digit code to the enrolled email. Handle expiry, resend cooldown, attempt limits and invalid codes. Never expose a test inbox or environment name. Verify actual mailbox delivery separately.
- Use the server challenge, expected Google audience and nonce. Require proof of the current password for first linking. An email match alone cannot merge identities or grant new privileges. Keep privileged administrator accounts isolated. Test cancellation, wrong audience, an already-linked identity and revoked grants. Customer provider configuration remains a release check.

## Staff-managed access

Follow [Shipment Team controls](branch-operations.md) for pending or managed memberships. Staff approval and the applicant journey are distinct. An existing web Driver profile alone grants no mobile access. A signed-in worker can still be unavailable for new work under the [proposed float rules](operator-float.md).

## Worker application journey

Show **Become an agent** or **Become a driver** on the respective entry screen. Explain eligibility before collecting documents. Authenticate an existing verified identity through the application session. Resume saved information. Show the returned verification channels and complete an eligible channel. Display review status, requested corrections, withdrawal where allowed and a clear next action. Recheck the operational grant after approval.

| Kind | Information | Allowed evidence kinds |
| --- | --- | --- |
| Agent staff | National ID, applicant phone, staff reference, service area | identity, employment |
| Agent partner | National ID, applicant phone, organization, partner reference, service area, premises | identity, business, premises |
| Driver | National ID, applicant phone, responsible contact and country code, licence number, class, expiry, fleet or vehicle details | identity, licence, vehicle |

Use `/api/v1/mobile/{role}/onboarding`. Start with POST `/session`. GET `/application`, then PUT `/application` with action, version, kind and details. Use `/email/send` and `/email/check` or the phone equivalents as advertised. Save before POST `/documents` with version, kind and file. Carry forward every new version. On conflict reload and explain changed fields.

JPEG, PNG and PDF are limited to 1 MiB each in the reviewed contract. Replacing a document kind overwrites its file. Changing the application kind clears prior documents, so warn before switching. During review lock editing. Use synthetic files during testing. Production needs scanning, retention, deletion and reviewer access policies. The pilot phone channel can target a configured QA number. Verify routing before launch.

## Acceptance evidence

Use one identity with two grants, a second with none and a privileged account. Prove independent logout, restart, reset invalidation, application-only isolation, document ownership and denial after revocation. Test typing `1234567890@example.com` without premature phone errors. Test a nine-digit number on blur. Confirm the reset message and a redacted receipt from the intended mailbox.

[Authentication](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-auth-backend.md) · [Recovery](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-recovery.md) · [Grants](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-app-grants.md) · [Onboarding](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-onboarding.md) · [Identity rollout](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-identity-rollout.md)
