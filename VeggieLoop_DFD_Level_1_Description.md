# VeggieLoop DFD Level 1 Description

## External Entities

| Entity | Main Data Exchanged |
|---|---|
| Waste Provider | Registration, waste requests, worker confirmation, quantity-review decisions, wage status |
| Admin | User approvals, worker assignments, dispute resolutions, delivery assignments, wage actions, reports |
| Driver and Helper | Pickup collection status, measured quantities, delivery updates, leave and support requests |
| Fertilizer Manager | Waste conversion, production completion, fertilizer catalog and stock management |
| Buyer | Fertilizer orders, recommendations, reviews, delivery confirmation, COD status |

## Level 1 Processes

| Process | Description |
|---|---|
| 1.0 Manage Users, Roles and Worker Approvals | Handles registration, authentication, profiles, role permissions, worker approvals, and availability. |
| 2.0 Manage Waste Requests and Pickup Assignments | Stores provider waste requests and allows Admin to assign Driver and Helper workers. |
| 3.0 Verify Quantities and Resolve Disputes | Records Helper measurements, quantity differences, Provider responses, and Admin resolutions. |
| 4.0 Convert Waste and Manage Production Batches | Converts completed verified pickups into traceable fertilizer batches and provider contributions. |
| 5.0 Manage Fertilizer Inventory and Marketplace | Maintains fertilizer products, stock, reviews, recommendations, and stock requests. |
| 6.0 Manage Orders, Delivery and COD Confirmation | Processes buyer orders, stock allocation, Driver delivery updates, Buyer confirmation, and COD completion. |
| 7.0 Distribute Provider Wages and Generate Reports | Calculates contribution-based Provider payments and supplies Admin reporting data. |
| 8.0 Manage Notifications, Leaves and Support | Stores workflow notifications, worker leaves, and support tickets across all roles. |

## Consolidated Data Stores And Tables

| Store | Main Backend Tables / Records |
|---|---|
| D1 | Users, profiles, worker approvals, worker availability, worker leaves |
| D2 | Vegetables, vegetable prices, pickup tasks, pickup task items |
| D3 | Waste verifications, verification items, waste disputes |
| D4 | Fertilizer batches, batch contributions |
| D5 | Fertilizer stock, fertilizer reviews, recommendations, fertilizer stock requests |
| D6 | Orders, delivery events, production stock lots, order stock allocations, COD payment status |
| D7 | Provider payments, notifications, support tickets, reports data |

## Main End-to-End Data Flow

```text
Waste Provider creates waste request
-> Admin assigns Driver and Helper
-> Provider confirms workers
-> Driver collects waste
-> Helper verifies quantities
-> Provider/Admin resolve any quantity dispute
-> Fertilizer Manager converts waste into a production batch
-> Completed batch increases fertilizer stock
-> Buyer orders fertilizer
-> Admin assigns delivery Driver
-> Driver delivers order
-> Buyer confirms delivery and COD payment
-> Admin distributes Provider wages
-> Notifications and reports are generated throughout the workflow
```

