# P0.1 · Customer upload destination and credential isolation

[Handbook](README.md) · 31 December 2026 (CAT) · `feature/mobile-staging-api`

## Finding and scope

The audit reproduced a Customer upload vulnerability: an upload intent could supply an arbitrary absolute URL, and the mobile API client could attach the portal bearer and CSRF credentials to that destination when `requiresPortalAuth` was true or missing. P0.1 removes that trust. No screen, route, visual design or operator app was changed; the affected adapter also covers shipment evidence, support attachments and profile photographs. P0.2 and other UX/financial work are separate.

Reviewed Customer baseline [601c137](https://github.com/georgemunganga/new-world-cargo-mobile/commit/601c137eeba8f65360d4ea5e75aae799df70868c) and the latest Laravel mobile backend [de11588](https://github.com/Newworldcargo/Cargo-Mangr/tree/de11588fc75a6f8b74be97c3a6d57ef46c7c1dcf) on `feature/mobile-onboarding`. Laravel issues a portal upload intent or a presigned object-storage intent, then finalizes the file by ID. The portal disk defaults to S3 in source; the actual deployed bucket origin is not established by the repository. No backend code, live records, storage credentials or deployment settings were changed.

## Transfer contract

| Intent | Result |
| --- | --- |
| `requiresPortalAuth: true` | HTTPS and exact configured portal origin, with the exact `/api/v1/files/{fileId}/content` path and no query or fragment; authenticate with the current portal session. |
| Missing auth flag, matching portal endpoint | Legacy portal intent is accepted under the same exact checks. |
| Missing flag or false, approved external HTTPS storage | Unauthenticated PUT using the original signed URL, `credentials: omit`, approved content/checksum/provider signing headers only. |
| False, same portal origin | Raw PUT; no portal bearer, cookies, CSRF or mobile-client header. |
| True, external origin (even allowlisted) | Reject before PUT. |
| Unknown origin, unsafe URL/header, mismatched file ID, redirect | Reject; do not follow redirects or call complete after an unsuccessful transfer. |

Only the release-controlled, environment-specific allowlist can approve storage origins; the server-provided intent cannot add an origin. Exact scheme, host and port are checked. No wildcard, hostname suffix, embedded credentials, query, fragment or path is allowed in an origin entry. Invalid/missing values fail closed for external storage. Laravel S3 singleton header arrays are supported. A signed Host header must match the validated destination and is left to the transport; conflicting or duplicate values and credential headers are rejected. The exact signed URL and MIME header are preserved.

The shared API client now checks the configured origin before obtaining default credentials, avoids inheriting the portal session at alternate public API bases, and redacts query strings and provider error messages from debug logs. Web/Node rejects redirects with Fetch redirect-error mode; Android and iOS use the existing Expo SDK 54 explicit fetch transport. The native wrapper passes the redirect/credential options and uses exact file bytes when a Blob MIME would replace an explicitly signed Content-Type. Source review of [Expo SDK 54 fetch](https://github.com/expo/expo/tree/sdk-54/packages/expo/src/winter/fetch) and native Android/iOS implementations verified the redirect policy; native device execution remains required. No new npm dependency or native module was added.

## Deployment prerequisite — do not promote until verified

The deployment owner must establish the **actual HTTPS origin(s)** returned by a synthetic authenticated upload intent in each environment. Record only the origin and auth flag; never copy signed query strings, bearer tokens, cookies or object keys into logs/tickets.

- Staging/preview/development: set `EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS` in the Customer EAS preview/staging configuration and the GitHub Actions repository variable of the same name.
- Production: independently set `EXPO_PUBLIC_PRODUCTION_UPLOAD_ORIGINS` in the Customer EAS production environment. Staging cannot inherit that value. Do not include production storage in staging.
- Use comma-separated exact origins only. If Laravel has been verified to relay every upload same-origin, explicitly use that environment's portal origin (e.g. `https://staging.newworldcargo.com` for staging) to satisfy the QA publish gate; the portal origin is already allowed by the runtime policy. For presigned storage, specify the verified bucket endpoint(s), not a broad provider domain.
- GitHub QA OTA and the `node test-device.cjs --publish-staging` fallback now run the validation script before publishing. The script checks configuration shape and explicit presence, not whether a real bucket is operational. Keep EAS preview and Actions variables consistent. Direct EAS CLI and production release paths must follow the same documented approval and rehearsal; do not bypass the gate.

## Regression evidence and remaining acceptance

Offline Customer test harness: **264 passed across 39 test files**, including **91 new P0.1 cases** (upload/API/security, environment isolation, mocked native transport and QA release guard). The previous 173 selected Customer tests still pass. Focused strict TypeScript checking of the modified service modules passed with local native declarations. The scratch copy did not contain all native dependencies, app/assets or the legacy server router; the unrelated `tests/auth.logout.test.ts` could not collect and was excluded, as in the previous mobile regression baseline. Full hosted quality/release audit, physical devices, and actual deployed backend/storage compatibility are not verified by this run.

Before OTA promotion, use synthetic files only on the approved staging network:

1. Verify the configured origins against the actual backend contract; configure release variables and run the full hosted audit.
2. On compatible Android and iOS builds, sign in and upload a profile photo, shipment evidence and a support attachment. Test the expected portal or presigned route; confirm upload and completion exactly once. Check normal sign-in, refresh and API functionality.
3. Reject a malicious origin and HTTP downgrade, external auth=true, malformed headers, and same/cross-origin redirects before sending the file or credentials to a redirected host. Use a controlled test service only.
4. Exercise retry, network loss, expired upload, invalid MIME/oversize, and ensure UI errors and logs contain no signed query or credentials.
5. Record bundle/channel/runtime and exact backend revision; verify the OTA manifest and installation independently.

**Status:** source fix and offline regression evidence; release remains conditional on verified deployment configuration and device/hosted acceptance. This is not an OTA or production deployment claim.
