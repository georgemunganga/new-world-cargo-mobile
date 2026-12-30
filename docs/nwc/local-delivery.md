# LD-01 · Local parcel booking

[Handbook](README.md) · [Handover](operations.md)

[Phase 2B implementation and test status](phase-2b.md) supersedes the pre-implementation observations below.

## First test journey

A sender in Lusaka books one small parcel from Manda Hill to EastPark Mall for another person. Use configured service zones and test identities. Verify the specific entrance, recipient telephone and delivery instructions. Stop at a confirmed booking reference for booking-only testing. Proceed with a staff-created offer for the full pilot.

**UX target.** Use the speed and clarity of Yango and Uber as interaction benchmarks. Retain NWC colors, navigation, map, bottom sheet and reusable feedback. Show one primary action at a time. Keep price and the next step visible. Preserve completed fields when editing a prior step.

| Step | Customer interaction and exit condition | Finding or gap to test |
| --- | --- | --- |
| 1 · Start | Select Local delivery. Request location only when using current position. Offer manual search, saved addresses and map pin. | Reviewed route flow depends on device location. Denying permission can block booking for someone else. |
| 2 · Route | Confirm pickup and destination independently. Show address, landmark, pin and route preview. Validate distinct locations inside one supported service area. | Device city and address labels can misclassify locations. Reject identical pins and use server coverage. Offer intercity when applicable. |
| 3 · Load | Describe contents and quantity. Ask size, weight and special handling only where needed. Explain prohibited goods and vehicle limits. Allow optional photos where supported. | Current quote precedes parcel entry. Structured weight, dimensions, fragile status and declared value need a product and API decision. |
| 4 · Vehicle | Compare eligible scooter, small van and cargo van options with capacity, total in ZMW and available time estimate. | Refresh price when a price input changes. Label manual review clearly. Hide technical quote source and fallback strings. |
| 5 · Contacts | Prefill sender, allow another sender, capture recipient name and reachable phone, entrance and notes. Validate on blur and submit. | Test local and +260 forms, incomplete numbers and repeated zero digits. Do not silently use the sender as recipient. |
| 6 · Time | Choose earliest or scheduled pickup in Lusaka time. Confirm exact day and window. | Device past-time checks cannot reserve capacity. Require server confirmation for a promised slot. |
| 7 · Review | Edit route, contacts, contents, timing, payer and supported payment method. Show fees, discounts, total and quote validity. | Show old and new totals after repricing and require acceptance. Block unavailable methods and unsupported combinations. |
| 8 · Submit | Lock repeat taps. Show pending, then booking reference with copy, share and status actions. | Current in-flight guard cannot reconcile a lost response across restarts. Preserve draft ID and recover state before resubmitting. |
| 9 · Track | Show request received, staff review and shipment once linked. Explain delays and provide support. | Show driver details only after authorized assignment. A request may await conversion. |

## Write and recovery sequence

1. POST `/bookings/quote` under `/api/v1`. Respect configured pricing and signed quote validation where enabled. If serviceability or pricing is unresolved, show the permitted manual review path or a retry. Never display a fabricated price or ETA.
2. POST `/shipment-drafts`. Persist the returned ID for this account. Target retries use GET and PUT `/shipment-drafts/{id}` on that draft. Retain only necessary fields and clear abandoned personal data.
3. POST `/shipment-drafts/{id}/submit`. On timeout recover the draft and booking relationship before allowing another creation. Proposed server guarantee is one booking per submitted draft and a stable response for the same submission key. A different payload under that key must conflict.
4. Refresh `/bookings` and follow the linked shipment only after conversion. Never treat a paid invoice as proof of delivery. Do not show an unavailable tracking link as a successful dispatch.

## Definition of done

Run the journey with GPS allowed, denied and inaccurate, a sender outside the city, missing map results, overlapping pins, unsupported zone, invalid contact, expired quote, changed price, past slot, slow upload, lost network after submit, double tap and app restart. Each case must preserve valid inputs, explain recovery and produce at most one booking. Record time to quote, time to reference, abandoned step and duplicate count without raw addresses. Establish the first baseline before defining speed targets.

[Pricing settings](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/Modules/Cargo/Services/MobilePricingSettings.php) · [Coverage](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/Modules/CustomerPortalApi/Services/BookingServiceArea.php) · [Quote controller](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/Modules/CustomerPortalApi/Http/Controllers/Api/V1/MobileBookingQuoteController.php) · [Draft controller](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/Modules/CustomerPortalApi/Http/Controllers/Api/V1/DraftQuoteController.php)
