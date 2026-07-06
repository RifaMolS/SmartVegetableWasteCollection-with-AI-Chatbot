# Urgent Backend Inventory And Provider Wage Fix

Give this file to the backend developer before final delivery.

## Live Findings On 2026-06-11

- Creating a fertilizer product without a slug returns HTTP 500:

  `UNIQUE constraint failed: accounts_fertilizerstock.slug`

- The serializer accepts blank `slug`, while the database requires it to be unique.
- Product `#8` currently has an empty slug.
- Batch contributions are now created correctly for recent converted pickups.
- Provider payments do not identify the exact batch contribution or stock allocation used for an order.
- Wage distribution currently finds historical contributions by fertilizer product. This can reuse the same contribution for multiple orders and pay it repeatedly.

## 1. Fix Fertilizer Slugs

- Make `slug` read-only in the API serializer.
- Generate it in the backend from `name`.
- Guarantee uniqueness by adding a deterministic suffix when necessary.
- Return HTTP 400 for duplicate product names instead of leaking an `IntegrityError`.
- Run a data migration to populate unique slugs for existing blank/null records.

Example model behavior:

```python
from django.utils.text import slugify

def save(self, *args, **kwargs):
    if not self.slug:
        base = slugify(self.name) or "fertilizer"
        candidate = base
        suffix = 2
        while FertilizerStock.objects.exclude(pk=self.pk).filter(slug=candidate).exists():
            candidate = f"{base}-{suffix}"
            suffix += 1
        self.slug = candidate
    super().save(*args, **kwargs)
```

## 2. Separate Product Catalog From Produced Inventory

`FertilizerStock` should represent a product/catalog record. A new product intended for waste conversion must start with `quantity_kg = 0`.

Required rules:

- Converting a pickup creates one processing batch and its provider contributions.
- Conversion must not increase sellable product stock.
- Completing a batch increases sellable stock exactly once.
- Duplicate conversion and duplicate completion must return HTTP 400.
- Use `transaction.atomic()` and `select_for_update()` for stock-changing operations.

Recommended database constraints:

```text
Unique BatchContribution(batch, pickup_task)
Unique production batch pickup link for each pickup task
```

## 3. Add Traceable Produced Stock Lots

The backend must know which production batches supplied each buyer order. Product-level totals are insufficient for correct wages.

Add a produced-stock lot or allocation model:

```text
ProductionStockLot
- id
- fertilizer_stock
- fertilizer_batch (unique)
- produced_quantity_kg
- remaining_quantity_kg
- created_at

OrderStockAllocation
- id
- order
- production_stock_lot
- allocated_quantity_kg

Unique(order, production_stock_lot)
```

When an order is created:

1. Lock available lots for the selected fertilizer.
2. Allocate the ordered quantity using FIFO.
3. Reduce each lot's `remaining_quantity_kg`.
4. Reduce aggregate `FertilizerStock.quantity_kg`.
5. Save `OrderStockAllocation` rows atomically.

When an eligible order is cancelled, restore each allocation exactly once.

## 4. Calculate Wages Only From The Order's Allocated Lots

Do not use every historical contribution for the fertilizer product.

For each order:

1. Read only the `OrderStockAllocation` rows belonging to that order.
2. Find contributions from those allocated production batches.
3. Weight each contribution by the portion of its batch allocated to the order.
4. Split the distributable pool using those weighted values.

Formula:

```text
allocated contribution value =
batch contribution value
* order allocated quantity from batch
/ batch produced quantity

provider wage =
provider allocated contribution value
/ total allocated contribution value for this order
* distributable pool
```

Every `ProviderPayment` must store either:

```text
order_stock_allocation
batch_contribution
```

or use a separate payment-allocation join table. The API must return these references.

Required constraints:

```text
Unique ProviderPayment(order, provider)
Unique wage distribution record per order
```

The distribution endpoint must:

- Allow only completed and paid orders.
- Reject a second distribution for the same order with HTTP 400.
- Never reuse more batch quantity than the order allocation.
- Round amounts so the final payments total exactly the distributable pool.
- Create payments and the distribution marker in one atomic transaction.

## 5. Repair Existing Data

- Populate the blank slug for Product `#8`.
- Keep Product `#9` (`Urea Fertilizer`) with zero stock until a real batch is completed.
- Create produced-stock lots for existing completed batches using their produced quantities.
- Reconcile existing product totals against completed batches, orders, and cancellations.
- Link existing Provider Payments to exact order allocations where possible.
- Flag payments that cannot be traced; do not silently reuse those contributions.

## Required Automated Tests

1. Creating two different fertilizer products succeeds and produces unique nonblank slugs.
2. Converting one pickup twice does not create a second batch or contribution.
3. Completing one batch twice does not add stock twice.
4. One order allocates exact quantities from production lots.
5. Cancelling restores the exact allocated quantities once.
6. Wage distribution uses only batches allocated to that order.
7. A contribution cannot be paid repeatedly merely because another order sells the same fertilizer product.
8. Repeating wage distribution creates no duplicate payments.
9. Concurrent order creation cannot oversell stock.
10. Concurrent wage distribution cannot duplicate payments.

