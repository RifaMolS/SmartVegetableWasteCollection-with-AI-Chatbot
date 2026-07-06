# VeggieLoop Functionality Test Flow

Use a new pickup request and a new fertilizer stock item for a clean end-to-end test.

## 1. Admin Setup

1. Login as Admin.
2. Approve the Driver and Helper accounts.
3. Add vegetable names and prices.
4. Confirm the Driver and Helper are active and available.

## 2. Provider Pickup

1. Login as Provider.
2. Create a waste request with one or more vegetable items.
3. Login as Admin and open **Pickup assignments**.
4. Assign an available Driver and Helper.
5. Login as Provider and confirm the assignment.
6. Login as Driver and mark the pickup collected.
7. Login as Helper and enter actual quantities.
8. If quantities differ, login as Provider and accept or dispute.
9. If disputed, login as Admin and resolve it.

Expected result: pickup becomes completed.

## 3. Fertilizer Production

1. Login as Fertilizer Manager.
2. Open **Received waste**.
3. Select the completed pickup and fertilizer stock item, then click **Convert** once.
4. Open **Production batches**.
5. Confirm the new batch shows the Provider contribution.
6. Enter produced fertilizer quantity and complete the batch.
7. Open **Fertilizer inventory** and verify stock increased once.

Do not continue to wage testing if the batch says **No provider contributions**. That requires a backend fix.

## 4. Buyer Order And Delivery

1. Login as Buyer.
2. Order the newly produced fertilizer from the homepage marketplace.
3. Login as Admin and open **Orders & delivery**.
4. Assign an available delivery Driver.
5. Login as Driver and open **Fertilizer deliveries**.
6. Start delivery, then mark delivered.
7. Login as Buyer and confirm delivery.

Expected result: order becomes completed and COD payment becomes paid.

## 5. Provider Wage Distribution

1. Login as Admin and open **Orders & delivery**.
2. Select the completed order.
3. Confirm the wage section lists one or more Provider contribution badges.
4. In **Provider wage pool (Rs)**, enter the portion of the paid order value to share with Providers.
   - Example: for an order worth `Rs 500`, entering `100` shares `Rs 100`.
   - The amount must be greater than zero and cannot exceed the order total.
5. Click **Distribute to providers**.
6. Open **Provider wages**.
7. Confirm generated payments and click **Pay**.
8. Login as the contributing Provider and open **Earnings & wages**.

Expected result: payment status is paid and the Provider can see it.

## 6. Notifications

At each step, verify the bell icon:

- Provider receives worker-assignment, verification, dispute, and payment updates.
- Driver receives pickup assignment and delivery assignment updates.
- Helper receives pickup assignment and verification-related updates.
- Buyer receives order and delivery updates.
- Admin receives new request and exception updates.

## Known Backend Data Requirement

Wage distribution only works when the sold fertilizer has completed batches containing provider contribution records. Existing `Vegetable Fertilizer` batches `#9` and `#10` have no contributions, so their orders cannot distribute wages. The backend must create contributions during pickup conversion.

