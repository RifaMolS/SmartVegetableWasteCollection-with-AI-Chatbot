# End-to-End Functional Test Results - 2026-06-10

Backend:

`http://192.168.1.74:8000/api/accounts`

## Test Records Created

- Pickup task: `#21`
- Verification: `#9`
- Waste dispute: `#3`
- Production batch: `#9`
- Converted fertilizer stock: `#8`
- Completed Buyer order: `#10`

## Successfully Verified

- All six role accounts can log in.
- Provider created a multi-item waste request.
- Admin assigned Driver and Helper.
- Provider confirmed assigned workers.
- Assigned Driver marked collection in progress.
- Assigned Helper verified every item with a quantity difference.
- Verification automatically completed the pickup and created a dispute.
- Provider dispute response works with the updated `decision` payload.
- Admin dispute resolution works.
- Fertilizer Manager converted the completed pickup.
- Duplicate pickup conversion is rejected.
- Batch completion works.
- Duplicate batch completion is rejected.
- Buyer recommendation selected an available fertilizer.
- Buyer placed a COD order.
- Order creation reduced stock.
- Admin assigned an available delivery Driver.
- Driver changed delivery to `out_for_delivery` and `delivered`.
- Every delivery transition created a persisted delivery event.
- Buyer confirmed delivery.
- Order became `completed`, payment became `paid`, and timestamps were saved.
- Buyer order cancellation and exact stock restoration were verified separately.
- Admin reports return live database aggregates.
- Chatbot works.
- Notification mark-read works.

## Blocking Backend Defects

### 1. Converted Batch Has No Provider Contribution

Batch `#9` was created for pickup `#21`, but:

```text
GET /fertilizer-batches/9/contributions/ -> []
```

Provider wage distribution for completed Order `#10` fails:

```json
{"error":"No fertilizer batch contributions found for this fertilizer product."}
```

Required fix:

- Conversion must atomically create a `BatchContribution` linked to pickup
  `#21`, Provider `#7`, Batch `#9`, verified quantity `11.00 kg`, and its
  contribution value.
- Wage distribution must find those contributions through the ordered
  fertilizer product and create the Provider payment.

### 2. Fertilizer Stock Is Added Twice

Converting pickup `#21` immediately created Stock `#8` with `5.50 kg`.

After Buyer Order `#10` sold `1.00 kg`, stock was `4.50 kg`.

Completing Batch `#9` then added `5.50 kg` again, resulting in:

```text
Stock #8 = 10.00 kg
```

Required fix:

- Conversion should create a processing batch and contributions without adding
  final fertilizer stock.
- Stock must increase exactly once when the batch is completed.
- Keep batch completion atomic and idempotent.

### 3. Open Dispute Did Not Block Conversion

Pickup `#21` was converted while Dispute `#3` still had status
`awaiting_provider`.

Required fix:

- Reject conversion until all verification disputes for the pickup are accepted
  or resolved.

### 4. Missing Pickup Workflow Notifications

Observed gaps:

- Driver and Helper received no `worker_assigned` notification.
- Provider received `worker_assigned`, but its `title` was empty.
- Helper verification created no `verification_completed` or
  `verification_difference` notification.
- Provider dispute and Admin resolution notifications were not visible to the
  expected users.

Required fix:

- Generate all documented notifications after successful transactions.
- Always populate `title`, `message`, `related_object_type`,
  `related_object_id`, and `action_url`.

### 5. Fertilizer Product Image Is Still Read-Only

Swagger still marks `FertilizerStock.image` as read-only.

Required fix:

- Add writable multipart image upload/update support.

## Frontend Fix Made During Testing

The updated backend dispute endpoint requires:

```json
{
  "decision": "accept"
}
```

or:

```json
{
  "decision": "dispute",
  "provider_reason": "Reason"
}
```

The Provider Quantity Reviews screen was updated to use this contract.

## Readiness

The main workflow works through completed COD delivery, but the system is not
fully functional until provider contributions, wage distribution, single stock
addition, dispute conversion blocking, and missing notifications are fixed.
