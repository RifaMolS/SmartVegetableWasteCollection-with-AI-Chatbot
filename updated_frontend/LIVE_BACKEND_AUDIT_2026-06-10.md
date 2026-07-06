# Live Backend Audit - 2026-06-10

Backend checked:

`http://192.168.1.8:8000/api/accounts`

Swagger checked:

`http://192.168.1.8:8000/swagger/`

## Confirmed Working

- The live Django server and Swagger schema are reachable.
- CORS permits requests from the React development server.
- The chatbot endpoint returns a live response.
- Protected endpoints reject unauthenticated requests with `401`.
- Core endpoints now exist for pickups, verification, disputes, batches, orders,
  delivery, provider wages, notifications, recommendations, support, settings,
  and reports.
- Orders are documented as visible to Admin, Fertilizer Manager, Buyer, and
  assigned Driver.
- Notification fields and all expected notification event types are present.
- Pickup task items and waste verification items are present in the schema.

## Remaining Backend Blockers

These items prevent a truthful claim that the complete role workflow has been
tested and is fully complete.

1. Provide working credentials for Admin, Provider, Driver, Helper, Fertilizer
   Manager, and Buyer, with linked seeded workflow records. Without these
   accounts, protected role permissions and state transitions cannot be
   executed end to end.
2. `image` is still read-only in the `FertilizerStock` Swagger schema. Add a
   writable multipart image upload/update endpoint so fertilizer product images
   can be managed dynamically.
3. `/chatbot/`, `/facility-settings/`, and `/admin/reports/` still have no
   documented request/response schemas.
4. `/orders/{id}/delivery-events/` is documented as returning an `Order`
   instead of a list of `DeliveryEvent` records.
5. Custom workflow actions still reuse broad model serializers in Swagger
   instead of explicit action payload serializers:
   - pickup confirm and convert
   - batch complete
   - order assign, cancel, delivery status, confirmation, and wage distribution
   - provider payment mark-paid
   - dispute provider response and resolution
6. Run and share backend automated test results for permissions, invalid state
   transitions, transaction atomicity, stock concurrency, idempotency, and
   notification generation.

## Required Final Verification

Using the six role accounts, execute this complete chain:

`Provider request -> Admin assignment -> Provider confirmation -> Driver collection -> Helper verification -> Provider dispute response -> Admin resolution -> Fertilizer conversion -> Batch completion -> Buyer order -> Admin driver assignment -> Driver delivery -> Buyer confirmation -> Admin wage distribution -> Provider payment`

Verify notifications and role-filtered records after every step.
