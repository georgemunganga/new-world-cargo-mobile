# NWC mobile product quality audit — page-by-page behavior and frontend foundations

**Date:** 31 December 2026 (CAT)  
**Branch:** `feature/mobile-staging-api` (all three apps)  
**Scope:** Customer, Agent and Driver; source-level behavior, validation, feedback, task flow, accessibility infrastructure and regression acceptance criteria. **Audit only. No application or UI implementation changes.** For the UI developer and backend/integration owner.

## 1. Evidence and limits

| App | Audited repository | Exact source commit |
|---|---|---|
| Customer | georgemunganga/new-world-cargo-mobile | `2648cd934ca18af8a5611699665c14110ed61a81` |
| Agent | Greenwebb/ncw-agents | `5150b6f7a2f2a93978c772e7586d630b024c9b13` |
| Driver | Greenwebb/nwc-driver | `832ee0e7c5b9642212afcfee973754c3f50ca120` |

Reviewed pinned source, route definitions, active app root, shared components, domain validators, data/state hooks, API adapters and existing integration documentation. Customer inventory: 77 Expo Router files, two layouts, 75 non-layout routes (four deliberately blocked developer routes, one redirect-only schedule route). Agent and Driver are state-driven rather than Expo Router page trees; inventory below follows their actual `src/app/App.js → StagingAccess → AccountDashboard` and reachable subflows. Legacy/demo workspaces are not the active root; their UI is not attributed to active releases.

**No emulator, physical handset, current screenshots, accessibility scanner, network shaping, production credentials or live transactions were available.** Visual hierarchy, contrast, clipping, actual gesture behavior, map/keyboard/camera performance, real accessibility and deployed OTA parity are **not verified**. This is a static behavioral review, not a visual sign-off or live end-to-end QA result. Pinned revisions may precede later UI work; rebase the findings against later commits. Existing backend regression results in `docs/nwc/backend-integration-audit.md` and `verification.md` are separate evidence and do not certify UX. No regression suite or deployment was run for this documentation-only audit. A small offline validator probe was executed (section 3).

Legend: **C** = source-confirmed gap or behavior; **R** = recommended refinement or risk inferred from source, not a reproduced runtime defect; **D** = device/interaction verification required. **P0** = release-blocking correctness/privacy/safety risk until fixed or disproved; **P1** = important usability/operational reliability; **P2** = refinement. Priorities are proposed, not claims of production incidents. All acceptance criteria below require test evidence; none should be marked passed on the basis of source review alone.

## 2. Executive findings and priority register

| ID | Scope | Priority / evidence | Finding and definition of done |
|---|---|---|---|
| UX-001 | Customer drafts | P0 C | `features/booking/state/booking-draft.tsx:150–155` restores sample addresses, cities, cargo and transport when payload unavailable. The same provider falls back to summary-only storage (:97–119, :122–129). Replace example-data fallback with an explicit unavailable/restore state; never infer real destinations or parcel details. Offline summary can identify a draft but cannot reconstruct it. Test missing, malformed and legacy payload for all four services, then reconnect and restore actual server draft. |
| UX-002 | Customer account changes | P0 R | Root providers persist above `SessionRoutes`; draft state initializes once and sender/consignee auto-fill only if undefined (`RootLayout.tsx`, `booking-draft.tsx:72–96`). Auth clears stored booking drafts, but in-memory state and delayed summary writes must also be isolated. Test account A creates partial draft, signs out, B signs in, and vice versa during in-flight reload; B must never see A's contacts, destinations, attachments, prices or stale summaries. Scope or remount providers and cancel old writes; retain only allowed user-scoped storage. |
| UX-003 | Customer final review | P1 C | `custom/review-screen.tsx:47–76` only disables submit while submitting; placeholders can remain. `domain/booking/service-booking.ts:14–50` import/intercity readiness checks nonempty phones/cargo category rather than all step validators. `import/consignee-screen.tsx:43–47,129–136` optional email has no format validation. Use shared schemas for entry, edit, restore, review and submit, with readable field-specific errors and a link to correct step; invalid drafts never start a live submission. Backend remains authoritative. |
| UX-004 | All authentication/contact forms | P1 C | All three identifier validators accept any ten digits (including all zeros) yet reject formatted local and +260 numbers, whereas Customer's contact/registration rules differ. See probe in section 3. Normalize consistently with backend-approved account/mobile policies, validate before requests, allow normal paste and country-specific formats, and retain precise feedback. |
| UX-005 | Agent/Driver loading | P1 C | Actual `AccountDashboard.js` shows unknown metrics as dashes and `AssignmentList.js:149–end` shows textual loading/reconnect; `OperatorWallet.js` uses text loading. Agent legacy `OrderSkeleton` is not the active dashboard implementation. Customer already has reusable skeletons. Implement consistent first-load skeleton, refresh, empty, failed, unauthorized, offline and stale states per section; never indicate zero assignments/balance while unknown. |
| UX-006 | Agent/Driver continuity | P1 C/R | `use-work-dashboard.js:14–45` clears state on offline/background and errors; `AssignmentList` returns error instead of list. Clearing sensitive work on loss of valid grant is correct; avoid unnecessary full reload on transient network issues where same account/grant verified. Never enable writes from stale dispatch/custody state. Test slow, interrupted and recovered connection and role revocation. |
| UX-007 | Both scanners | P1 C | `ParcelReader.js` returns reference-only/awaiting verification; `AssignmentList.js:61–108` separately requires typed code. Offer contextual authorized assignment lookup/prefill from scan, with verify step; ambiguous/unknown/duplicate/other-custodian code never mutates custody. Keep manual fallback, torch/camera permission and clear outcome. |
| UX-008 | Driver trips / Agent handover | P1 C | Driver `AccountDashboard.js:285–311` combines offers and trips, with Home entry points to same screen; cargo includes handover. Agent :268–298 handover and parcels share the same custodian filter. Differentiate available, active, next stop, pending transfer and owned manifest by backend state, not synthetic status. One most important action per task; explicit count and state reason. |
| UX-009 | Agent/Driver notification usefulness | P1 C | `AccountDashboard.js:96–131` (Driver :104–139) displays activity/action text and local events; live root does not connect the exported `readActivity` to notification receipts. Make unread/action-needed count, shipment/assignment detail link, chronological timeline and server read receipt after display. Do not conflate local scans with delivered dispatch notices. |
| UX-010 | Customer draft delete / operator recovery | P1 C/R | `booking-draft.tsx:129–133` optimistically removes draft and swallows backend delete errors. Recovery panels on both dashboards surface unconfirmed work; preserve their safety logic. Draft delete must have pending/success/failure+retry and restore item on failure; recovery must show affected task, durable attempt status and explicit verification (no silent auto-retry). |
| UX-011 | All long lists | P1 R | Operator `AccountDashboard` wraps content in ScrollView; `AssignmentList` maps all filtered items with key incorporating revision; Customer also has scrolling/mapped lists (e.g. notifications). Profile real loads before tuning; virtualize/paginate potentially unbounded lists and preserve in-progress reference input across unrelated refreshes (invalidate if relevant revision changes). |
| UX-012 | Driver safety / location | P1 R/D | Driver location/selected-stop components already gate updates and cleanup; validate freshness, accuracy, privacy, low-battery, background/resume, lost GPS and external routing. Interaction must be safe when parked; do not infer permission to background-track or automatically mark arrival/delivery. |
| UX-013 | All accessibility | P1 R/D | Customer shared touch targets, input errors and reduced-motion skeletons are a good foundation. Audit semantic roles, labels, accessible focus after errors/dialogs, non-color cues, text scaling, contrast, minimum touch areas, dark mode and keyboard avoidance on actual Android/iOS. Do not infer compliance from component names. |
| UX-014 | All operational messages | P1 R | Existing shared dispatch messaging requires confirmation, handles rate limits and hides private data when inactive. Make entry point context-aware per shipment/assignment, unread state meaningful, draft/send/retry/uncertain-delivery states clear. Preserve explicit sharing scope and authorization, never auto-send duplicate messages. |
| UX-015 | Operator support & earnings | P1 C/R | Support screen displays numbers and prepares generic system share; wallet/float is buried in Performance. Provide directly callable verified contact and copy fallback, clear "not sent until you send" state, context/consent, and discoverable float/commissions screen. No fake incident ticket, balance or successful debit. |
| UX-016 | Customer simulator / demo guard | P1 C/D | `bootstrap/RootLayout.tsx` explicitly sets `Stack.Protected guard={false}` for payment simulator and three dev routes. **Not a confirmed exposure.** Keep guard and regression-test direct deep link in release build. Likewise do not bring AgentWorkspace/DriverWorkspace demo UI into live access route. |
| UX-017 | All onboarding and recovery | P1 R | Align OTP expiry/resend with authoritative server times; persistent focus/field errors, autofill, password show/hide, correct messages, unknown-account privacy, resuming after external SMS/email/provider prompt. Customer reset button enables mismatched confirmation and only rejects via toast on press; show inline before submit. |
| UX-018 | All content simplification | P2 R/D | Reduce repeated equal-weight cards, jargon and informational blocks. Contextual number/status/next action first; details and rare actions progressively disclosed. Preserve functionality/permissions and verify with real users. Not a redesign of another app. |

## 3. Executed synthetic validator cases

Offline Node v24 loaded Customer `src/domain/auth/auth-flow.ts` and both operator `src/domain/auth/identifier.js` from pinned code; used only synthetic strings, no API calls or real account login. All three produced identical identifier results:

| Input | Actual result on all three | Proposed target (confirm policy/backend first) |
|---|---|---|
| `0971234567` | Accepted | Accept and normalize |
| `+260971234567` | Rejected | Accept equivalent canonical representation |
| `097 123 4567` | Rejected | Accept ordinary formatting/paste |
| `0000000000` | Accepted | Reject impossible/placeholder number |
| `1234567890` | Accepted | Reject if not valid for supported account numbering policy |
| `name@example.com` | Accepted | Accept syntactically valid address |
| `name@invalid` | Rejected | Reject |
| `name..x@example.com` | Rejected | Reject |

Customer `isValidInternationalMobile` also accepts `+260971234567` and `+999999999999` but rejects `+27123456789` and `+8613800138000` because it enforces exactly twelve digits after +; optional supplier validator accepts all four syntactically. These are structural tests, not real national numbering allocations or proof a number/email exists. If registration is Zambia-only, label it explicitly and use Zambian mobile rules; if international is supported, validate allowed territories with appropriate metadata. Final ownership and account eligibility remain server-side. Do not extend permitted regions just for frontend convenience.

## 4. Customer route-by-route register

All route names correspond to `src/app/<route>.tsx`; evidence comes from matching `src/features/{auth,home,account,booking,billing,tracking,support}/screens/...-screen.tsx` unless shared path is given. Each row lists a concrete behavior to verify or improve, not a claim that every suggested refinement is missing. Links/route params into owned data must be authorized by server; tracking may intentionally expose limited public tracking only per supported backend contract.

| Route | Pri / evidence | Observed behavior or audit concern; acceptance criterion |
|---|---|---|
| index | P1 C/D | Entry redirects during restore; launch to correct destination on cold start, warm resume and auth expiry; no protected-page flash or lost permitted deep link. |
| startup | P1 C/D | Restore/offline/maintenance/update branches exist; bounded wait and actionable retry; required update can't be bypassed; normal startup not delayed unnecessarily by fixed splash timer. |
| auth/welcome | P2 R/D | Make sign in and registration paths obvious, no unnecessary permission gate; back/resume returns intended state. |
| auth/phone | P1 C | Identifier validator rejects formatted numbers, accepts impossible ten-digit values; implement UX-004; keep password masked and preserve identifier on recoverable error. |
| auth/register | P1 C/D | Email, phone, name, city, password and restored draft checks exist; phone rules inconsistent (UX-004). Inline errors, password guidance, duplicate account/weak password handling, no password persistence. |
| auth/verify | P1 R/D | OTP/resend countdown exists; verify correct/wrong/expired/pasted code, duplicate taps, relaunch, authoritative resend times and accessibility. |
| auth/forgot-password | P1 C | Confirm mismatch only toast at submission; disable until same valid password, show localized inline error; code/resend and return to sign-in tested. |
| auth/permissions | P1 R/D | Requests multiple permissions; request only in context, distinguish denied/non-requestable, skip optional permission and settings recovery. No consent implied by navigation. |
| auth/session-expired | P1 D | Session-expired state; preserve only safe user-owned resume intent, clear sensitive content, reauthenticate without replaying mutations. |
| auth/account-disabled | P1 D | Disabled-account notice; clear next steps and support, no protected content or sensitive account disclosure. |
| (tabs)/index | P1 R/D | Home queries, refresh, active shipment/service links; prioritize active delivery/next action, independently load sections, distinguish unavailable from no shipments; contextual messages/unread. |
| (tabs)/send | P2 R/D | Service selection; explain local, city-to-city, imports, custom in outcome language (not internal logistics); show availability and resume existing draft. |
| (tabs)/shipments | P1 R/D | Shipment list supports refresh; verify active/completed filters, search, stable scrolling, empty and partial failure; large-history pagination. |
| (tabs)/bills | P1 C/D | List skeleton/error/empty branches; distinguish overdue/unpaid/pending/paid and amounts/currency, refresh preserves real invoices, no false outstanding balance. |
| (tabs)/account | P2 R/D | Account hub; prioritize profile, security, payment, saved addresses, preferences, support; discover sign-out; no confusing duplicated destinations. |
| account/profile | P1 R/D | Name/email/phone validation, photo upload; inline field rules, preview/size/cancel/retry, no silent unsaved change; show authoritative verification state after email change. |
| account/settings | P2 R/D | Settings wrapper; grouped choices and system theme, clear defaults, failure reverts optimistic toggles; settings persist by correct scope. |
| account/recipients | P1 R/D | Shared directory add/edit/remove; empty/duplicate/invalid phone and failed delete checks, confirmation, keyboard safe; no invalid contact reused at checkout. |
| account/saved-places | P1 R/D | Shared directory; verified address action and edit sheet; distinguish map pin from postal text; duplicate labels allowed only if clearly disambiguated, fail safely offline. |
| account/payment-methods | P1 C/D | Add guarded by fixed international mobile rule; align supported wallet format; only masked stored details, pending/error removal and no unintended charge. |
| account/recovery | P1 R/D | Reset email and password change flow; test current password, mismatched confirmation, invalid code, revoke stale sessions, inline errors without revealing account existence. |
| account/delete | P1 R/D | Deletion request state; explain request vs completed deletion, confirm irreversible intent, handle failures and pending status; access policy server-driven. |
| account/about | P2 D | About content; show actual app version/build channel, terms/support links, check offline and large text. |
| account/legal/index | P2 D | Legal document list; correct labels, navigation/back, applicable document versions and unavailable state. |
| account/legal/[document] | P2 C/D | Valid document ID checked; invalid/deep link shows recoverable not-found; readable scroll and verified external links. |
| address-search | P1 R/D | Results query begins at 3 chars, active cancellation; debounce, clear selection, no-result/manual address, stale response race, GPS denied and selected address consistency. |
| bookings/drafts | P0 C | UX-001/002/010: actual saved payload only, scoped to current owner; missing payload must not construct sample shipment; failed delete restores visible row, confirm deletion. |
| local-delivery/route | P1 R/D | Location resolution and route gating; clear pickup vs destination, switch/search/edit, same-place warning, map unavailable/manual fallback, quote invalidates on changed route. |
| local-delivery/parcel | P1 R/D | Cargo item completion gate; validate quantity/weight/dimensions units and eligible vehicle, attachments upload progress/failed retry and remove; limit matches backend. |
| local-delivery/contacts | P1 C/D | Required contact readiness and phone checks; normalize supported formats, sender/recipient clearly distinct, “me” editable, contact permission fallback. |
| local-delivery/schedule | P1 C | Redirects to review, not independent screen. Test old deep links and expose actual schedule controls in review; no silent schedule selection or skipped requirement. |
| local-delivery/review | P1 R/D | Details/quote readiness gates, quick edits; show full price and currency, schedule timezone, invalidated/expired price, changed fare reapproval, no accidental duplicate submission. |
| local-delivery/confirmation | P1 R/D | Shared confirmation/reset; only show success for server acknowledgment, copy tracking reference, store verified ID, back cannot resubmit; missing ID recover safely. |
| intercity/route | P1 R/D | City/route readiness gate; clarify branch optional and door delivery availability, handle same city and unserviceable routes, country policy. |
| intercity/cargo | P1 R/D | Shared cargo completion; validate service limits and package count, prohibited items guidance approved by business, unit and file errors. |
| intercity/contacts | P1 R/D | Contacts gating; display which contact handles each leg, normalize phone/address, no automatic stale account autofill. |
| intercity/fulfilment | P1 R/D | Collection vs door service choice; explain branch/direct fees and eligibility, change invalidates quote/address requirements, preserve valid contact data. |
| intercity/review | P1 C | isIntercityReady only checks field presence; reuse full normalized validators and cargo line checks on edits/restores; currency and price approval. |
| intercity/confirmation | P1 R/D | Shared success state; identify collection/delivery responsibilities and next action from server, do not promise unconfirmed schedule. |
| import/route | P1 R/D | Country/city/branch and location based route/method; show serviceable origin, destination/branch selection, search/loading/error, invalidate quote on changes. |
| import/method | P1 R/D | Separate method route as well as method in route flow; verify legacy links and selected method consistency, realistic business-approved service estimate. |
| import/cargo | P1 R/D | Shared cargo gate; actual required weights/volume/document formats by mode, no hidden incomplete line, failed file upload recoverable. |
| import/consignee | P1 C | Optional supplier email not validated; optional international phone rule and receiver local rule distinct. Reject malformed nonempty email inline, validate contact ownership and preserve valid fields. |
| import/review | P1 C | isImportReady checks required field presence (including origin branch) but not full phone/email/cargo validation; final shared schema, stale quote and USD/ZMW display explicit. |
| import/confirmation | P1 R/D | Server-confirmed request/booking distinction, documents/next steps and verified reference; do not imply customs clearance nor guaranteed arrival. |
| custom/route | P1 R/D | isRouteComplete checks fields exist; require trimmed valid addresses and clear manual route fallback; mark custom route for tailored quote, not guaranteed coverage. |
| custom/details | P1 R/D | Request type and complete cargo checked; explain required inputs per type, attachments and free-text boundaries; not every request should need irrelevant fields. |
| custom/review | P1 C | UX-003: submit enabled without verifying full draft; show missing sections with direct edit, validate again on submission; no inferred pricing/pay now. |
| custom/confirmation | P1 R/D | Request acknowledgment versus shipment confirmed; use verified request reference and actual next step; avoid promised quote response time without backend/business SLA. |
| bills/[invoiceId] | P1 D | Null invoice branch; distinguish loading/error/not found/unauthorized; show correct amount, currency, line items and receipt if paid; deep links do not reveal another customer's invoice. |
| bills/payment | P1 R/D | Existing payment attempt lookup and unconfirmed protection present; verify retry only after definitive failure, unknown attempt check, amount/number review, device reopen/path changes. |
| bills/payment-status | P1 C/D | Pending/delayed recheck on foreground, delayed copy says do not pay again; verify no duplicate collection on provider return and success only server-authoritative; status scoped to selected attempt across relaunch/deep link. |
| bills/receipt | P1 C/D | Invoice must be paid; test no receipt when unverified, real reference/date/amount, share redaction and invalid selection; do not synthesize financial record. |
| bills/receipts | P1 R/D | Receipt history; loading/empty/failure, chronological/filter/pagination and correct invoice link, unavailable offline record never shown as newly paid. |
| bills/wallet | P1 C/D | Loading/error branch; separate confirmed balance from unavailable/historical, statement currency and timestamps; preserve read-only rules and reconcile after refresh. |
| bills/deposit | P1 C/D | Live billing actions guard deposits; preserve capability guard and explain why unavailable, don't advertise unsupported deposit. If enabled in future test bounds, fees and pending reconciliation. |
| bills/payment-states | P1 C/D | Developer simulator explicitly protected with false guard; verify blocked in release direct link, no mutation or fake receipt. |
| notifications | P1 R/D | Customer ListSkeleton, error retry, empty exist; chronological grouping, read/unread semantics and deep-link to authorized target, manual refresh, expired item explanation. |
| notifications/preferences | P1 R/D | Loading, save/disabled states; user-visible delivery-channel and OS permission distinctions, preserve pending vs stored status, rollback on failed save. |
| orders/[shipmentId] | P1 C/D | Loading/error/not-found distinction exists; stage-aware next action and help, refresh after transition, redacted unavailable order. |
| shipments/[shipmentId] | P1 C/D | Status/error handling, active shipment branch; customer-readable timeline, verified ETA vs unknown, one primary task, cancellation/return eligibility from server. |
| shipments/[shipmentId]/manage | P1 R/D | Cancelling guard and loading/error distinction; confirm consequence, reject stale eligibility, recover uncertain result, update all related views. |
| pickups/[shipmentId] | P1 R/D | Reschedule/cancel/help approvals; validate slot and timezone, expired slot, failed action, confirmed vs requested status, no duplicate cancellation. |
| returns/index | P1 R/D | Return overview; distinguish not eligible, available and existing return, loading/empty/error; explain business constraints without fake status. |
| returns/[shipmentId] | P1 R/D | Eligibility and submit/confirmed branches; require valid reason and evidence only when needed, status from real return ID, duplicate/report recovery. |
| tracking/index | P1 R/D | Reference/search/scan entry; paste/trim case per contract, clear accepted formats, recent searches scoped and privacy-friendly. |
| tracking/result | P1 C/D | Fetches supplied code, supports refresh found result; invalid/not found/offline separate and retry, response race when code changes. |
| tracking/scan | P1 R/D | Manual reference and scanner fallback; duplicate scan guard, permission decline, flashlight and manual entry, no camera active off-screen; lookup only, no mutation. |
| tracking/[shipmentId] | P1 C/D | Skeleton/not found/error and refresh; status/locations/timestamps real and privacy-scoped; stale/unknown ETA, offline and GPS gaps explicitly labeled. |
| support | P1 R/D | Request description min 10 chars, submit busy guard; describe issue context/category, evidence progress and retry, confirmed ticket ID/status, no misleading send success. |
| permissions/index | P2 R/D | Permission hub; distinguish OS permission vs app preference; use plain purpose and permission status, optional features still usable. |
| permissions/[permission] | P1 C/D | Permission ID validated; denied/setting actions; make blocked/revoked state and returning from OS settings recover automatically. |
| dev/app-states | P1 C/D | Protected false in release; keep synthetic state previews unreachable by customers, exercise states in QA harness. |
| dev/device-review | P1 C/D | Protected false; use authorized QA-only review, not release screen; no hidden private info in screenshot exports. |
| dev/theme-lab | P1 C/D | Protected false; QA only; use it to verify dark mode, scale, reduced motion and status colors. |

Layouts covered separately: root `bootstrap/RootLayout.tsx` (provider lifecycle, splash, route protection) and tab layout (auth redirect, selected tab, system back, focus and safe areas). Test protected routes directly while logged out, allowed public routes and developer route denial in release.

## 5. Agent and Driver reachable account/access pages

Both share `features/auth/StagingAccess.js`, `ApplicationFlow.js`, `features/onboarding/{Intro,PermissionScreen}.js`, settings and live AccountDashboard. Rows marked Both apply independently and must be tested on each binary, not counted as one passed cross-app test.

| Page/subflow | App | Pri / evidence | Behavior / acceptance |
|---|---|---|---|
| Loading / restore | Both | P1 C/D | StartupSplash and access resume; no account UI before authorized grant, bounded wait, retry/offline, no role leakage; measure startup on lower-end phone. |
| Intro | Both | P2 R/D | Explain specific Agent or Driver responsibilities, clear next/back/skip, progress and no repeated consent on every launch. |
| Permissions (onboarding) | Both | P1 R/D | Contextual rationale, precise denied/blocked state, allow skip unless critical to task, resolve permission later; no unnecessary background sharing. |
| Sign in | Both | P1 C | Same ten-digit identifier gate; UX-004. Input autofill, show password, inline validation, busy and server errors, no duplicate login. |
| Forgot password | Both | P1 C/D | Identifier gate reused; verify request delay, rate limiting, non-enumerating copy, back preserving safe identifier, never reveal account existence. |
| Reset password | Both | P1 R/D | Six-digit input, password and confirm controls, cooldown; paste/autofill, code expiry, inline mismatch, pending/disconnected and retry; clear passwords on exit. |
| Access retry / disabled / denied | Both | P1 C/D | Session validation, failed access and retry flows; show why access unavailable without exposing privileged data; no handling work on expired/invalid grant. |
| Application sign-in / start | Both | P1 R/D | ApplicationFlow login state; clear distinction account vs application, input rules, resume correct role, no duplicate application. |
| Application details | Both | P1 R/D | Field validation helpers; normalize phone/email, document/vehicle fields per role, error focus, save/continue only valid, lost connection preserves safe draft. |
| Application review | Both | P1 R/D | Review step, change details without losing other fields, show submitted information/consents, avoid default or incorrect role-specific data. |
| Application OTP / verify | Both | P1 R/D | Six-digit field and controls in review; test wrong/expired/resend, paste, network failure, server confirmation, replay prevention. |
| Application status | Both | P1 R/D | Source has status/reload; distinguish submitted, review waiting, changes required, approved/rejected based on server responses; no fabricated approvals. |
| Profile | Both | P2 R/D | Live AccountDashboard shows identity/role and links; show verified identity, branch/vehicle as authoritative, no unauthorized editing, clear account/profile recovery. |
| Settings / appearance | Both | P2 R/D | In StagingAccess account settings; test system/light/dark, persistence, accessibility and cancel/retry where saved remotely. |
| Settings / permissions | Both | P1 R/D | PermissionScreen reachable in settings; actual hardware permission changes, returning from OS settings, location/camera recovery. |
| Settings / update | Both | P1 R/D | UpdateCard; status for check/download/failed/incompatible/restart, distinguish binary vs OTA, no restart during pending custody/payment. |
| Sign out | Both | P1 R/D | Explicit action guarded by access flow; clear work, wallet, local activity, messages and secrets; cancel pending tasks safely; sign back into different account. |

## 6. Agent page-by-page workspace

Sources are `features/home/AccountDashboard.js` and listed component files within `features/home/`. The active app does not mount legacy AgentWorkspace; avoid counting demo-only screens as delivered features.

| Page/subflow | Pri / evidence | Behavior / acceptance |
|---|---|---|
| Home | P1 C | Dashes for unknown stats, links to incoming/active work and service controls. Put availability and relevant next assignment first; skeleton, error retry and clear no-work state. |
| Availability toggle | P1 R/D | Confirmation and disabled on unknown revision already exist. Distinguish offline/not available vs pending update, rollback to server state on conflict; never accept without fresh eligibility. |
| Available (offers) | P1 C | AssignmentList filter item.offer. Make expiry, pickup area, workload, float fee and verified commission prominent; offer awaiting/expired/reassigned, decline secondary, explain disabled actions without false eligibility. |
| My orders (active) | P1 C | Filter !offer. Ordered next stop/action with statuses, pending reconciliation, complete/exception segregated; large-list virtualization; preserve input across unrelated refresh. |
| Assignment/current stop | P1 R/D | use-service-stop chooses eligible stop; make route and stop context explicit, confirm start/stop sharing and permissions, GPS unavailable, cannot act wrong parcel. |
| Parcel custody / verify / action | P1 C | AssignmentList expects typed printed reference and piece count; integrate safe scanner prefill. Show expected vs checked pieces, mismatched/duplicate code, confirmation and durable uncertain outcome. |
| Truck handover | P1 C | Currently same custodian filter as Parcels. Distinguish eligible truck offer/confirmed recipient, awaiting acceptance vs transfer complete, pending and rejected; no handover solely from scan. |
| Parcels (manifest) | P1 C | Same custodian filter. Show actually held parcels separately from handover in flight, expected piece count and search/filter; authorization and state must remain fresh. |
| Scan parcel | P1 C | ParcelReader reference-only result; link to authorized task lookup, handle nonmatching/other-custodian label and manual mode. Camera exits on back, no automatic custody. |
| Notifications | P1 C | Recent activity + device-local events, no connected read receipt in active root. Separate action needed, dispatch updates, local activity; timestamp/retry/unread and authorized contextual detail. |
| Performance | P2 R/D | Server stats and activity; define time period/units and data freshness, no inferred earnings; make wallet discoverable on its own terms. |
| Float and earnings (wallet) | P1 C/R | OperatorWallet shows checking state, limits, confirmations and statement; inline amount/phone validation with backend bounds, clear pending/held/review vs available, reconcile rather than duplicate payments. |
| Operations support | P1 C | Verified contact shown when available and generic share prepares message. Direct call/copy and consent to share only relevant task; clearly not submitted until sent; offline contact fallback. |
| Report problem / return to branch | P1 R/D | AssignmentList reportable issues/tender + confirmation; plain language reason, relevant authorized evidence, safe return-handover state, case status/owner and hold; cannot bypass review. |
| Recovery panel | P1 R/D | Existing markers and explicit recovery; prioritize affected task; show last verification/time, checking/unknown/conflict/success, block duplicate action until resolved. |
| Dispatch messages | P1 R/D | DeliveryMessages confirmation, rate-limit, privacy behavior; discover per task, sender role/context, unread and history pagination, send status, no unauthorized cross-case or automatic resend. |

## 7. Driver page-by-page workspace

Actual `features/home/AccountDashboard.js` and current navigation components. Legacy DriverWorkspace/DriverScreens and demo proof/shift widgets are not treated as active standalone pages.

| Page/subflow | Pri / evidence | Behavior / acceptance |
|---|---|---|
| Home | P1 C/R | Location panel, availability, stats, incoming/active trip shortcuts; prioritize next safe stop, separate offers/active, use skeleton and protected read state. |
| Availability toggle | P1 R/D | Explicit confirm and known-revision guard; distinguish unavailable/offline/pending, rollback on denial, cannot accept ineligible task. |
| Trips / incoming offers | P1 C | Both forward to work view with assignments(() => true); differentiate incoming offers with expiry/terms/vehicle/load constraints from accepted trips. |
| Trips / active route | P1 C/R | Same work view. Group by trip/ordered backend stop sequence; show upcoming stop, exceptions, completed and remaining workload. Keep server authoritative, no fabricated route optimization. |
| Cargo / manifest | P1 C | Custodian driver OR handover status; distinguish pending load/transfer from physically accepted cargo, quantities and mismatch, search/pagination; no double-count. |
| Scan parcel | P1 C | Reference-only scanner; pass to authorized assignment verification, no automatic proof/custody; handle duplicate/invalid and manual option. |
| Delivery lookup | P1 R/D | Work view has manual lookup when active and explicitly connected, verifies assignment; scan/reference lookup should use authorized source and contextualize result, handle not found/unauthorized and stale verification. |
| Current stop | P1 R/D | Selection through use-service-stop and route controls. Show verified destination/stop, next required action, current/trip distinction; reselect on assignment change, no automatic arrival. |
| Selected route / driving navigation | P1 R/D | Drive.native, SelectedRoute/ExternalDirections/MapSurface; verify map degraded/manual directions, GPS accuracy and stale timestamp, minimal safe controls and audio/directions only when appropriate; no driving interaction requirement. |
| Your location | P1 R/D | DriverLocation uses explicit enable, foreground permission/watch and cleanup, GPS timeout. Add freshness/accuracy and explicit sharing status (device position is not necessarily customer-visible); test background/resume, permission revoked, no map tiles. |
| Load/handover/custody | P1 C/R | Action eligibility, typed reference and piece count; scan integration, expected recipient and batch mismatch, receiving vs held vs tendered. Confirmation and verified response before transition. |
| Delivery proof / exception | P1 R/D | AssignmentList actions/incident review from backend grant; distinguish proof required/already submitted/rejected/pending. Validate actual permitted evidence; do not imply signature/photo feature exists unless supported. Test wrong recipient, unavailable recipient, retry after uncertain response. |
| Notifications | P1 C | As Agent: meaningful server unread and action-needed alerts, local history distinct, contextual link restricted to valid role/assignment, no premature receipt. |
| Performance | P2 R/D | Real dashboard data/activity; daily period, units and freshness, no invented completed jobs or revenue. |
| Float and earnings | P1 C/R | OperatorWallet with purchase confirmation, limits, pending/review; amount/number inline, statement history paging, avoid repeated debit, visible complete-vs-pending. |
| Emergency support | P1 C/R | Verified contact values + system share, safe-driving warning already present; reachable only safely, verified emergency/dispatch call fallback, consent, never claim an SOS was sent. |
| Recovery panel | P1 R/D | Preserve unconfirmed action markers; dedicated affected stop, verify current state before retry, no stale or duplicated delivery/custody action. |
| Dispatch messages | P1 R/D | Contextual dispatch conversation with sharing/confirmation, rate limit, background privacy; clear read/send/retry states; no requirement to type while driving. |

## 8. Shared frontend architecture and behavioral standards

### 8.1 State pattern (per page and each independently fetched section)

| State | Required UX | Implementation / regression expectation |
|---|---|---|
| First load | Layout-matched skeleton, no misleading numeric zeros | Use Customer existing `shared/ui/skeleton.tsx` principles; shared operator skeleton/card/list/map/wallet primitives. Reduced-motion static fallback and one accessible loading announcement. |
| Refresh | Keep existing authorized content, small refresh indicator | Don't reset scroll, focus or typed data on incidental refetch; distinguish user-triggered refresh and background refresh. |
| Ready | Explicit primary action, meaningful status | Derived solely from authorized current backend state; unknown is not zero/done. |
| Empty | Explain no items; next action if available | Only after successful complete query; not used for 403, timeout, incomplete history or pending data. |
| Offline/stale | Last verified time and clear reconnect, safe read only if authorized | No stale write/custody/payment; don't retain sensitive data after sign-out/role change. Use scoped cache and invalidation. |
| Error | Human-readable reason and retry/alternative | Field error for validation, action error for mutation, section error for data fetch. Respect 429 cooldown; don't show raw stack/HTTP payload. |
| Pending mutation | Specific verb (e.g. checking transfer), guard duplicate tap | Stable idempotency/recovery tied to operation; confirm irreversible action and reconcile uncertainty; no optimistic financial/custody completion. |
| Success | Server-confirmed outcome and next step | Provide verified reference/receipt/status; update related screens; navigating back doesn't replay. |
| Unauthorized/expired | Clear data, explain access/re-auth | Cancel in-flight requests, cache keys scoped by account+role, never display another user's data. |

Customer uses shared skeleton primitives, touch targets, toast, mobile input, data providers and scoped React Query patterns. Reuse these design/architecture concepts, not necessarily the TS components in JS apps. Agent/Driver have runtime connectivity and query providers but actual dashboard is custom hooks; build a consistent state contract around existing authorization and recovery, not a replacement that weakens them. Do not add a superficial skeleton to every static page; reserve for asynchronous regions. Prefer a short quiet delay to avoid flicker, match content sizes, keep motion subtle, and avoid indefinite shimmer.

### 8.2 Fields and forms

- One shared domain schema per business object (auth identifier, contacts, address, booking line/cargo, schedule, OTP, amount, reference, documents). Validate trimmed/canonical values at entry, edit, restore and final mutation, server remains authoritative. Agree exact phone territory, allowed number formats and product limits with backend; country selector as needed. Normalize only if interpretation unambiguous. Never silently replace real user values.
- Field-level error below field on blur or submit, focus/scroll to first invalid field, clear error on corrected value, announce to screen reader. Explain disabled primary CTA; error summary for cross-field constraints. Optional means blank allowed, not malformed values allowed. Audit email, telephone, OTP, password, names, address, numeric bounds and precision, dates/times, file types/size, whitespace, paste, Unicode and maximum lengths. Do not impose arbitrary business constraints without agreement.
- Use correct keyboard, autofill/input purpose, autocorrect rules, safe return/next behavior, keyboard avoidance, large touch targets and password reveal. Don't block paste into password/OTP. Avoid invoking contact picker for unrelated authentication field.
- Retain valid input after errors and rotation/background where safe, no secrets in persistent drafts/logs, confirm discarding unsaved edits, show real progress for uploading files. Cancel old requests and prevent wrong state after account/route switch.

### 8.3 Simplicity / progressive disclosure

Design principle: **one obvious next action, with the complexity handled by state and services.** No imitation of a proprietary app UI. 
- Customer: start service → route/cargo/contact only as needed → review actual quote or tailored request → confirmation → tracking/payment when relevant. Home highlights active shipment/next action rather than equal emphasis for every feature. Inline edit summary, preserve valid data.
- Agent: availability → inspect eligible offer → accept → authorized pickup/scan/verify → custody → handover or exception. Home and assignment cards use the server-selected next action, grouped status, small amount of context; hide rare operations until needed without hiding risks or terms.
- Driver: availability → offer → manifest/verified load → current stop/navigation → evidence and delivery or exception → next verified stop. Avoid interacting while driving; map and next action should not compete. Route plan is real backend order, not invented optimization.
- Use plain language, real status not raw enum, time and currency with correct units; task-specific actions instead of generic retries; distinguish requested vs approved vs completed. Keep context in headers, show clear Back/Cancel; avoid bottom-sheet/keyboard traps.
- Instrument funnel (anonymized) and error/recovery events, time to complete task, repeated back, abandon, duplicate prevention, time to first useful content, loading durations. No contact/address/message payloads, secret tokens or sensitive location in analytics; agree retention and monitoring.

### 8.4 Accessibility, performance and native infrastructure

- Audit TalkBack and VoiceOver: semantic roles/states, focus order and modal focus return, field labels, actionable icons, announcement of scan/validation/loading, non-color status, dynamic font scale, contrast in both themes, hit targets (aim ≥48 dp Android/44 pt iOS subject to platform testing), screen safe areas, notched/small devices, keyboard covering CTA, reduced motion. Test; source-derived targets are not certification.
- Paginate/virtualize large lists, stable item IDs; preserve scroll & input; cancel redundant GPS, requests and camera subscriptions. Avoid full app splash for section refresh, throttle/debounce search and network activity, respect offline and 429. Use baseline measures (cold startup, screen-ready P50/P95, dropped frames, low RAM, network usage, battery) on low-end target devices and define agreed budgets before sign-off.
- Map/scan/media: no unreadable blank map, manual confirmed fallback, camera/torch permission and session cleanup, device-specific native availability. Show GPS timestamp/accuracy, last known vs current and sharing state; no background tracking without appropriate scope and consent. Validate compressed photos, file upload/cancel, retry without duplicates, and offline file lifecycle.
- OTA: version and channel visible in settings, migration-compatible storage, guard incompatible update, safe restart only after durable mutation recovery, release-only route denial. Record binary/runtime/OTA update IDs and deployed commit for each device test. Never equate a successful Git push or OTA publish with tested UX.

## 9. Device QA plan and sign-off

Use **approved staging accounts for each role**, synthetic customers/shipments, sandbox payments/float, and test printed references. Do not perform real dispatch, customer contact, money movement, or custody changes. Capture screenshots/video of each reachable route and states at agreed reference widths, with no real personal data. Review page screenshot and full flow, test one-handed use (stationary Driver), native OS settings/resume, keyboard and accessibility. Verify expected state via controlled test backend. No cosmetic sign-off until device evidence.

| Suite | Tests required before marking complete |
|---|---|
| A: Auth isolation | Fresh install, restore, logout A→B, invalid/expired/disabled access, deep links before login; protected developer routes blocked; no stale cache/draft/messages. |
| B: Inputs | Synthetic phone/email table; blank/optional/whitespace, malformed international number, OTP/password mismatch, cargo quantity/limits, price/currency, date, reference, invalid photo/file. Test keyboard, paste, autofill, inline feedback. |
| C: Customer four booking journeys | Start, edit, back, save draft, reopen, malformed/offline summary, quote loading/change/expiry, validation on review, interrupted submit, unique confirmed booking/ref. Correct route/cargo/contacts, no invented fields. |
| D: Customer post-booking | Tracking/scan/manual reference; shipment view, pickup change, cancellation, return, support, notifications, invoice payment pending/failed/unknown/confirmed and receipt; expired session/permissions. |
| E: Agent live job | Online/offline, offer expiry/eligibility, accept/decline, wrong/duplicate scan, piece mismatch, authorized collection, truck handover acknowledgment/rejection, dispatch issue/recovery, wallet attempted/held/pending, message status. |
| F: Driver live trip | Offer/accept, manifest and load, current stop, routed navigation with GPS loss/permissions, stop change, valid and wrong proof, failed handover/return, uncertain recovery, emergency support; no false location/promise. |
| G: State matrix | For each network-dependent page and section: first load, slow response, refresh, zero items, partial data, 400/401/403/404/409/422/429/5xx as relevant, timeouts, background/resume; retry must not duplicate mutation. |
| H: Native UI quality | Small Android, representative mid/low-end Android, supported iOS if applicable; light/dark, text scaling, screen reader, reduced motion, external links, keyboard, permission denial/revocation, 200+ mock list rows, poor network and repeated navigation. |
| I: Release | Install actual tested staging binary and OTA, capture versions/runtime and update IDs, verify latest branch ancestor; smoke all roles after OTA and record remaining findings. |

**Proposed sign-off:** P0 corrected/disproved with account/draft regression evidence; P1 acceptance tests completed or explicit documented risk acceptance by project owner; P2 backlog assigned. Each issue requires owner, screenshot/video for UI issues, exact test setup, expected/actual, commit and test/device evidence. UI developer owns interaction implementation; mobile integration owner owns shared validation, state/caching and adapter contracts in coordination with backend owner. Design acceptance belongs to project owner/QA. This audit is not another phase completion claim.

