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
| Receipts and invoice details | Readable dates, scrollable receipt, clear download errors. Avoid using the invoice number as a shipment number on the receipt or in a charge review. | Download a real test PDF, verify its reference and check offline failure. Verify dispute attribution against an invoice with a distinct shipment code. |
| Notifications and permissions | Left back action. Separate device registration from preferences. Hide unavailable biometric entry. | Verify denied, unregistered and registered push states on a disposable account. Confirm a notification opens the correct order without exposing another account. |
| Support | Preserve order-specific help, requests and payment help. Deduplicate repeated address parts in the shared stop label. | Reopen a test conversation and verify attachments, failed-send recovery and correct order identity before sending a new message. |
| About and legal | Remove internal product wording and preserve the preview disclaimer. | Obtain final policy approval before release. Review documents with large text and screen reader enabled. |

## Boundaries of the device pass

Opened Home, Support, Notifications, notification settings, Permissions, Account, profile, Saved Places, Recipients, Payment Methods, Bills, Wallet, Receipts and a paid receipt. Observations span QA builds during the pass. An open screen does not prove its write or recovery paths.

Sign-in, registration, verification, recovery, disabled-account, session expiry, deletion and payment completion require a separate controlled session. Retest Google sign-in, password recovery, expired links, declined payments, slow connections and relaunch recovery before production. Do not use a real customer's account for destructive testing.
