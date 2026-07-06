# VeggieLoop Backend Final Completion Handoff

Give this entire document to the backend developer.

Frontend to support:

`D:\SNIT Projects\VegetableWaste\updated_frontend`

API prefix currently used by frontend:

`http://192.168.1.8:8000/api/accounts`

Swagger:

`http://192.168.1.8:8000/swagger/`

## Objective

Make every VeggieLoop role workflow persist in Django and work end to end. The frontend contains no mock business records or browser-local workflow state. Empty screens now mean the backend returned no records, rejected the request, or did not permit the role.

Do not build against the sibling `frontend` folder. It is legacy and uses obsolete endpoints.

---

## 1. Fix And Enforce Role Permissions

All permission checks and record filtering must happen in Django, never only in the frontend.

### Record visibility

| Role | Must see |
|---|---|
| Admin | All users, leaves, pickups, verifications, disputes, batches, stock, orders, payments, tickets, notifications, reports |
| Provider | Own pickups, disputes, payments, tickets, notifications |
| Driver | Pickups assigned as driver, orders assigned as delivery driver, own leaves/profile/notifications |
| Helper | Pickups assigned as helper, own verifications, leaves/profile/notifications |
| Fertilizer Manager | Completed pickups, batches, contributions, stock, buyer orders, facility settings, tickets, notifications |
| Buyer | Available fertilizer stock, own orders, reviews, recommendations, tickets, notifications |

### Required permission clarifications/fixes

- Confirm Fertilizer Managers can `GET /orders/` and view/manage buyer orders. Current Swagger description says Orders are visible only to Admin and Buyer.
- Drivers must receive only delivery orders assigned to them.
- Providers must receive only their own disputes and payments.
- Helpers must receive only their assigned pickups and their verification history.
- Users must receive only their own notifications, tickets, recommendations, leaves, and profile.
- Return `403` for wrong-role access and `400` for invalid workflow transitions.

---

## 2. Enforce The Pickup State Machine

Required sequence:

```text
Provider creates request
pending
-> Admin assigns active/available Driver and Helper
assigned
-> Provider confirms assigned workers
in_progress
-> Driver records collection
in_progress
-> Assigned Helper verifies all item quantities
completed
-> Fertilizer Manager converts pickup into a batch
```

### Required actions

```http
POST  /pickup-tasks/{id}/confirm/
PATCH /pickup-tasks/{id}/
POST  /waste-verifications/
POST  /pickup-tasks/{id}/convert/
```

Rules:

- Only Provider owning the pickup can confirm assigned workers.
- Only active and available workers can be assigned.
- Only assigned Driver can perform collection actions.
- Only assigned Helper can verify.
- Helper verification is allowed only when pickup is `in_progress`.
- Verification item actual quantities must sum exactly to verification `actual_quantity`.
- Difference reason is required if any item or total differs.
- Verification must update pickup items and pickup total.
- Verification, pickup completion, automatic dispute creation, and notifications must be one atomic transaction.
- A completed pickup can be converted only once.

Frontend verification payload:

```json
{
  "pickup_task": 12,
  "actual_quantity": 38.5,
  "difference_reason": "Damaged waste removed",
  "items": [
    {
      "pickup_task_item": 41,
      "actual_quantity": 18.5,
      "difference_reason": "Damaged waste removed"
    },
    {
      "pickup_task_item": 42,
      "actual_quantity": 20,
      "difference_reason": ""
    }
  ]
}
```

---

## 3. Complete Persistent Disputes

Required actions:

```http
GET   /waste-disputes/
PATCH /waste-disputes/{id}/provider_response/
PATCH /waste-disputes/{id}/resolve/
```

Provider response payload:

```json
{
  "status": "accepted",
  "provider_reason": ""
}
```

or:

```json
{
  "status": "disputed",
  "provider_reason": "Reason entered by provider"
}
```

Admin resolution payload:

```json
{
  "admin_resolution": "Final resolution entered by Admin"
}
```

Rules:

- Create `WasteDispute(status="awaiting_provider")` automatically only when verification differs.
- Only owning Provider can accept/dispute.
- Provider reason is mandatory when status is `disputed`.
- Only Admin can resolve.
- Admin resolution is mandatory.
- Keep complete timestamps and audit ownership.

---

## 4. Production Batches, Contributions, And Stock

Required actions:

```http
GET/POST /fertilizer-batches/
GET      /fertilizer-batches/{batch_pk}/contributions/
POST     /fertilizer-batches/{id}/complete/
POST     /pickup-tasks/{id}/convert/
```

Create batch payload:

```json
{
  "fertilizer_stock": 3,
  "pickup_tasks": [12, 14, 19]
}
```

Complete batch payload used by frontend:

```json
{
  "fertilizer_produced_kg": 62
}
```

Rules:

- Accept only completed, verified, unconverted pickups.
- A pickup can contribute to only one batch.
- Create one `BatchContribution` per pickup/provider.
- Store verified quantity and contribution value at conversion time.
- Compute `waste_processed_kg` from contributions.
- Completing a batch must increase fertilizer stock exactly once.
- Batch completion and stock update must use `transaction.atomic()` and `select_for_update()`.
- Repeated complete/convert calls must be idempotent or return a clear `400`.

---

## 5. Fertilizer Product Catalog And Images

Current writable product fields required by frontend:

```text
name
quantity_kg
price_per_kg
description
category
crop_suitability
usage_instructions
nutrient_summary
is_available
```

Backend work still required:

- Add a multipart image upload/update endpoint or make `image` writable safely.
- Return absolute/correct media URLs.
- Buyers should see only `is_available=true` products with stock greater than zero.
- Fertilizer Manager and Admin may see all stock.
- Decide whether guests should see live stock:
  - If yes, add a safe public read-only catalog endpoint.
  - If no, keep `/fertilizer-stock/` protected and guests see only the sign-in prompt.

Reviews:

```http
GET  /fertilizer-stock/{fertilizer_pk}/reviews/
POST /fertilizer-stock/{fertilizer_pk}/reviews/
```

Review payload:

```json
{
  "fertilizer": 3,
  "rating": 5,
  "comment": "Good result"
}
```

Rules:

- Buyer only.
- Prefer allowing reviews only after a completed purchase.
- Prevent duplicate review abuse.
- Keep `rating_average` and `review_count` accurate.

---

## 6. Orders, Delivery, COD, And Stock Safety

Required actions:

```http
POST  /orders/
PATCH /orders/{id}/cancel/
PATCH /orders/{id}/assign-driver/
PATCH /orders/{id}/delivery-status/
PATCH /orders/{id}/confirm-delivery/
GET   /orders/{id}/delivery-events/
POST  /orders/{id}/distribute-provider-wages/
```

Order create payload used by frontend:

```json
{
  "fertilizer": 3,
  "quantity": 10,
  "delivery_address": "Buyer address"
}
```

Driver assignment payload:

```json
{
  "delivery_driver": 17
}
```

Delivery update payload:

```json
{
  "delivery_status": "out_for_delivery"
}
```

Wage distribution payload:

```json
{
  "distributable_pool": 1200
}
```

Rules:

- Backend must default `payment_method` to COD.
- Validate positive quantity and sufficient available stock.
- Reserve/reduce stock atomically when order is accepted.
- Restore stock exactly once for eligible cancellation.
- Only Admin assigns an active/available Driver.
- Only assigned Driver changes delivery to `out_for_delivery` and `delivered`.
- Only owning Buyer confirms delivered order.
- Buyer confirmation must mark:
  - order `completed`
  - payment `paid`
  - COD/payment timestamp
  - confirmation timestamp
- Every delivery transition must create a persisted delivery event.
- All stock-changing operations must use `select_for_update()` and atomic transactions.

---

## 7. Delivery Events Must Be Documented

Add a `DeliveryEvent` serializer to Swagger.

Expected response fields:

```text
id
order
status
changed_by
changed_by_details
remarks
created_at
```

The frontend currently reads `status` and `created_at`. Add actor and remarks for full auditability.

---

## 8. Provider Wage Distribution

Distribution formula:

```text
provider amount =
provider contribution value
/ total contribution value for order batch
* distributable pool
```

Rules:

- Allow distribution only after order completion and COD payment.
- Create one provider payment per provider contribution.
- Distribution must be idempotent; repeated calls must not duplicate payments.
- Rounded provider amounts must total exactly the pool.
- Provider sees only own payments.
- Admin can mark eligible payments paid.
- Persist transaction reference and paid timestamp.
- Notify Provider and Admin when payment is created/paid.

Required fields in payment responses:

```text
provider
provider_details
order
verified_quantity_kg
contribution_value
contribution_percentage
distributable_pool
amount
status
transaction_reference
eligible_at
paid_at
```

---

## 9. Worker Availability And Leaves

Required actions:

```http
PATCH /profile/availability/
GET/POST /leaves/
DELETE   /leaves/{id}/
PATCH    /leaves/{id}/approve/
PATCH    /leaves/{id}/reject/
```

Availability payload:

```json
{
  "is_available": true
}
```

Rules:

- Only workers can change their availability.
- Admin assignment endpoints must reject inactive/unavailable workers.
- Worker can delete only their own pending leave.
- Only Admin approves/rejects leave.
- Approved leave should automatically make worker unavailable during its date range.
- Notify worker about approval/rejection.

---

## 10. Facility Settings

`/facility-settings/` exists but has no documented Swagger schema.

Document and support:

```text
facility_name
phone
address
operating_hours
daily_processing_capacity_kg
conversion_ratio
is_accepting_waste
updated_at
```

Rules:

- Fertilizer Manager accesses their own settings.
- Admin can inspect all facilities or a specifically selected facility.
- Validate nonnegative capacity and conversion ratio.

---

## 11. Recommendations

Required actions:

```http
GET/POST /recommendations/
```

Payload:

```json
{
  "preferred_crop": "Tomato",
  "soil_type": "Loamy",
  "area_acres": 1.5
}
```

Rules:

- Buyer only.
- Persist each recommendation.
- Recommended fertilizer must be available.
- Return recommended fertilizer details, quantity, and meaningful reason.
- Buyer sees only their own recommendation history.

---

## 12. Notifications

All notifications must be generated by Django after successful transactions.

Required events:

```text
worker_approved
worker_rejected
new_waste
worker_assigned
pickup_confirmed
verification_completed
verification_difference
provider_accepted
provider_disputed
dispute_resolved
waste_converted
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

Rules:

- User sees only own notifications.
- User can mark only own notification read.
- Create notification only after its main transaction succeeds.
- Populate `title`, `message`, `related_object_type`, `related_object_id`, and `action_url`.

---

## 13. Support Tickets And Reports

Support:

- Non-admin users see only own tickets.
- Admin sees all tickets.
- Notify Admin when created.
- Notify ticket owner when responded/resolved.
- Require real Admin response before resolving.

Reports:

`GET /admin/reports/` must return only database-calculated aggregates. No hardcoded values.

Include at least:

```text
users by role
pending workers
pickup counts/statuses
verified waste totals
production totals
inventory totals
order counts/statuses
COD revenue
provider wages eligible/paid
monthly waste and sales trends
provider contribution breakdown
```

---

## 14. Swagger/OpenAPI Work Required

Current custom actions reuse broad serializers and do not clearly document payloads.

Add explicit request and response serializers with examples for:

- `/chatbot/`
- `/profile/availability/`
- `/pickup-tasks/{id}/confirm/`
- `/pickup-tasks/{id}/convert/`
- `/fertilizer-batches/{id}/complete/`
- `/orders/{id}/assign-driver/`
- `/orders/{id}/cancel/`
- `/orders/{id}/delivery-status/`
- `/orders/{id}/confirm-delivery/`
- `/orders/{id}/delivery-events/`
- `/orders/{id}/distribute-provider-wages/`
- `/provider-payments/{id}/mark-paid/`
- `/waste-disputes/{id}/provider_response/`
- `/waste-disputes/{id}/resolve/`
- `/facility-settings/`

Swagger must show role permissions, valid state transitions, payload fields, and example responses.

---

## 15. Required Backend Test Accounts

Provide working test credentials for:

```text
Admin
Provider
Driver
Helper
Fertilizer Manager
Buyer
```

Seed enough linked records to test:

- one pending pickup
- one assigned pickup awaiting provider confirmation
- one in-progress pickup ready for helper verification
- one quantity dispute
- one completed pickup ready for conversion
- one processing batch
- one available fertilizer product
- one pending buyer order
- one assigned delivery
- one delivered order awaiting Buyer confirmation
- one completed order eligible for wage distribution
- notifications and support tickets

---

## 16. Required Automated Backend Tests

Backend is not complete until these pass:

1. Every role sees only permitted records.
2. Every forbidden mutation returns `403`.
3. Invalid transitions return `400`.
4. Inactive workers cannot login.
5. Inactive/unavailable workers cannot be assigned.
6. Provider alone confirms their assigned workers.
7. Driver alone performs collection/delivery transitions assigned to them.
8. Helper alone verifies an in-progress assigned pickup.
9. Verification item sum must equal total.
10. Difference reason is required when quantities differ.
11. Verification/dispute/completion/notifications are atomic.
12. Pickup cannot be converted twice or added to two batches.
13. Batch completion updates stock exactly once.
14. Concurrent orders cannot oversell stock.
15. Cancellation restores stock exactly once.
16. Every delivery transition creates a delivery event.
17. Buyer alone confirms their delivered order.
18. Wage distribution is idempotent and sums exactly to the pool.
19. Users cannot read/update another user's notifications, tickets, leaves, reviews, recommendations, or payments.
20. Admin reports match database records.

---

## Definition Of Done

The backend is fully complete only when:

- All endpoints and custom-action schemas are documented in Swagger.
- The six role test accounts and seeded workflow records are provided.
- Full role-by-role workflow testing succeeds from pickup creation through provider payment.
- Inventory, orders, batch conversion, delivery, COD, and wage distribution stay correct under repeated/concurrent requests.
- Every important workflow action creates the correct persisted notification.
- No frontend screen receives a permission error for an action that role is expected to perform.
- All automated backend tests pass.
