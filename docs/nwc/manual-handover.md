# OPS-02 · Moving parcels without a scanner

[Handbook](README.md) · [Dispatch states](operations.md) · [Branch procedures](branch-operations.md)

**First release target.** Staff can finish a whole local delivery with camera access denied on every device. The physical parcel still needs a readable shipment code or barcode value. A future camera reader can fill the same field. Neither a camera nor the separate verification endpoint is a prerequisite for the action request.

## What the pilot already accepts

The [controller](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/app/Http/Controllers/Api/MobileOperationsController.php) and [Dispatch service](https://github.com/Newworldcargo/Cargo-Mangr/blob/6eaf7fb735a6dff9f330255fc37feb9977b61c25/Modules/Cargo/Services/Mobile/Dispatch.php) check the supplied reference during collect, release, receive and present. The backend calls this check scan even when someone types. The steps below specify the desired app experience. Device testing remains outstanding.

1. Open the accepted job from the signed-in worker's assignment list. Show the permitted action, route leg, expected pieces and last acknowledged holder. Never choose a job by searching the entire customer database.
2. Read the marking on the physical parcel. Type it in **Enter parcel code**. Preserve case and leading zeros. Do not prefill from the assignment, clipboard or a previous handover. Do not use the booking reference, phone number or assignment ID.
3. Compare the physical piece count, package condition and intended destination with the authorized task. If a count is unavailable, ask dispatch to resolve it. One shipment can have several package rows. One matching label cannot establish that all pieces arrived.
4. On blur or submit check the format. After trimming surrounding whitespace the value must match `^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$`. The server requires an exact match with the shipment code or barcode. Do not uppercase or guess. An optional POST to `/scan` verifies only the reference.
5. Display the physical consequence before the worker confirms. Send the current assignment ID, action, revision and entered reference. Lock duplicate taps. Show the committed receipt or a clear pending state. Clear the entry before the next transfer.
6. Refresh both affected views. The next worker independently reads the parcel. Never pass a worker's token or signed-in device to the next person.

## Counter-to-door sequence

| Physical event | Who acts and what the screen says | When to move on |
| --- | --- | --- |
| Customer brings the parcel to the point | Agent checks all pieces, enters the code and taps **Confirm collection**. | After the collection receipt, provide the reference to the sender and store all pieces together. |
| Assigned Driver arrives | Agent checks the assigned Driver against dispatch, enters the code again and taps **Offer handover**. | Keep the parcel under Agent control while awaiting acknowledgement. |
| Driver inspects the parcel in person | Driver independently types the label and taps **Confirm receipt**. | Only a committed receive receipt authorizes departure. Agent checks that the item left their custody list. |
| Driver reaches the authorized recipient | Driver checks the destination and parcel, types the reference and taps **Request confirmation**. | Presentation opens the confirmation step. Keep the handoff supervised. |
| Owner receives the parcel | Customer verifies contents and condition as appropriate and taps **I have received it** in their own account. | Display delivery receipt. If confirmation fails after physical transfer, record the discrepancy immediately. Never ask for confirmation in advance. |

For another recipient, stop before releasing the parcel unless an approved alternative proof process is available. A readable shipment reference identifies the parcel. It cannot authenticate the recipient. Escalate to dispatch without requesting passwords or login codes.

## Example request

Synthetic assignment 42 is in assigned state with revision 3 and collect in actions. Use the actual revision returned by the server.

~~~http
POST /api/v1/mobile/agent/assignments/42/actions
Content-Type: application/json
X-NWC-Mobile-Client: 1
Authorization: Bearer <agent-session>

{"action":"collect","revision":3,"reference":"LUN-00073"}
~~~

Expect a receipt for assignment 42 with action collect and state collected. On a lost response retain the original payload under the same authenticated identity, reconcile activity and retry the identical request only when necessary. Deduplicate by receipt UUID. Never manufacture a later revision.

## Exception desk

| Condition | Immediate action | Who clears the block |
| --- | --- | --- |
| Camera denied or unavailable | Keep typing available. Never prompt for camera permission during normal entry. | Worker continues. |
| Wrong label, wrong case or 422 | Keep the job open, explain the mismatch and allow correction. Never disclose the expected value in an error. | Worker compares the parcel. Repeated mismatch goes to dispatch. |
| Missing or illegible marking | Separate the item and record the last known holder. Do not copy a code from the job card onto an unidentified parcel. | Authorized branch staff reconcile the original manifest and sender evidence before controlled reprint. Record old and new label history and reviewer. |
| Missing piece, broken seal or wrong Driver | Stop the whole handover. Keep all affected pieces together. | Supervisor resolves a linked incident and records the decision. No partial pilot receipt. |
| Offline before submission | Preserve the last server state. Keep physical control with the current holder. | Resume after reconnect and refresh actions. |
| Timeout after submission or conflicting screens | Hold movement, compare activity and receipts on both devices. | Supervisor reconciles any physical mismatch. Never undo an action by deleting history. |
| No printed code anywhere | Block normal transfer. | Operations must first approve an alternate identification process and Backend must enforce it. No bypass is specified. |

## Future scanning

Keep **Scan instead** secondary. Request camera permission on that tap only. Accept plain supported label values, reject URLs and arbitrary commands, show the parsed value for review and require the same explicit action. Test invalid, duplicate, rotated and damaged labels, manual fallback and parity of receipts. Measure entry errors and handover delay before prioritizing hardware. Record input method only if needed for aggregated UX analysis.
