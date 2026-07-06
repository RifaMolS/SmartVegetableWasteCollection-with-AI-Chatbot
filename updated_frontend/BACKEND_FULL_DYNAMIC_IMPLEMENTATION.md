# VeggieLoop Backend Handoff: Complete Dynamic System

Use this document as the authoritative backend implementation checklist.

Validated against live Swagger:

`http://192.168.1.8:8000/swagger/`

API prefix:

`/api/accounts/`

## Goal

Every frontend module must read and mutate persisted Django data. Remove the remaining browser-local workflows and guarantee that all state transitions, stock changes, payments, and notifications are created transactionally by the backend.

## Existing APIs To Preserve

Do not rename or remove these working contracts:

- Authentication, registration, token refresh, profile, users, fertilizer-manager creation
- Vegetables and waste prices
- Pickup tasks, pickup confirmation, and conversion
- Fertilizer batches and fertilizer stock
- Fertilizer-linked orders
- Provider payments
- Support tickets, leaves, chatbot, notifications, and Admin reports

Keep backward-compatible response fields while adding the fields and APIs below.

Existing custom paths that must remain working:

```http
POST  /pickup-tasks/{id}/confirm/
POST  /pickup-tasks/{id}/convert/
GET   /notifications/
PATCH /notifications/{id}/
POST  /chatbot/
```

---

## 1. Enforce Role-Based Querysets And Permissions

Never rely on frontend filtering for authorization.

### Required visibility

| Role | Records visible |
|---|---|
| Admin | All records |
| Provider | Own pickup tasks, disputes, payments, tickets, notifications |
| Driver | Pickups and delivery orders assigned to them |
| Helper | Pickup tasks assigned to them and their verification records |
| Fertilizer Manager | Completed verified pickups, batches, stock, buyer orders, facility settings |
| Buyer | Available fertilizer products and own orders/reviews/recommendations |

### Required mutation permissions

- Provider creates/cancels only their own pending pickup requests.
- Admin assigns Driver and Helper.
- Assigned Driver changes pickup `assigned -> in_progress`.
- Assigned Helper submits verification and changes pickup `in_progress -> completed`.
- Fertilizer Manager converts completed verified pickups.
- Buyer creates/cancels only their own eligible orders and confirms delivery.
- Assigned delivery Driver updates delivery progress.
- Only Admin resolves disputes, approves workers, and marks provider payments paid.

Return `403` for role violations and `400` for invalid state transitions.

---

## 2. Persistent Waste Verification And Dispute Workflow

The frontend currently stores difference reasons and disputes in local storage. Replace this completely.

### Models

```python
class WasteVerification(models.Model):
    pickup_task = models.OneToOneField(PickupTask, on_delete=models.CASCADE)
    helper = models.ForeignKey(User, on_delete=models.PROTECT)
    estimated_quantity = models.DecimalField(max_digits=10, decimal_places=2)
    actual_quantity = models.DecimalField(max_digits=10, decimal_places=2)
    difference_reason = models.TextField(blank=True)
    evidence = models.FileField(upload_to="verification_evidence/", blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

class WasteDispute(models.Model):
    STATUS_CHOICES = [
        ("awaiting_provider", "Awaiting Provider"),
        ("accepted", "Accepted"),
        ("disputed", "Disputed"),
        ("resolved", "Resolved"),
    ]
    verification = models.OneToOneField(WasteVerification, on_delete=models.CASCADE)
    provider = models.ForeignKey(User, on_delete=models.PROTECT, related_name="waste_disputes")
    status = models.CharField(max_length=30, choices=STATUS_CHOICES)
    provider_reason = models.TextField(blank=True)
    admin_resolution = models.TextField(blank=True)
    resolved_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.PROTECT, related_name="+")
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
```

If verification is required per item, add `WasteVerificationItem` linked to `PickupTaskItem`. Each item must store actual quantity and difference reason.

### APIs

```http
POST /waste-verifications/
GET  /waste-verifications/
GET  /waste-verifications/{id}/

GET   /waste-disputes/
PATCH /waste-disputes/{id}/provider-response/
PATCH /waste-disputes/{id}/resolve/
```

Verification request:

```json
{
  "pickup_task": 12,
  "actual_quantity": "38.50",
  "difference_reason": "Two damaged bags were excluded.",
  "items": [
    {
      "pickup_task_item": 20,
      "actual_quantity": "18.50",
      "difference_reason": "Rotten material removed."
    }
  ]
}
```

Rules:

- Only the assigned Helper can verify.
- Pickup must be `in_progress`.
- Difference reason is required whenever actual differs from estimated.
- Create a dispute automatically only when quantities differ.
- Complete the pickup and create related notifications in one `transaction.atomic()`.

---

## 3. Expand Notifications

The notification API exists. Extend its event coverage.

### Extend `notification_type`

Add:

```text
worker_approved
worker_rejected
verification_completed
verification_difference
provider_accepted
provider_disputed
dispute_resolved
order_placed
order_cancelled
delivery_driver_assigned
delivery_status_changed
delivery_confirmed
cod_completed
provider_payment_created
provider_payment_paid
support_ticket_created
support_ticket_responded
```

### Extend Notification model

Prefer generic object linking:

```python
recipient
notification_type
title
message
is_read
created_at
related_object_type
related_object_id
action_url
```

Continue returning `pickup_task_id` for backward compatibility.

Notifications must be created by backend services/signals only after the related transaction succeeds. Do not depend on frontend code to create notifications.

---

## 4. Multi-Pickup Production Batches And Traceability

Current batches link to one pickup task. A real fertilizer batch must accept multiple verified pickups/providers.

### Models

```python
class WasteToFertilizerBatch(models.Model):
    STATUS_CHOICES = [
        ("processing", "Processing"),
        ("ready", "Ready"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]
    fertilizer_stock = models.ForeignKey(FertilizerStock, on_delete=models.PROTECT)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="processing")
    waste_processed_kg = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    fertilizer_produced_kg = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    processed_at = models.DateTimeField(null=True, blank=True)

class BatchContribution(models.Model):
    batch = models.ForeignKey(WasteToFertilizerBatch, related_name="contributions", on_delete=models.CASCADE)
    pickup_task = models.OneToOneField(PickupTask, on_delete=models.PROTECT)
    provider = models.ForeignKey(User, on_delete=models.PROTECT)
    verified_quantity_kg = models.DecimalField(max_digits=12, decimal_places=2)
    contribution_value = models.DecimalField(max_digits=12, decimal_places=2)
```

### APIs

```http
POST  /fertilizer-batches/
GET   /fertilizer-batches/
GET   /fertilizer-batches/{id}/
PATCH /fertilizer-batches/{id}/
POST  /fertilizer-batches/{id}/complete/
```

Create request:

```json
{
  "fertilizer_stock": 3,
  "pickup_tasks": [12, 14, 19]
}
```

Complete request:

```json
{
  "fertilizer_produced_kg": "62.00"
}
```

Rules:

- Only completed, verified, unconverted pickups can be added.
- Lock each pickup contribution to one batch.
- Compute batch input quantity from contributions.
- On completion, increase fertilizer stock atomically.
- Never silently create duplicate batches when conversion fails.

---

## 5. Rich Fertilizer Products For The Buyer Homepage

Extend `FertilizerStock` or introduce `FertilizerProduct`.

Required fields:

```text
id
name
slug
description
category
crop_suitability
usage_instructions
nutrient_summary
quantity_kg
price_per_kg
image
is_available
rating_average
review_count
created_at
updated_at
```

### APIs

```http
GET  /fertilizer-stock/                 public or Buyer-visible available products
GET  /fertilizer-stock/{id}/
POST /fertilizer-stock/{id}/reviews/    Buyer only after completed order
GET  /fertilizer-stock/{id}/reviews/
```

Return media URLs as absolute URLs or correctly configured DRF media URLs.

---

## 6. Complete Order, Delivery, Stock, And COD Workflow

### Expand Order

Add:

```text
payment_method: cash_on_delivery
payment_status: pending | paid | failed | refunded
payment_reference
paid_at
cancelled_at
cancel_reason
delivered_at
confirmed_at
```

Use clear states:

```text
order status: pending | confirmed | processing | completed | cancelled
delivery status: pending | assigned | out_for_delivery | delivered | cancelled
payment status: pending | paid | failed | refunded
```

### Delivery events

```python
class DeliveryStatusEvent(models.Model):
    order = models.ForeignKey(Order, related_name="delivery_events", on_delete=models.CASCADE)
    status = models.CharField(max_length=30)
    changed_by = models.ForeignKey(User, on_delete=models.PROTECT)
    remarks = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

### APIs

```http
POST  /orders/
PATCH /orders/{id}/cancel/
PATCH /orders/{id}/assign-driver/
PATCH /orders/{id}/delivery-status/
PATCH /orders/{id}/confirm-delivery/
GET   /orders/{id}/delivery-events/
```

Rules:

- Validate quantity is positive and does not exceed stock.
- Reduce stock atomically when order is confirmed/created.
- Restore stock atomically when an eligible order is cancelled.
- Only assigned Driver updates `out_for_delivery` and `delivered`.
- Buyer confirmation marks delivery confirmed, COD paid, and order completed.
- Every status change creates a `DeliveryStatusEvent` and notifications.
- Use `select_for_update()` around stock-changing transactions.

---

## 7. Automatic Provider Wage Distribution

Replace manually unrelated provider-payment rows with order/batch/contribution-linked wages.

### Expand ProviderPayment

```text
provider
order
batch
batch_contribution
verified_quantity_kg
contribution_value
contribution_percentage
distributable_pool
amount
status: pending | eligible | paid | cancelled
transaction_reference
notes
created_at
eligible_at
paid_at
```

### Calculation

```text
provider amount =
provider contribution value
/ total batch contribution value
* distributable provider wage pool
```

### APIs

```http
POST  /orders/{id}/distribute-provider-wages/
GET   /provider-payments/
PATCH /provider-payments/{id}/mark-paid/
```

Distribution request:

```json
{
  "distributable_pool": "1200.00"
}
```

Rules:

- Allow distribution only after delivery confirmation and COD completion.
- Create one idempotent payment per contribution/provider.
- Ensure the payment total equals the pool after decimal rounding.
- Provider sees only their own payment records.
- Notify Provider and Admin when created and paid.

---

## 8. Recommendation API

The Buyer recommendation page is currently a frontend placeholder.

### Model

```text
buyer
preferred_crop
soil_type
area_acres
recommended_fertilizer
recommended_quantity_kg
reason
created_at
```

### APIs

```http
POST /recommendations/
GET  /recommendations/
```

Request:

```json
{
  "preferred_crop": "Tomato",
  "soil_type": "Loamy",
  "area_acres": "1.50"
}
```

Response:

```json
{
  "id": 4,
  "recommended_fertilizer": {
    "id": 3,
    "name": "Organic Standard"
  },
  "recommended_quantity_kg": "30.00",
  "reason": "Suitable for tomato cultivation in loamy soil."
}
```

A deterministic rule-based implementation is acceptable initially. Persist the result.

---

## 9. Facility Settings

Create one settings record per Fertilizer Manager/facility.

Required fields:

```text
manager
facility_name
address
phone
operating_hours
daily_processing_capacity_kg
conversion_ratio
is_accepting_waste
updated_at
```

### API

```http
GET   /facility-settings/
PATCH /facility-settings/
```

Only the owning Fertilizer Manager and Admin may access it.

---

## 10. Support Tickets, Leaves, And Worker Availability

### Support tickets

- Notify Admin when a ticket is created.
- Notify the ticket owner when Admin responds or resolves it.
- Add status choices: `open`, `in_progress`, `resolved`, `closed`.
- Non-admin users see only their own tickets.

### Leaves

- Admin can approve/reject worker leave.
- Approved leave automatically sets worker unavailable during the date range.
- Do not allow unavailable workers to be assigned pickups/deliveries.
- Notify worker about leave decision.

### APIs

```http
PATCH /leaves/{id}/approve/
PATCH /leaves/{id}/reject/
PATCH /profile/availability/
```

---

## 11. Admin Reports Must Use Real Aggregates

Extend `/admin/reports/` with:

```json
{
  "summary": {
    "total_users": 0,
    "pending_workers": 0,
    "total_verified_waste_kg": "0.00",
    "total_fertilizer_produced_kg": "0.00",
    "available_fertilizer_kg": "0.00",
    "completed_orders": 0,
    "cod_revenue": "0.00",
    "provider_wages_paid": "0.00"
  },
  "pickup_status_distribution": [],
  "order_status_distribution": [],
  "monthly_waste": [],
  "monthly_sales": [],
  "provider_contributions": [],
  "inventory": []
}
```

All values must be calculated from persisted records, not hardcoded.

---

## 12. API Response And Validation Standards

- Use decimal strings consistently for money and quantities.
- Include nested detail objects already expected by frontend:
  `provider_details`, `driver_details`, `helper_details`, `fertilizer_details`, and `buyer_details`.
- Return validation errors as field-keyed JSON or `{ "detail": "..." }`.
- Paginate consistently or return plain arrays consistently.
- Add OpenAPI serializer schemas for all custom actions.
- Use timezone-aware timestamps.
- Use database constraints for nonnegative quantity/price and uniqueness.
- Use `transaction.atomic()` for workflow transitions.
- Add idempotency checks for conversion, wage distribution, delivery confirmation, and stock changes.

---

## 13. Required End-To-End Notification Matrix

| Event | Recipients |
|---|---|
| Worker registers | Admin |
| Worker approved/rejected | Worker |
| Provider submits pickup | Admin, Provider |
| Admin assigns workers | Provider, Driver, Helper |
| Provider confirms assignment | Driver, Helper, Admin |
| Driver marks collected | Helper, Provider |
| Helper verifies matched quantity | Provider, Admin, Fertilizer Manager |
| Helper verifies different quantity | Provider, Admin |
| Provider accepts/disputes | Helper, Admin |
| Admin resolves dispute | Provider, Helper |
| Waste converted/batch completed | Provider, Fertilizer Manager, Admin |
| Buyer places/cancels order | Buyer, Fertilizer Manager, Admin |
| Delivery driver assigned/status changed | Buyer, Driver, Fertilizer Manager, Admin |
| Buyer confirms delivery/COD | Buyer, Driver, Admin |
| Provider wages created/paid | Provider, Admin |
| Support ticket created/responded | Admin / ticket owner |

---

## 14. Required Backend Tests

Create API tests covering:

1. Every role sees only authorized records.
2. Every unauthorized mutation returns `403`.
3. Invalid state transitions return `400`.
4. Assigned Driver alone can mark pickup collected.
5. Assigned Helper alone can verify.
6. Difference reason is required for quantity differences.
7. Verification, pickup completion, dispute, and notifications are atomic.
8. A pickup cannot be converted twice or added to two batches.
9. Multi-pickup batch totals and provider contributions are correct.
10. Order creation cannot oversell stock.
11. Concurrent orders cannot make stock negative.
12. Cancellation restores stock once.
13. Delivery events are created for every change.
14. Only Buyer confirms their delivered order.
15. COD completion creates wage eligibility.
16. Wage distribution is idempotent and sums to the pool.
17. Notification list returns only the authenticated recipient's records.
18. Marking another user's notification read is forbidden.
19. Recommendation results persist and belong to the Buyer.
20. Admin reports match database aggregates.

---

## Recommended Implementation Order

Implement and deploy in this order so the frontend can be connected incrementally:

1. Role-based querysets, permissions, and state-transition validation.
2. Persistent verification/dispute APIs and expanded notification events.
3. Multi-pickup batch contributions and stock-safe conversion.
4. Order stock locking, delivery actions/events, and COD completion.
5. Automatic provider wage distribution.
6. Rich fertilizer product fields/reviews.
7. Recommendation and facility-settings APIs.
8. Support-ticket/leave notifications and expanded reports.
9. Full concurrency, authorization, and end-to-end tests.

For every phase:

- Create and review migrations.
- Backfill existing records where new non-null relationships are introduced.
- Keep old response fields during frontend migration.
- Update Swagger immediately.
- Provide sample request/response payloads and test accounts for each role.

---

## Definition Of Done

Backend work is complete when:

- Swagger documents every endpoint and custom action above.
- No frontend module needs local storage for workflow/business records.
- Every role flow works across different browsers/devices because records are persisted.
- Every important transition produces the correct notifications.
- Inventory, batches, orders, delivery, COD, and provider wages remain consistent under concurrent requests.
- The complete end-to-end test suite passes.
