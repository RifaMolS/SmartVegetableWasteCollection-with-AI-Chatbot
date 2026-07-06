# Backend Instructions: Buyer Requests Unavailable Recommended Fertilizer

## Purpose

When the recommendation engine suggests a fertilizer that is not linked to a marketplace stock item, the Buyer can click **Request from fertilizer manager**. The request must be stored and all active Fertilizer Managers must receive a notification.

## Required Endpoint

```http
POST /api/accounts/recommendations/{recommendation_id}/request-stock/
Authorization: Bearer <buyer_access_token>
Content-Type: application/json
```

No request body is required. The backend must read the recommendation and authenticated Buyer.

## Success Response

```json
{
  "id": 12,
  "recommendation": 8,
  "fertilizer_name": "Urea",
  "requested_quantity_kg": "300.00",
  "status": "requested",
  "created_at": "2026-06-11T10:00:00Z"
}
```

## Suggested Model

```python
class FertilizerStockRequest(models.Model):
    STATUS_CHOICES = [
        ("requested", "Requested"),
        ("reviewing", "Reviewing"),
        ("available", "Available"),
        ("rejected", "Rejected"),
    ]

    buyer = models.ForeignKey(User, on_delete=models.CASCADE)
    recommendation = models.OneToOneField(
        FertilizerRecommendation,
        on_delete=models.CASCADE,
        related_name="stock_request",
    )
    fertilizer_name = models.CharField(max_length=150)
    preferred_crop = models.CharField(max_length=150)
    soil_type = models.CharField(max_length=100)
    area_acres = models.DecimalField(max_digits=10, decimal_places=2)
    requested_quantity_kg = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="requested")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
```

The `OneToOneField` prevents duplicate requests from the same recommendation.

## Fertilizer Name

The recommendation API should preferably return a dedicated field:

```json
{
  "suggested_fertilizer_name": "Urea"
}
```

Do not require the frontend to extract the name from the `reason` string.

## Endpoint Validation

- Only the Buyer who owns the recommendation may request it.
- Reject requests when `recommended_fertilizer_details` already points to an available marketplace product.
- Reject recommendations with no suggested fertilizer name or quantity.
- Return the existing request instead of creating duplicates.
- Wrap request creation and notifications in `transaction.atomic()`.

## Fertilizer Manager Notification

Create one notification for every active `fertilizer_manager`:

```python
Notification.objects.create(
    recipient=manager,
    notification_type="fertilizer_stock_requested",
    title="Buyer requested unavailable fertilizer",
    message=(
        f"{buyer.name} requested {recommendation.recommended_quantity_kg} kg "
        f"of {suggested_fertilizer_name} for {recommendation.preferred_crop}."
    ),
    related_object_type="FertilizerStockRequest",
    related_object_id=stock_request.id,
)
```

## Recommended Manager APIs

```http
GET /api/accounts/fertilizer-stock-requests/
PATCH /api/accounts/fertilizer-stock-requests/{id}/
```

Fertilizer Managers should be able to change status to `reviewing`, `available`, or `rejected`.

When status changes, notify the Buyer using:

```text
notification_type = fertilizer_stock_request_updated
```

## Required Tests

- Buyer can request an unavailable recommended fertilizer.
- Available marketplace fertilizer cannot be requested.
- Another Buyer cannot request someone else's recommendation.
- Duplicate clicks create only one request.
- Every active Fertilizer Manager receives exactly one notification.
- Inactive or non-manager users do not receive the manager notification.
- Updating request status notifies the Buyer.

