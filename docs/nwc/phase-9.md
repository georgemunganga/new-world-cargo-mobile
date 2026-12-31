# Phase 9 · Delivery conversations and dispatch support

[Milestones](milestones.md) · [Backend contract at d39528f](https://github.com/Newworldcargo/Cargo-Mangr/blob/d39528f01ce1b55418818f64276ae8be529c7428/docs/mobile-conversations.md)

The backend groups these routes under Phase 7. This mobile milestone adds services in Customer, Agent and Driver. Confirm the mobile_conversations and mobile_message_reads migrations and pilot gate on the target environment. Screens, notification presentation and device acceptance remain with the UI team.

## Audience and boundaries

One assignment has one shared conversation. Show the Customer, Agent, Driver and authorized branch Dispatch audience before composing. Use role labels and plain text. No private recipient, attachments, automatic sends, GPS or payment data. Never put a message in analytics, notifications, persistent caches or logs. Route sensitive evidence through authorized support. Retention and key rotation require a backend decision before production.

Offers do not have threads. Replacements use a distinct assignment ID. Previous assignments can remain visible to authorized participants. Honor canSend and disable writing on closed work. Dispatch alone claims and resolves a review. Messages and support resolution cannot change custody, acknowledge an inbox event, confirm delivery, alter earnings or instruct the matching engine.

## UI integration

Create one service per active login and grant. The cancelled callback must return true once the account, token, branch or grant changes. Dispose the old instance and clear screen state on logout or loss of access.

- Customer native clients import customerConversations from src/infrastructure/laravel/customer-conversations.ts and await customerConversations(cancelled). The service pins the bearer session and reads the current CSRF token for writes.
- Agent and Driver call conversations(token, cancelled) from src/infrastructure/auth/staging-api.js. The app determines the role. Never supply a participant identity or grant in a message.

```ts
const page = await chat.list()
if (page.hasMore) await chat.list(page.nextBefore ?? undefined)
const thread = chat.thread(selectedAssignmentId)
let state = await thread.refresh()
while (state.hasMore && !cancelled()) state = await thread.refresh()
```

Use the returned pages to populate the list. Select a server assignment ID, never a shipment ID. List pages contain up to 25 items in descending order. History pages contain up to 50 messages in ascending order. Batch long catch-ups within the request budget. Coalesce foreground, reconnect and relay refreshes while an operation is in flight. Only a complete valid page advances the cursor. An unavailable body stays in history without text. Use thread.clear() when leaving a thread permanently and chat.dispose() at session end.

## Sending and recovery

- After explicit confirmation call thread.send("message", text) or thread.send("escalate", text). The limit is 500 Unicode characters. The partial filter rejects common contact, URL, credential and long number patterns. It cannot detect every sensitive detail.
- A successful POST returns a verified message. Refresh history afterwards to collect concurrent replies and the latest support review. A POST never advances the history cursor. thread.snapshot() returns copies of messages, support and pending retry state.
- If canRetry is true after uncertainty, offer thread.retry() to replay the same action, body and UUID in memory. Never create a replacement key on timeout. If the process dies, reload and reconcile with the user before composing again. No automatic outbox exists.
- On 401, 403 or 419 discard the session and restore authorization. A 404 invalidates that thread. A 409 or 422 requires refresh before another submission. Respect retryAt on 429. No automatic escalation or background retry.
- Show support.status, reviewBy, overdue and closureReceipt from the server. The default review interval is 30 minutes and is configurable. After the deadline another authorized dispatcher can claim the review. The apps must not infer a handoff from elapsed time. A new escalation requires active work and no open or claimed review.

## Private read status

The list returns unreadCount across all history pages for each assignment. Never compute it from a partial page. History includes unread and readAt for the current role and account. Older deployments without these fields cannot acknowledge messages through this service.

When messages are actually visible in the foreground, pass 1–50 distinct, incoming, readable and unread receipt UUIDs to thread.acknowledge(receipts). The service posts only those IDs to the assignment's /read route. It checks the assignment and complete returned set before updating the selected messages. No timestamp is invented. On uncertainty replay the same batch. Never acknowledge own messages, unreadable bodies or a whole cursor range. Keep these receipts separate from operator activity and customer notifications.

Refresh chat.list() on focus and reconnect. Use thread.refresh({restart:true}) once, then continue with ordinary refresh calls while hasMore is true. This replays server read times from cursor zero because read changes have no relay event or new message ID. On two devices verify a read persists for the same role, does not change another participant’s view and leaves concurrent arrivals unread. Dispatch prioritization and reassignment remain on the server.

## Acceptance and release

Run the delivery-conversations test suite in each repository. The local tests use mocked transports. Before rollout use three QA sessions and a separate dispatcher. Verify pagination across 50 messages, duplicate-free retry after a lost response, a sender account change, grant revocation, an unavailable body, a new assignment for the same shipment and read-only closure. Request dispatch help deliberately. Verify a second escalation conflicts, an overdue claim can transfer, and one resolution appears with the same receipt for every authorized participant. Check that resolving support leaves the physical incident unchanged.

Roll back the affected mobile commit independently. Do not remove server history or encryption keys.
