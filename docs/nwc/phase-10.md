# Phase 10 · Foreground conversation sync

[Milestones](milestones.md) · [Conversation service](phase-9.md) · [Server contract](https://github.com/Newworldcargo/Cargo-Mangr/blob/d39528f01ce1b55418818f64276ae8be529c7428/docs/mobile-conversations.md)

MSG-01 connects the Phase 9 conversation service to the existing foreground refresh path. The backend review found no new routes after d39528f. Confirm the two conversation migrations and the mobile pilot gate before device acceptance.

## Screen integration

Use a single Phase 9 chat instance for the current login and grant. When opening the conversation list, pass null as the assignment ID. For a selected conversation pass its numeric assignment ID. Never substitute a shipment ID.

```ts
const view = chat.watch(assignmentId, onUpdate, onFailure)
// Optional manual refresh
view.refresh()
// On leaving this view
view.stop()
// On logout or a grant change
chat.dispose()
```

- Opening a watch starts an authenticated read and replaces the previous watch for that session. onUpdate receives inbox and history. The inbox is the latest list page. Page older assignments separately with chat.list(nextBefore). History is null for list-only mode. A selected assignment can be older than the first page.
- Replace the visible state only from the active watch. Show progress while history.hasMore is true. Preserve loaded messages across temporary network failures. Clear displayed data and restore authorization for 401, 403 or 419. A 404 ends the watch for an inaccessible thread. onFailure receives status when available and retryAt in epoch milliseconds for throttling.
- AppState stops scheduled work while inactive. Returning to active schedules a server replay. view.resume() also requests a replay. Stop the watch on navigation away even when the app stays active. Clear any UI-owned copies on logout. Stopping a watch suppresses late results and leaves the authenticated service available until disposed.
- Keep using deliberate Phase 9 send, retry, escalation and acknowledge operations. A successful write requests a fresh snapshot. Never count an incoming hint as a read. A pending send requires its own explicit retry.

## Transport and recovery

The existing relay emits a local refresh flag on connection, an authorized refresh publication or the existing fallback poll. Only the flag reaches watchers. Location events stay on the location path. The service creates no new socket and sends no data through the relay.

The watch fetches the current inbox and at most three 50-message pages per pass. Further pages continue after the cooldown. One pass runs at a time, with at least three seconds between passes. A burst queues one follow-up. A reconnect flag survives ordinary hints. A failed page does not advance the cursor. The next hint can continue from the last valid page. Respect the server's Retry-After seconds on 429.

On reconnect or foreground resume replay from zero to obtain private read status. A changed unread count for the same latest message on the current list page also requests replay. Private reads have no socket broadcast. Cross-device status therefore converges on refresh. Older assignments outside the first page may require resume. The server decides review status, deadlines and eligibility.

## Verification and rollback

Run tests/conversation-sync.test.ts in Customer and tests/conversation-sync.test.js in each operator app. Simulated tests exercise 500 hints, private read changes, background transitions, selection changes, pagination, interrupted history, rate limits, revoked access and socket routing.

On QA devices send one authorized message using the existing actions. Observe a single copy on the other two devices. Put one app in the background, mark a displayed message read on another device with the same grant, then resume. Confirm the server count and per-message read state. Interrupt a multi-page sync and revoke a grant during a read. Verify no stale display, duplicate write, unexpected location access or notification acknowledgement.

Revert the affected mobile commit to restore manual Phase 9 refresh. No server migration, UI, dispatch policy, matching, billing or custody change is included.
