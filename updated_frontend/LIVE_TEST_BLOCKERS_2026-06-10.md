# Live Test Blockers - 2026-06-10

Backend tested:

`http://192.168.1.74:8000/api/accounts`

Swagger:

`http://192.168.1.74:8000/swagger/`

## Account Results

| Account | Result |
|---|---|
| Admin `admin@gmail.com` | Login works |
| Provider `amritha@gmail.com` | Login works |
| Fertilizer Manager `neethu@gmail.com` | Login works |
| Helper `aksar@gmail.com` | Login works |
| Driver `aiswarya@gmail.com` | Login works |
| Buyer `zaya@gmail.com` | Login works with password `zaya1234` |

The originally supplied Buyer password was incorrect. No Buyer login backend
fix is required.

## Blocking Pickup API Error

Admin `GET /api/accounts/pickup-tasks/` returns `500`.

```text
TypeError: unsupported operand type(s) for +: 'decimal.Decimal' and 'float'
accounts/serializers.py, line 266, in get_estimated_price
```

Fix `get_estimated_price` so every value and the initial accumulator are
`Decimal` values. Do not use `0.0` or any other float fallback.

Example:

```python
from decimal import Decimal

total = Decimal("0.00")
total += Decimal(str(quantity or 0)) * Decimal(str(price or 0))
```

After fixing it, verify `/pickup-tasks/` returns `200` for Admin and correctly
filtered records for Provider, Driver, Helper, and Fertilizer Manager.

## Permission Issue

Provider, Helper, and Driver currently receive `200` and the fertilizer stock
record from:

```text
GET /api/accounts/fertilizer-stock/
```

According to the required role rules, fertilizer stock should be readable only
by Admin, Fertilizer Manager, and Buyer. Return `403` for other roles, unless
public catalog access is an intentional documented requirement.

Several unrelated role endpoints also return `200` with empty lists instead of
`403`. Enforce the documented role permissions consistently.

## Buyer Flow Findings

The following Buyer behavior was verified:

- Buyer login works.
- Live fertilizer stock loads.
- Recommendation requests persist.
- COD order creation works.
- Buyer cancellation works.
- Cancelled order stock was restored exactly from `424.00` to `425.00`.
- Cancellation generated notifications for Buyer and Admin.

Remaining Buyer issues:

1. The recommendation engine returned:

   ```json
   {
     "recommended_fertilizer": null,
     "recommended_fertilizer_details": null,
     "recommended_quantity_kg": "10.00"
   }
   ```

   An available fertilizer suitable for Tomato exists. The recommendation must
   return an available fertilizer record instead of persisting a null result.
2. Creating Order `#9` generated no `order_placed` notification for Buyer,
   Admin, or Fertilizer Manager. Only the later cancellation notifications were
   created. Generate the required `order_placed` notifications after successful
   order creation.

## Confirmed Improvements

- Chatbot works and returns a live response.
- Chatbot request/response schemas are now documented.
- Facility settings request/response schemas are documented.
- Admin reports response schema is documented.
- Delivery events are documented as an array.
- CORS permits the React frontend.
- Protected endpoints reject unauthenticated requests.

## Still Pending

- Fertilizer product `image` remains read-only in Swagger. Add a writable
  multipart upload/update endpoint for fully dynamic product images.
- Run the complete role workflow only after the Buyer login and pickup API
  errors are fixed.
