# Latest Workflow Verification - 2026-06-10

Backend checked: `http://192.168.1.74:8000`

## Confirmed Working

- Buyer login opens the homepage as the only Buyer workspace.
- Buyer `/app` access redirects to `/`.
- Buyer homepage shows live fertilizer stock, ordering, reviews, full order tracking, recommendations, notifications, and profile.
- Buyer order, assignment, out-for-delivery, delivered, and cancelled notifications are visible.
- Delivery Driver receives delivery assignment and delivery-confirmed notifications.
- Admin and role dashboards load live API data and visualizations.
- Frontend production build and automated tests pass.

## Remaining Backend Blockers

### Provider wages are not fully functional

- Admin provider-payment list currently returns zero records.
- New completed batches `#9` and `#10` have empty `contributions`.
- Without batch contribution records, the backend cannot calculate which Provider should receive a share of an order wage pool.

Backend requirement:

1. When a pickup is converted, create one contribution row for its Provider using the final verified quantity.
2. Link that contribution to the created fertilizer batch and pickup.
3. When Admin distributes wages for a completed order, create proportional provider-payment records from the sold fertilizer's eligible batch contributions.
4. Make wage distribution idempotent so the same order cannot create duplicate payments.

### Pickup Driver notification needs verification

- Aiswarya receives delivery assignment notifications.
- Aiswarya's notification list does not contain the earlier Pickup `#21` assignment.

Backend requirement:

- On pickup worker assignment, notify the assigned Driver and Helper as well as the Provider.

## Correct Fertilizer Manager Flow

1. **Received Waste**: open a completed, verified, undisputed pickup and convert it once.
2. **Production Batches**: open the new processing batch and complete it with the produced fertilizer quantity.
3. **Inventory**: confirm stock increased once, then maintain product description, price, availability, and other product details.
4. **Buyer Orders**: monitor fertilizer orders. Admin assigns delivery Drivers.
5. **Settings / Support / Profile**: maintain facility settings, raise support tickets, and update account details.

## Correct Provider Wage Flow

1. Buyer confirms a delivered COD order.
2. Order becomes completed and payment becomes paid.
3. Admin opens **Orders & delivery**, selects the completed order, enters the distributable provider wage pool, and clicks **Distribute wages**.
4. Backend creates proportional provider-payment records using batch contributions.
5. Admin opens **Provider wages** and marks eligible payments paid.
6. Provider opens **Earnings** to see the paid wage.

