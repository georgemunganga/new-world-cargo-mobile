# Customer app reuse audit

2 January 2027 | Android customer app | Backend contract reviewed through 1ba4e79

## What a customer should see

Choose the surface first, then the service, then the actions and data available on the order. A route on screen is never evidence of dispatch. A pending booking and its eventual shipment should feel like one order.

| Service | Booking and price | Map | After confirmation |
| --- | --- | --- | --- |
| Local Delivery | Zambia contacts, route and vehicle price in ZMW | Road route and editable pickup. A quiet pulse can mark a waiting pickup. | Show the expanding search only during confirmed search. Replace it with the assigned operator when location is available. |
| City-to-City | Domestic route, international contacts allowed. Size, weight and fragile handling inform review. Require a current price before submission. | Road route between cities. Label city-centre estimates as overviews. | Follow assignment, collection, transit, arrival and handover as reported. A pending booking alone does not imply a driver search. |
| International Imports | Supplier contact, office, freight method and collection or delivery. Show a USD estimate when available and explain when a quote is needed. | Focus the selected office. Show an international overview, without local courier controls. | Warehouse instructions and actual carrier events. Do not infer a last-mile assignment from the destination. |
| Custom Request | Keep categories, flexible contacts, stops and instructions. Allow review without a known price. | Use an overview for a simple overseas pair. Preserve waypoints on multi-stop routes. | Keep the Custom Request label, review guidance and support reference. No automatic local pickup action. |

## Shared components and boundaries

- Home uses DeliverySnapshot for one active order. Show the reference alone if neither endpoint is available. With two orders use rows, then link to Current Orders for more. Shipments uses ShipmentCard and shipment-history for the combined list. Reuse shipmentServiceLabels and the order identity across rows, detail and tracking.
- CustomerMap owns mapBehaviour in src/domain/delivery-map.ts. A snapshot has no controls. Preview and snapshot never automatically request GPS or show a driver. Explicit pickers can request location except on imports. Only active domestic tracking accepts dispatch overlays. Service selection and price eligibility remain server decisions. The custom overseas rectangle is a drawing hint only.
- NativeMapSurface owns camera, route, operator marker and reduced motion. LocalLocationPicker owns pin placement, recentering and permissions. OriginOfficeMap owns office selection and camera focus. Keep these separate interactions. Share pin styling, inset handling, retry messaging and accessibility checks across them.
- LocalOrderEditor and LanePlanner have different fields. Keep the common map drawer, sheet gestures, Poppins headings, rounded controls, loading states and safe-area spacing in BookingMapDrawerFrame, useLocalRouteSheet and DeliverySheet where applicable. CargoItemsForm, ParcelFields and BookingConfirmation cover shared parcel and review steps. Recalculate estimates when inputs change. Keep vehicle-specific pricing separate from the reviewed quote.
- LocalWaitingMap is the private domestic tracking sheet. Public tracking and other services use a route preview. Keep payment, cancellation and handover actions conditional on the authenticated contract. Support should receive the shipment reference. A proof download must use actual evidence. Show no invented signature, recipient, date or history when events are absent.

## Changes in this pass

Home now uses the same map policy as booking and tracking. A preliminary pulse is separate from dispatch search. Custom requests survive conversion into UI shipments. The delivered card uses the real document export and removes sample proof details. Empty API histories stay empty, and terminal detail screens omit the ETA.

## Native observations

On the TECNO, a pending City-to-City booking showed the road route, two endpoints, a bold service heading and waiting instructions without a false rider search. An import returned only one mappable area. A single point now uses the labelled map and explains which endpoint is missing. When neither point is known, generic tracking keeps navigation and status visible without a default map. The test account had no matching Custom Request shipment. Approximate previews now prefer a recognised city over a province or country, including when the city name is shorter. Guangdong alone uses the provincial capital for framing. An overview cannot verify the location of an office or parcel.

## Remaining release checks

| Priority | Reproduce | Acceptance criteria |
| --- | --- | --- |
| P0 | Follow an authorised, paid City-to-City test shipment through assignment, pickup, transit, arrival and receipt with the operator apps. | Verify each handoff against the server. Reopen from Home and Shipments at each stage. No duplicate order, stale driver after reassignment or dispatch after closure. Automatic matching currently targets Local Delivery. Verify the city assignment path separately. |
| P0 | Open the same order privately, by public link, offline and after location consent expires. | No private operator location, contact or handover code in public responses. Hide unavailable or expired positions. Restore progress on reconnect without resubmitting. |
| P1 | Load records with missing service, absent coordinates, one endpoint and an approximate city pair. | Remove any backend default that mislabels unknown services as Local Delivery. Frame only known points, mark approximation and keep status and support usable when tiles fail. |
| P1 | Reopen a custom cross-border request with three stops and an import with home delivery. | Return ordered, permissioned coordinates before drawing individual legs. Today custom instructions can be text and exact authenticated route points cover domestic services. Do not imply an overseas driving route or a last-mile courier. |
| P1 | Edit weight, route, office or vehicle after pricing, then retry on a slow connection. | Clear outdated totals. Show the new server currency and amount before confirmation. For unavailable City-to-City prices offer retry. Only show quote fallback where supported. |
| P2 | Drag each sheet on a small device, enlarge text, disable motion and background the app during tracking. | All actions remain reachable. Camera respects the sheet and user pans. No repeated directions calls for unchanged coordinates or background animation. Check unused TrackingRouteMap before removing it. |

The matrix describes intended behaviour. The release checks require separate evidence. Automated policy coverage is in tests/map-behaviour.test.ts. A pending-order device check cannot validate an actual handoff.
