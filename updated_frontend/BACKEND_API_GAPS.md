# Backend Work Still Needed

Use the current live Swagger contract as the baseline:

`http://192.168.1.8:8000/swagger.json`

## Required Contract Improvements

1. Add explicit Swagger request/response serializers for all custom actions:
   - pickup confirmation and conversion
   - worker availability
   - batch completion
   - order driver assignment, cancellation, delivery status, confirmation, and wage distribution
   - provider dispute response and Admin resolution
   - provider payment mark-paid
   - chatbot
2. Add a documented `FacilitySettings` serializer.
3. Add a documented `DeliveryEvent` serializer.
4. Add a fertilizer product image upload/update endpoint.
5. Confirm Fertilizer Manager permissions for listing and managing buyer orders.
6. Add a public read-only fertilizer catalog endpoint only if unauthenticated homepage stock is required.

## Backend QA Required

Run an authenticated role-by-role integration test for Admin, Provider, Driver, Helper, Fertilizer Manager, and Buyer. Verify permissions, queryset filtering, action payload validation, notifications, atomic stock updates, and provider wage calculations.
