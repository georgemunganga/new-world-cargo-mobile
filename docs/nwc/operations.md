# OPS-01 · Dispatch, custody and proof

[Handbook](README.md) · [API calls](contracts.md) · [Pilot specification](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/docs/mobile-operations.md)

See [manual handover](manual-handover.md) for the default action sequence and [branch procedures](branch-operations.md) for exceptions.

## Pilot setup

Use three distinct authorized identities. For a passing test the Customer account owner receives the parcel personally. Use a second test where the recipient differs from the owner to expose the unresolved proof requirement. Staff review the booking, convert to a shipment, check the printed code and package rows, queue eligible dispatch and arrange the explicit `mobile:offer` operation. Use a standalone shipment with no cash obligation, flags, mission or consignment under the pilot rules. Do not represent this as automatic matching.

| State before | Authorized action | Result and physical responsibility |
| --- | --- | --- |
| agent_offer | Agent accepts while available | driver_offer. No collection yet. |
| driver_offer | Driver accepts while available | assigned. Agent can prepare collection. |
| assigned | Agent verifies label and chooses collect | collected. Agent holds the entire shipment. |
| collected | Agent verifies label and chooses release | handover. Agent remains responsible until acknowledgement. |
| handover | Driver verifies label and chooses receive | in_transit. Driver takes custody. |
| in_transit | Driver verifies label and chooses present | awaiting_customer. Keep proof pending. |
| awaiting_customer | Owning Customer confirms actual receipt | delivered. Retain the final receipt and refresh all three views. |

Both offers share expiry. Either decline ends that mobile offer and leaves web dispatch unchanged. Escalate expired or declined offers to dispatch. Never fabricate a replacement assignment.

## Workspace requirements

**Agent.** Separate available offers, accepted orders, stock in custody and handovers awaiting acknowledgement. Show the current branch, availability and last sync. Reveal only the relevant shipment contact after acceptance. Use typed parcel references first. A future camera shortcut must require the same deliberate confirmation. Keep release visible until Driver acknowledgement. No customer directory is needed.

**Driver.** Separate offers, trips, cargo and completed activity. Show dispatch order, package count and supplied weight. Preserve unknown values. Allow a deliberate stop selection. Show vehicle and contact details only within the authorized context. Display today's and weekly activity separately from eligible earnings. Before accepting larger loads the target flow needs capacity and vehicle fitness checks.

**Customer.** Show the booking, shipment, proof request and confirmation receipt as distinct events. Offer “I have received it” and a help path for a discrepancy. The pilot sends database notifications on presentation and confirmation. External SMS or push delivery needs separate evidence.

## Exceptions and decisions

- **Wrong or unreadable label.** Keep custody unchanged. Correct a mistyped reference or escalate an unreadable label. A scan success can verify the label only.
- **Damaged parcel, missing piece or refusal.** Stop transfer. Target incident record includes affected package IDs, custody holder, reason, evidence, timestamp and case owner. Require an authorized resolution before release. Partial receipts need a new contract.
- **No recipient or different recipient.** Never ask the sender to falsely confirm. Preserve pending state and contact dispatch. Product must choose delegated proof, retry and return procedures, including who pays for the extra leg. Driver self-confirmation remains forbidden.
- **Interrupted handover.** Reload both accounts, compare receipts and retain the last acknowledged holder. Escalate conflicting physical custody to a supervisor with both actors' references.
- **Reassignment.** Target supervisor flow records reason, prior holder, return or transfer receipt and replacement worker. Revoke old access, stop sharing and prevent duplicate compensation. A dispatch edit alone cannot evidence physical transfer.
- **Offline or unavailable.** Going unavailable prevents new acceptance. Current obligations remain visible. Never infer successful delivery from GPS, a phone call or a local scan.
