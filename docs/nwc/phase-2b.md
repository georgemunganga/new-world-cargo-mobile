# Phase 2B · Local delivery implementation

[Handbook](README.md) · [Milestones](milestones.md) · [Manual procedure](manual-handover.md)

This is the implementation update for the three mobile branches. Earlier design chapters preserve the broader target. Backend review used [Cargo-Mangr d9198c5d](https://github.com/Newworldcargo/Cargo-Mangr/tree/d9198c5d2a964cc135ff1618dc7b9f1231b72826). The changes reuse existing layouts, controls, navigation and confirmation dialogs. Device acceptance remains open.

## Customer journey

1. Choose Local delivery. Without GPS, type a pickup or choose a saved address with city and coordinates. The pickup anchors the destination city. The route and review steps reject identical pins and cross-city pairs. The backend makes the final coverage decision. No location bypasses pricing.
2. Review the vehicle and current server price. Route changes discard the previous quote. The existing signed USD contract checks expiry, signature presence and matching request data. Edited parcel or schedule inputs must be repriced and reviewed. All-zero telephone contacts fail validation.
3. Submit the reviewed draft. The app retains only the pending server draft ID in account-scoped retry storage. It checks an existing draft before retry. An unchanged open draft can be resubmitted by ID. A missing or already processed draft stops the immediate retry and prompts the customer to check bookings. A changed payload starts a new draft. Attachment uploads and draft creation before an ID is returned can still repeat. Backend idempotency is needed for a cross-device guarantee.
4. Open a pending request from Home or the confirmation screen. A booking-prefixed ID resolves through GET /bookings/{id}. After staff conversion the app follows shipmentId to GET /shipments/{id}. A booking receipt is not dispatch authorization.
5. When the Driver presents the parcel, refresh Home. The owning Customer checks the printed code and all pieces, then explicitly confirms personal receipt. POST /mobile/customer/assignments/{id}/confirm sends received and the assignment revision using the existing CSRF-aware client. The returned assignment, action, receipt and delivered state must match. The app refreshes counts, shipment and notification data.
6. If anything is wrong, open the prefilled support request and describe the problem instead of confirming. Existing shipment management permits cancellation when the server advertises cancel. Use the existing return flow for eligible shipments. A pending booking without a converted shipment requires staff assistance for cancellation.

## Agent and Driver journey

All API paths are relative to /api/v1. Worker operations use /mobile/{role} and the current app's bearer. No background process automatically accepts work or approves a fee.

| Step | Interaction | Server evidence |
| --- | --- | --- |
| Availability | Use the existing switch on Home. Review any daily charge and expiry before confirming. Offline remains possible with a shortfall. | PUT /availability with available and revision. Check the acknowledged state and next revision. |
| Offer | Agent opens Available. Driver opens Trips. Pull down for current work. | GET /assignments?page=1 follows hasMore in dispatch order. Pre-acceptance details remain withheld. |
| Decision | Review offer expiry, estimated commission and float fee where supplied. Accept or decline. Both workers must accept in order. | POST /assignments/{id}/actions uses the server's allowed action and revision. A quoted acceptance fee carries termsId and feeMinor. Decline carries no fee confirmation. |
| Collection | Agent opens My orders, checks every piece and types the physical parcel code. | collect records Agent custody. Missing piece counts block physical actions. |
| Handover | Agent offers handover in Parcels. Driver checks the actual parcel and independently types the code in Trips or Cargo. | release keeps Agent custody until receive succeeds. |
| Delivery | Driver types the printed reference at the recipient and requests confirmation. | present leads to awaiting_customer. Only the owner can confirm. |

Every physical action uses the existing action endpoint. Camera access and a separate scan call are unnecessary. The app validates case-preserving reference format, disables repeated taps and checks the receipt, next revision, assignment and expected state before reporting success. A conflict or uncertain write triggers a fresh read. Reconcile the activity feed before retrying. Backgrounding clears the manifest. Do not transfer stock while the result is uncertain.

## Dispatch exceptions and remaining contracts

- Worker **Report a problem** prepares a message for a failed attempt, missing or damaged parcel, return or cancellation request. The worker must select the authorized dispatch contact. Sharing cannot file an incident, change custody or guarantee receipt by dispatch. A server incident endpoint, return-leg workflow and audited resolution are still needed.
- Staff must review, convert, queue and offer eligible shipments. No automatic driver matching or reassignment is assumed. Alternate recipient proof, direct pickup without an Agent and partial transfers remain outside the pilot.
- Customer quotes remain USD-only under the existing [release rule](https://github.com/georgemunganga/new-world-cargo-mobile/blob/db671d1f9c7e8ab39d659a28b70aecb8d9ca1079/docs/booking-pricing-and-camera-release.md). Operator float uses ZMW. Backend branch pricing may differ. Align pricing configuration and approve any conversion and commission basis before relying on percentage earnings. No exchange rate is inferred. No top-up or payout was executed by this change.
- Current-stop navigation and live sharing remain separate Phase 2C work. An address alone does not authorize navigation or tracking.

## Acceptance run

Use a designated test branch with three approved accounts and an unrelated customer. Use synthetic labels, complete package rows and exempt or zero-fee test terms. Never take payment during this rehearsal.

| Check | Expected outcome |
| --- | --- |
| GPS denied, remote sender, distinct Lusaka points | Manual route succeeds. A repeated pin or another city blocks continuation. |
| Reprice, submit twice, lose response | Verify one reviewed price, one submission in flight and recovery against the same open draft. |
| Confirm role isolation | No other operator's manifest, no destination on offers, no receipt action for an unrelated customer. |
| Decline and expire, then staff reissue | No automatic replacement. Old revision conflicts cause refresh. |
| Complete with camera denied | Verify collect, release, receive, present, confirm receipts across all three accounts. |
| Wrong code or missing piece | No local success. Retain custody and contact dispatch. |
| Unreachable recipient and cancellation | Test dispatch escalation, support case submission, permitted cancellation and an eligible customer return separately. Verify no false delivery. |
| Connectivity loss and revoked grant | Clear protected operations, reconcile after reconnect and verify only authorized work returns. |

Automated tests exercise the adapters with simulated records. A real dispatch rehearsal, fee policy sign-off and device evidence are still required.

## Operator build isolation

Agent and Driver use the pilot gateway only for an explicit EXPO_PUBLIC_NWC_DEVICE_TEST=1 build. Agent QA additionally requires EXPO_PUBLIC_API_BASE_URL in its device profile and OTA workflow. Its secure session key now includes the selected host. Existing Agent testers will need to sign in again. Driver preserves its QA session key. For other builds set EXPO_PUBLIC_API_BASE_URL to the approved HTTPS NWC origin with /api/v1. The client accepts only newworldcargo.com or api.newworldcargo.com for live traffic, with separate role and host storage. These are allowed hostnames, not evidence of production deployment. Unconfigured or invalid live builds block network access. Confirm the selected origin and enable the required server contracts before production distribution. No production server or environment settings were changed.
