# Customer screen review

2 January 2027 | NWC customer Android QA | Physical TECNO over USB

Scope covers screens around the booking journey. See [map and tracking audit](customer-ui-reuse-audit.md) for shipment and dispatch checks. The device was already signed in. No profile, permission, address, payment or support changes were submitted.

## Findings and acceptance criteria

| Area | What changed or was retained | Check before release |
| --- | --- | --- |
| Home | Service-specific icons on active orders. Show the payment shortcut only for a positive unpaid count. Keep support separate. | With no unpaid bills, support remains accessible above the floating navigation. With unpaid bills, count matches Bills after refresh. |
| Account and profile | Keep the avatar and name. Use short menu labels with accessibility hints. Place deletion after everyday tasks. | On large text, scroll to the last action. Opening profile and returning must preserve edits only on explicit save. |
| Saved places | Search rows show place name and address. Reserve yellow for Save. Show the selected address, change action and map. | Search, change a result quickly, select on map and cancel. A stale response must not replace a later pin. Test a failed write with a disposable account and verify inputs remain. |
| Recipients | Separate name, phone and address. The contact picker fills the name and phone. Legacy duplicate numbers are hidden in the address. Support older address-first records. | Save a test recipient, reopen, edit, then select in Local Delivery. Confirm the correct number appears once and address text never becomes the phone. |
| Bills and wallet | Separate currency totals, use wallet currency independently, remove redundant headings and unavailable top-ups. Format transaction dates. | With USD and ZMW dues, verify two totals. Unavailable currency should prompt inspection of individual invoices. Confirm no wallet top-up when the API cannot accept it. |
| Payment methods | Show masked saved numbers where available. Only offer payment selection from checkout. Ask to replace incomplete saved records. | Try a valid and a legacy record. Confirm return to payment with the selected payer. No automatic charge. |
| Receipts and invoice details | Readable dates, scrollable receipt, clear download errors. Avoid using the invoice number as a shipment number on the receipt or in a charge review. | Download a real test receipt, verify its reference and check offline failure. Verify dispute attribution against an invoice with a distinct shipment code. |
| Notifications and permissions | Left back action. Separate device registration from preferences. Hide unavailable biometric entry. | Verify denied, unregistered and registered push states on a disposable account. Confirm a notification opens the correct order without exposing another account. |
| Support | Preserve order-specific help, requests and payment help. Deduplicate repeated address parts in the shared stop label. | Reopen a test conversation and verify attachments, failed-send recovery and correct order identity before sending a new message. |
| About and legal | Remove internal product wording and preserve the preview disclaimer. | Obtain final policy approval before release. Review documents with large text and screen reader enabled. |

## Boundaries of the device pass

Opened Home, Support, Notifications, notification settings, Permissions, Account, profile, Saved Places, Recipients, Payment Methods, Bills, Wallet, Receipts and a paid receipt. Observations span QA builds during the pass. An open screen does not prove its write or recovery paths.

Sign-in, registration, verification, recovery, disabled-account, session expiry, deletion and payment completion require a separate controlled session. Retest Google sign-in, password recovery, expired links, declined payments, slow connections and relaunch recovery before production. Do not use a real customer's account for destructive testing.

## Control checks after the first pass

| Screen or action | Evidence | Still to exercise |
| --- | --- | --- |
| Profile photo | TECNO opened the native photo picker, resized a rectangular test image with the circular crop, returned the adjusted preview, discarded it and showed the original initials. Temporary image removed. | Take a picture on camera and save with a disposable customer. Relaunch and confirm the same photo on Home, Account and Edit Profile. Test offline retry and a second customer's isolation. |
| Profile upload | Laravel tests created an upload intent, uploaded image bytes, completed the upload, updated the profile, fetched the profile again and compared the protected download with the original bytes. Mobile tests cover authenticated loading, invalid responses, cancellation and size limits. | Confirm deployed API and the signed build together. No live profile mutation in this pass. |
| Name, phone and email | Code checks changes before enabling Save. Unchanged legacy numbers no longer block name edits. Email is read-only because profile patch does not change sign-in email. | Save valid changes and verify account details after relaunch. Confirm the old number no longer appears after a real phone change. |
| Password | Opened and dismissed on TECNO. Found clipped password guidance and separated it from the input. | On a disposable login, try a wrong current password and then a valid change. Confirm error recovery and reauthentication. |
| Support | From About, opened Support, bill question and order selection. Verified disabled empty submit, back, all, active, cancelled and empty completed filters on device. | Controlled messaging, attachment retry and responses across roles. |
| Legal | Opened Legal and Privacy on TECNO. The index marks documents as awaiting approval while individual documents show effective dates. | Reconcile status and approved dates before launch. Do not interpret opening a page as accepting legal terms. |
| Payment and notification setup | Reviewed the mobile API mapping, confirmed the test wallet currency and separated invoice and shipment codes. Saving enabled preferences re-registers the current phone even if a different device is registered. | Confirm delivery on two devices and after switching accounts. Verify checkout, status recovery, replacement and reversed bills in staging. |
| Other routes | Reviewed route inventory including recovery, permission details, returns, pickup and tracking entry points. | Exercise signed-out, blocked and expired sessions, public tracking, scan denial, a returnable shipment and a scheduled pickup. These remain separate release checks. |

## Shipment payment checks

The app uses the existing Laravel collector. The payment provider key, callback settings and settlement remain on the server. The server's mobile gateway check currently limits mobile collections to staging and testing. A configured provider by itself does not enable the production mobile route.

1. Use a customer-owned shipment with an issued, fully unpaid ZMW invoice. Open tracking and order details. Compare the displayed balance to GET /api/v1/shipments/{id}/payments. No payment prompt should appear on opening either screen.
2. Use Review & pay. Check the invoice number and amount, choose the network and enter a mobile money number. The app verifies the current checkout before submitting. Confirm that only an explicit customer action sends POST /api/v1/payments/intents. A booking awaiting conversion must never use its booking number as an invoice ID.
3. Delay the provider response, close the app and reopen the shipment. Check payment status should recover the original request without a new collection. After confirmation compare the invoice and receipt, then return to tracking.
4. Repeat with an amount change, a missing method, a partial balance and USD. No full mobile debit should be initiated. A quote alone must never be charged. Prepare invoice is separate from paying and is only offered when the shipment API permits it.
5. Repeat on another account, a cancelled order, a public tracking link and a receipt for a different shipment. Confirm the customer can only read their own payment data and that one invoice never silently falls back to another.

The mobile payment tests and isolated Laravel tests simulate provider responses. No funds were collected during this review.
