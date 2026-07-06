# VeggieLoop Full Functional Audit

Audit date: June 9, 2026

Live backend contract checked at:

`http://192.168.1.8:8000/swagger.json`

## Frontend To Run

Run only:

`D:\SNIT Projects\VegetableWaste\updated_frontend`

The sibling `frontend` folder is a legacy application. It calls obsolete endpoints such as `/api/worker/pickups/`, `/api/waste-listings/`, `/api/inventory/`, and `/api/production-batches/` that are not present in the current Swagger contract.

## Connected Live Workflows

- Registration, login, token refresh, logout, role routing, and profile updates
- Worker approval, availability, leave requests, and leave approval/rejection
- User and fertilizer-manager administration
- Vegetable pricing and dynamic provider waste-value estimates
- Multi-item pickup creation, worker assignment, provider confirmation, driver collection, and per-item helper verification
- Provider quantity acceptance/dispute and Admin dispute resolution
- Fertilizer conversion, multi-pickup production batches, provider contributions, production completion, and rich fertilizer inventory
- Buyer stock browsing, ordering, recommendations, ratings, and reviews
- Delivery-driver assignment, delivery status tracking, buyer confirmation, and provider-wage distribution
- Provider payment status, notifications, support tickets, chatbot, and Admin reports

## Verified

- `npm run build`: compiled successfully without warnings
- `npm test -- --watchAll=false`: all tests passed
- Public chatbot endpoint returned HTTP 200
- Protected endpoints correctly returned HTTP 401 without authentication
- No demo route, mock business records, browser-local workflow store, or static dashboard statistics remain in `updated_frontend/src`

## Remaining Backend Contract Limitations

1. Swagger does not document dedicated request/response schemas for custom actions including batch completion, driver assignment, delivery status, wage distribution, pickup confirmation, availability, and chatbot. It reuses broad serializers, including read-only fields. Add explicit action serializers and examples.
2. `/facility-settings/` has no Swagger definition. Document its writable fields and response schema.
3. `/orders/{id}/delivery-events/` has no delivery-event definition. Document event fields such as status, actor, remarks, and timestamp.
4. Fertilizer `image` is read-only and there is no image-upload endpoint. Product images cannot be managed dynamically from the frontend.
5. The Order ViewSet Swagger description says only Admins and Buyers see orders, while the Fertilizer Manager dashboard includes Buyer Orders. Confirm and implement Fertilizer Manager order permissions or remove that module.
6. Fertilizer stock is authentication-protected. A guest homepage cannot display live stock. Add a safe public read-only catalog endpoint only if guest stock display is required.
7. No authenticated test credentials were available during this audit, so protected role workflows were contract-checked and compiled but could not be executed against real accounts.

## Environment Finding

During browser verification, `localhost:3000` served an unrelated “Real-time Patient Monitoring” app. Stop that process and start `updated_frontend` before testing VeggieLoop.
