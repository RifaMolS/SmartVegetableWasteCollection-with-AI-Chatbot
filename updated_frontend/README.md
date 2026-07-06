# VeggieLoop Frontend

Fresh Create React App and Tailwind CSS frontend for the Smart Vegetable Waste Collection and Organic Fertilizer Management System.

## Run

```bash
npm install
npm start
npm test -- --watchAll=false
npm run build
```

The Django network API URL is configured in `.env`:

```env
REACT_APP_API_BASE_URL=http://localhost:8000/api/accounts
REACT_APP_SWAGGER_URL=http://localhost:8000/swagger
```

Start the Django backend on port `8000` before starting the frontend. If the
backend runs on another computer, replace `localhost` in `.env` with that
computer's IP address, then restart the frontend.

## Current Routes

- `/` - Public project experience
- `/login` - Live Django API login
- `/register` - Provider, Buyer, and Worker registration
- `/app` - Authenticated dashboard route

Admin is a Django superuser and does not register. Fertilizer managers are created by Admin. Workers register with a separate Driver or Helper sub-role and require Admin approval.

## Workflow Contract

All backend records should use stable IDs and retain their relationships:

```text
User
→ Waste Request
→ Waste Request Items
→ Pickup Assignment (Driver + Helper)
→ Waste Verification / Dispute
→ Fertilizer Production Batch
→ Fertilizer Inventory
→ Buyer Order
→ Delivery Status Events
→ COD Payment
→ Provider Wage Distribution
```

## Recommended Django API Groups

- `/api/register/`, `/api/login/`, `/api/profile/`
- `/api/admin/workers/approvals/`
- `/api/admin/fertilizer-managers/`
- `/api/vegetables/`, `/api/vegetable-prices/`
- `/api/waste-requests/`, `/api/waste-requests/{id}/items/`
- `/api/pickup-assignments/`
- `/api/waste-verifications/`, `/api/waste-disputes/`
- `/api/production-batches/`, `/api/fertilizers/`
- `/api/orders/`, `/api/orders/{id}/status-events/`
- `/api/notifications/`
- `/api/provider-wages/`
- `/api/reports/`

Update endpoint paths in `src/api/api.js` after the Swagger contracts are available.

## Frontend Folder Structure

```text
src/
├── api/                 Django API client and endpoint groups
├── common/              Home, Login, and Register only
├── dashboard/           Selects and renders the active role module
├── data/                Role labels and navigation configuration
├── layouts/             Authentication and dashboard page shells
├── lib/                 Validation and utility logic
├── modules/
│   ├── admin/           Admin sidebar functionality files
│   ├── provider/        Waste Provider functionality files
│   ├── driver/          Driver functionality files
│   ├── helper/          Helper functionality files
│   ├── fertilizer/      Fertilizer Manager functionality files
│   └── buyer/           Buyer functionality files
└── shared/              Reusable UI and cross-role display components
```

Each sidebar option maps to a named file inside its role folder. Role modules do not import private functionality from other role folders.

## Provider Wage Rule

After delivery and COD completion, Admin enters a distributable provider-wage pool. The system splits it among all providers whose verified waste contributed to that fertilizer batch:

```text
provider wage =
provider verified contribution value
÷ total batch contribution value
× distributable wage pool
```
