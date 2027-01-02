# Customer booking audit | 2 January 2027

Customer UAT branch integration/uat-stabilisation. TECNO Android QA package com.nwcargo.app.preview.qa.local. Initial review walkthrough on 671fcea. Changes in a994d12. Backend input and replay tests on 51bb915 from integration/nwc-production-access. No deployment parity check, live order, courier dispatch, payment or message was performed.

## TECNO walkthrough

The first pass used the existing booking screens and direct internal links to open planners between services. Mobile data stayed on. Each row ends before the final submission action.

| Flow | Path checked | Result on 671fcea |
| --- | --- | --- |
| Local Delivery | Lusaka head office to Manda Hill, bike, documents, two Zambian contacts, immediate pickup | K85.14 on both the route and review. Pay when invoiced. Confirm delivery request enabled. |
| City-to-City | Lusaka head office to Kitwe office, branch collection, books, national sender and international receiver | Reached Request a quote. Validation moved the phone field when an incomplete form was edited. |
| International Imports | Guangzhou search, China branch selection, Lusaka branch collection, air freight, books, UK receiver and no supplier | Origin map zoomed in. Reached Request a USD quote. No payable amount shown. |
| Custom Request | Special cargo, branch pickup, street destination, books and national contact | Reached Submit request without requiring an estimate. Duplicate locality text on pickup. |

The displayed local estimate is an observation for that route and time. It does not establish the configured tariff. Check staging deployment and pricing settings before interpreting quote-only results.

## Follow-up on a994d12

Installed the signed ARM64 build and verified the installed APK digest. Repeated City-to-City via the planner link, Lusaka to Kitwe collection. All four fields stayed visible after typing and closing the keyboard. The review opened with the route at the top. Editing the cargo from one book to two returned to review with the updated count and both contacts intact. Stopped at Request a quote. The other three initial walkthroughs predate the review changes. Six startup checks also passed.

## Changes and regression checks

- Keep the contact sheet stable while entering names and numbers. Show a validation summary on Done if needed.
- Remove redundant ticket headings on review. Keep actual receipt references. Deduplicate comma-separated locality fragments in Custom Request.
- Expire the local estimate on the route and review screens. Require a fresh review before confirmation.
- Lock editing, repeated submission, Android Back and swipe-back during submission. Restore controls on error. Release the screen on navigation to the receipt.
- TypeScript passed. Vitest passed 667 tests. A separate simulated React hook exercise covered all four flows for double taps, Back handling, unlock after failure, retry and duplicate prevention after success. For the three priced flows it also covered expiry and re-review.
- PHP input validation passed 62 cases using the customer fixture. The database-free submission replay passed 107 assertions. Matching selection and consent passed 40 assertions with stubs. Custody and payment policy scripts passed 83 and 60 assertions respectively. These are not live database or settlement tests.

## Outstanding UAT and acceptance criteria

| Priority | Scope | Acceptance criteria |
| --- | --- | --- |
| P0 | Deployment and test data | Confirm the staging revision includes 51bb915 or equivalent. Record configured pricing switches, isolated accounts, driver and agent availability, and payment sandbox before an end-to-end run. |
| P0 | Submission, receipt and recovery | For each service submit one authorized test order. Interrupt one response, reopen and recover the same reference. Confirm one booking, one receipt, correct owner, no duplicate charge, and working links from Home, Current orders and history. |
| P0 | Local dispatch | An eligible driver or agent sees the offer. Decline or timeout permits reassignment. Acceptance ends searching. Verify pickup, location updates, handoff, evidence, completion and cancellation with the same reference across all apps. |
| P0 | Finance | Compare the displayed estimate with the configured rate, expiry and invoice. Check manual and advance pricing, USD imports, one successful sandbox payment, failure and safe retry. No payment action before an invoice for a manual request. |
| P1 | Alternate booking paths | Repeat through review and handoff for scheduled local orders, geofence edges, same-city delegation, door delivery, sea freight, import onward delivery, attachments and denied permissions. Confirm edits invalidate affected prices. |
| P1 | Multi-stop | The current flow hands off to a custom quote. Verify the ordered addresses on the operational request. Automatic multi-stop fares, per-stop assignment and completion are outside this implementation. |

Next Greenwebb QA baselines are Driver 334b2fd and Agent ea6dc64. Both were current on their UAT branches at audit time. Their production pilot settings restrict writes. Use QA builds for acceptance and custody testing.
