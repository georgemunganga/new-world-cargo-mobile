# New WorldCargo Mobile Screen Standards and Audit

## Quality gate for every screen

Every revised customer screen should keep a declared screen type, use shared safe-area and keyboard-aware layout, preserve the established information architecture and service boundary, make long content scroll and wrap, and provide a reachable primary action. Inputs need visible labels and near-field feedback. Interactive targets need accessible names/states and at least a 44-point target. Keep the shared draggable form drawer for create/update work and the confirmation dialog for destructive/consequential approvals.

| Criterion | New WorldCargo standard |
|---|---|
| Source of truth | The current `new-world-cargo-mobile` app is authoritative. Earlier Manus UI screens are selective inspiration only; do not replace intentional newer-app patterns without a clear user-approved reason. |
| Outer layout | Use shared `Screen` / `ScreenContainer`; keep standard customer gutters unless the map/media layout is intentionally full-bleed. |
| Overflow | Scroll long content; preserve safe-area clearance for floating navigation, keyboards, sheets, and persistent actions. |
| Forms | Keep all established fields, options, recovery routes, map/search/manual alternatives, and service-specific questions; use visible labels and truthful state copy. |
| Booking sheet | Keep the map behind the floating draggable sheet in route and follow-up booking steps. Preserve intermediate/resting and expanded-edit snaps, plus the Local Delivery compact, pin-adjustment, and editing heights. |
| Accessibility | Preserve text wrapping, screen-reader status, descriptive actions, 44-point targets, and semantic shipment/payment states. |
| Validation | Update `todo.md`, run TypeScript, deterministic tests, and lint; record physical-device and live-service checks separately. |

## Screen-by-screen audit register

| Customer area | Screen type | Current assessment | Remaining check |
|---|---|---|---|
| Startup and authentication | System / authentication | Session restoration and auth recovery routes remain present. Account recovery now hands off to the canonical OTP reset form; inline authentication errors and signed-in recovery are preserved. | Validate keyboard and recovery timing on a physical device; confirm service outcomes with the configured backend. |
| Home | Dashboard / content | **Aligned without removing useful content.** White-first compact hierarchy retains the wordmark/header, greeting, track action, unread-notification announcement, active-shipment route/status and a shorter map preview, all four destinations, shipment rows, Account and Notifications. The wider Local Delivery and navy Custom Request pairing remains intentional. | Review rendered density and text scaling on small/large phones. |
| Shipments | List / feed | Search, filters, status, route, loading/empty/error and detail navigation remain present; long names can wrap. | Review filter wrapping and long routes on device. |
| Booking routes and follow-up steps | Map / draggable sheet / wizard | **Preserved and repaired.** All four service workflows retain the map behind `BookingMapDrawerFrame`; their route and subsequent form steps retain drag/expand behavior. Local Delivery retains compact/intermediate/editing/pin-adjustment sheet heights, typed-address recovery, saved places and map/search routes. Import and Intercity map selections now enforce the existing Zambia restriction. Schedule exposes `later_today`; quote/cargo labels are truthful and explicit. | Test map gestures, snap points, keyboard, short viewport and provider failure on device. Verify real quote acceptance separately. |
| Cargo, contacts and review | Form / wizard / detail | Multiple cargo items, names, quantities, supporting documents, photos, contact entry, service-specific details, review/edit and confirmation remain intact. The shared map-backed sheet frame is retained after route entry. | Check text-scale, form validation and uploads on physical/native services. |
| Bills, invoices and wallet | List / detail / payment | **Status mapping corrected.** Paid, unpaid, overdue, cancelled, disputed, refunded and unfamiliar API states remain distinct. Only due statuses are counted as outstanding or offered eligible pay/reminder actions; paid receipt and resolution paths remain. | Confirm backend status vocabulary and real payment/document behavior with service teams; visual review on device. |
| Account and profile | Settings / form | Existing profile editing (name, phone, email, photo, password) remains. Account now visibly links to Security & Data, recovery and Returns history; device/data controls use the existing confirmation/integration paths. | Verify text scaling, drawer/keyboard use and service outcomes on device. |
| Notifications and support | List / preferences / detail | Notification unread/read and mark-all-read remain; Home unread status is announced. Preference footer has bottom safe-area clearance. Support case creation/detail/timeline remains. | Test screen-reader, small device and actual push/support services separately. |
| Live tracking and delivery/pickup | Map / detail / sheet | Shared semantic shipment colors include error states; pickup mutation failures are visible and retry-safe; live tracking again exposes delivery instructions as a local-only draft. Synthesized timelines and proof previews are clearly marked sample, not verified evidence. | Verify map overlay, pickup action feedback and system bars on device; check service-backed events/proof separately. |
| API diagnostics | Cross-cutting | Debug logging now uses allow-listed route categories and controlled status/error metadata, excluding full URL/query, identifiers, headers/bodies, PII and raw server text. | Continue operational security review when server telemetry/configuration is finalized. |

## Preservation contract

This pass is an alignment and repair of the existing app, not a new information architecture. It retains the current screens and workflows: Local Delivery, International Imports, City-to-City and Custom Request; the purpose-aware map/provider seams; the map-backed floating drawer and its snap states; draft, cargo, contact, schedule, review and confirmation paths; invoice/payment/receipt states; profile editing; account security/data, recovery, returns, preferences, support and tracking. No booking service, profile field, destination or integration boundary was removed.

The user's current app design is the source of truth. The compact Home map still previews the active route and opens the dedicated tracking view. Route screens and subsequent booking forms still share the map-backed drawer. Existing Home service-card emphasis remains rather than being made uniform.

## Validation and limits

- TypeScript: passed.
- Deterministic tests: **238 Vitest tests across 70 files passed**, plus **6 startup-regression tests passed**. The standard quality command was run with the repository's default production bundle ID explicitly set because the execution environment otherwise supplied a different `EXPO_PUBLIC_APP_ID` value.
- Lint: passed. Existing Node `MODULE_TYPELESS_PACKAGE_JSON` notices remain; no lint errors or warnings remain in source files after the unused booking import was removed.
- Prettier: passed for the Home preservation files.
- Web export: succeeded and emitted **82 static routes** after disabling Metro workspace-root discovery. The first attempt hit a Metro SHA-1 resolution error on generated NativeWind CSS; the retry produced the bundles but Expo printed a forced-exit shutdown warning. Treat it as a successful smoke build, not a physical-device certification.
- Physical iOS/Android accessibility, keyboard, gestures, map overlays and actual provider/API/payment/document behavior were not verified in this pass. The app must not be described as production- or device-verified on the basis of source checks alone.
