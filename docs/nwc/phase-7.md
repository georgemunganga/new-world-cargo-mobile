# Phase 7 · Operational notifications and communication

[Milestones](milestones.md) · [Local exceptions](phase-5.md)

Reviewed [Cargo-Mangr a47e8af](https://github.com/Newworldcargo/Cargo-Mangr/tree/a47e8af4b815257e6a7b44fd685ff13a60156ae2) on 31 December 2026. This is a mobile data integration. Device acceptance and screen integration remain open. Paths below use the existing authenticated /api/v1 base.

## Customer

- GET /notifications returns the latest 100 records for the signed-in owner. Treat each success as a replacement snapshot. Count unread entries in that window only. Never infer delivery or payment from the count.
- NotificationResource supplies occurrence time, revision, shipment reference, category and unread flag. Keep the highest revision per ID. At equal revision a read record wins because the controller can set read_at without changing revision. Reject malformed snapshots and mixed owners. Use only safe shipment path segments or the existing bills destination.
- PATCH /notifications/{id}/read must return the requested ID as read. On a timeout or connection loss, one GET can confirm it. A missing row is inconclusive. POST /notifications/read-all covers the entire account including older rows. Never replay it automatically after uncertainty. Refresh before another deliberate attempt.
- Active notification queries request a fresh snapshot on focus and reconnect events delivered by the query runtime. On account changes clear the old query cache. Treat socket refresh hints as reasons to refetch. Never derive an alert from a socket payload.
- The existing preferences and push-token routes do not prove that an OS notification was sent. Verify registration, revocation, permission denial and physical device delivery separately.

## Agent and Driver

Pass the last activity object into the existing dashboard call. Discard it on logout or grant change. The loader checks dashboard identity and starts over on role, user or branch change. GET /mobile/{role}/activity?after=N returns grant-scoped receipts. Each refresh processes up to five pages of 50. If activity.more is true, continue from activity.after on the next refresh. On activityError retain the last complete page and refresh when connected. A denial or cancelled request rejects the load.

- activity.rows retains five history entries. activity.notifications holds up to 50 external notifications oldest first. Only server-flagged events from other actors qualify. Legacy history alone cannot create alerts.
- Agent offers start at agent_offer. Driver offers start when Agent accepts and the state changes to driver_offer. Confirm current eligibility and expiry from assignments before acting. An old event never authorizes an action.
- Collection, handover, presentation, confirmation, incident review, return and closure events use fixed copy. Follow an assignment ID back to authorized REST data. Keep addresses, customer details, GPS and incident evidence out of notification previews.
- Use acknowledge(currentActivity, displayedReceipts) from work-dashboard.js and retain the returned activity. It only changes those receipts. unreadCount is session-local within this window. Historical records can appear unread again after restart. Do not fire a burst of device alerts on initial catch-up.

## Communication handoff and backend gaps

Customer uses the existing support cases and evidence flow. Operators use dispatch incident reporting and configured branch contacts where available. A report receipt confirms intake only. Staff decisions arrive through activity. Do not silently send messages, escalate, match drivers or advance custody from notifications.

The reviewed routes lack operator read markers, a shared participant conversation API and a timed escalation contract. Backend owners should define per-grant acknowledgements, authorized participants, message IDs, redaction, escalation ownership, deadlines and closure receipts. Verify which booking and shipment events actually produce Customer notifications before promising coverage. Matching stays external. Customer refunds remain excluded.

## Acceptance and rollback

1. Use separate QA identities. Run offer, accept, collect, release, receive, present and confirm. Check each role sees only authorized history and its own actions do not increase its operator badge.
2. Disconnect after receipt intake. Reconnect, replay a page, try an invalid cursor and switch branch during refresh. Expect no duplicates, skipped pages or old branch data.
3. Report an incident and exercise staff resume or authorized return. Check the refreshed assignment before enabling any action.
4. Lose a Customer read response and compare two devices. Test expired credentials and a newly arrived notification after read-all. Never auto-retry the bulk operation.
5. Run Customer Vitest notification-sync and both operator Node operational-inbox and work-dashboard suites. These simulate API responses. Record device evidence separately. Roll back by reverting the mobile commit in each affected app. No data migration is required.
