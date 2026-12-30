# Phase 2C · Foreground tracking and operational updates

[Handbook](README.md) · [Local delivery prerequisites](phase-2b.md) · [Milestones](milestones.md)

The mobile clients implement the foreground path for staffed local pickups and deliveries. Test against an enabled environment before rollout. The reviewed backend is [Cargo-Mangr d9198c5d](https://github.com/Newworldcargo/Cargo-Mangr/tree/d9198c5d2a964cc135ff1618dc7b9f1231b72826). Deployment, live GPS accuracy and receipt of private socket signals remain unverified.

## Rehearsal with three accounts

1. Start a whole-shipment booking with the owning Customer, an approved Agent and a separate approved Driver. Staff convert the booking and issue the offer. Use a test branch with no fee due.
2. Both workers accept. Agent selects **Select current stop** on an assigned collection. Check that another login cannot take over the selection. Selecting a stop does not enable GPS sharing.
3. The Customer opens tracking for this shipment. Refresh after selection if necessary. Choose **Request location once**. Check that the correct worker sees the requesting audience. Decline the first request. After the cooldown, request again and explicitly share once. Only a new foreground fix may be transmitted.
4. Agent chooses **Share live with customer** and confirms. Customer chooses **View live position**. Confirm that only the relevant map shows the marker and its age. A separate dispatch audience requires its own choice. Switching audiences requires stopping the current share.
5. Close the viewer and verify GPS uploads pause when demand ends. Select **Stop sharing**, then **End current stop**. Agent collection, handover and Driver receipt still require their normal physical confirmations.
6. Driver selects an in-transit stop. Repeat the viewing test. Change apps while a fix is pending, temporarily disable connectivity, restart and verify that no automatic sharing starts. Recheck delivery state after presenting the parcel. Only the owning Customer can confirm delivery.
7. Test expired grants, an unrelated customer, another assignment, GPS denied, low accuracy, late results, lost socket and a second device. Capture redacted pass or fail evidence. Do not include coordinates, private envelopes, tokens or raw payloads.

## Contracts and controls

| Area | Implementation and limits |
| --- | --- |
| Signals | POST /api/v1/mobile/{role}/realtime/token. React Native's WebSocket uses Centrifugo JSON connection and refresh frames with server subscriptions. Validate the exact API host, secure scheme and connection path. The REST bearer stays outside the socket. |
| Refresh | Coalesce refresh events, refetch role data, use jittered foreground REST fallback and renew the short-lived socket ticket. Customers refresh shipment, dashboard, booking and notification queries. Workers receive an in-app notice for new offers after the initial manifest. Background push is outside this implementation. |
| Selection | GET current-stop reconciles the selection. POST current-stop/start requires assignmentId and revision. POST current-stop/end uses the selected sessionId. Only Agent collect and Driver present legs qualify. A new stop needs a new opt-in. |
| One-time | Customer request → worker reply → matched opaque envelope → customer read. The customer wait ends after 45 seconds. One-time results expire by the earliest server deadline or 20 seconds after capture. No automatic replay. |
| Live sender | Explicit audience and foreground permission precede start. The sender renews when idle. It only reads GPS with active viewer demand and sends a sequence and original fix time. Coordinates must be finite, at most 100 metres estimated error and less than 20 seconds old. No offline position queue. |
| Live viewer | Only the visible, matched local shipment can watch. Renew viewer interest every 25 seconds. Fetch a snapshot on location.changed, mark stale after 30 seconds and remove the marker by the earlier of watch or position expiry. Unwatch on exit. A fresh selection is required after interruption. |
| Support | Worker support screens show branch contacts when supplied. Keep the existing dispatch message and Customer support flows. A share sheet cannot guarantee incident delivery or prove custody. No worker incident, escalation deadline or case-closure endpoint was identified in the reviewed operations routes. |

## Release requirements

Enable the correct private gateway, workers and live-location service. The reviewed backend ticket points at the pilot gateway. A different production API host must issue its own matching secure URL. Test the connection handshake, ticket rollover, backgrounding, status reconciliation and new-offer alert on actual phones. Retain normal parcel handling if sockets, maps or location are unavailable. No coordinates, session IDs or ticket values should be recorded in analytics or crash reports.

[Private events](https://github.com/Newworldcargo/Cargo-Mangr/blob/d9198c5d2a964cc135ff1618dc7b9f1231b72826/docs/mobile-realtime.md) · [Current stop](https://github.com/Newworldcargo/Cargo-Mangr/blob/d9198c5d2a964cc135ff1618dc7b9f1231b72826/docs/mobile-current-stop.md) · [Location leases](https://github.com/Newworldcargo/Cargo-Mangr/blob/d9198c5d2a964cc135ff1618dc7b9f1231b72826/docs/mobile-live-location.md)
