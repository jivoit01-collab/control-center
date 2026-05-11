# SAP Integration Implementation Plan

This is the execution plan for connecting SAP Business One to the Control Tower project.

The first functional module will be **Inventory**. HRMS, payroll, employee attendance, leave, external bank APIs, WhatsApp/Slack/Teams, and other non-SAP modules are excluded from this plan because they are not functional in the current project scope.

The integration should remain **read-only** in the first release. The portal should pull, normalize, validate, and display SAP data. It should not write back to SAP yet.

---

## 1. Current Project State

### Frontend

The React prototype exists in:

`C:/Users/gurpa/OneDrive/Desktop/control tower`

Current frontend status:

- Vite + React + TypeScript app exists.
- UI prototype has modules for executive, inventory, finance, banking, mappings, integrations, and audit.
- Data is currently mocked.
- The first real module to connect should be Inventory.

### Backend

The backend folder is:

`C:/Users/gurpa/OneDrive/Desktop/control tower backend`

Current backend status:

- The folder currently contains only `.env`.
- SAP connection configuration exists in `.env`.
- Backend source code still needs to be created or added.

### SAP Access Confirmed

The SAP system is reachable through:

- SAP Business One Service Layer `/b1s/v2`
- SAP HANA read-only access

Configured company databases:

| Company key | Company database / HANA schema | Status |
|---|---|---|
| `COMPANY_DB_JIVO_BEVERAGES` | `TEST_BEVERAGES_15122025` | Service Layer and HANA readable |
| `COMPANY_DB_JIVO_MART` | `TEST_MART_15122025` | Service Layer and HANA readable |
| `COMPANY_DB_JIVO_OIL` | `TEST_OIL_15122025` | Service Layer and HANA readable |

---

## 2. Integration Principles

1. **Inventory first**
   - The first production-quality SAP module should be Inventory because it has clear operational value and validates both SAP Service Layer and HANA reporting access.

2. **Read-only first**
   - No SAP write-back.
   - No raw table updates.
   - No posting goods issue, receipt, transfers, or journal entries from the portal in this phase.

3. **Every number must drill down**
   - KPI -> warehouse/item list -> item detail -> movement/valuation row -> SAP source reference.

4. **Use the right SAP source**
   - Use Service Layer for clean object/document reads.
   - Use HANA for large reporting reads such as stock by warehouse, valuation, and ledger-like movement history.

5. **Company-aware data model**
   - Every synced row must include company database/schema.
   - Same `ItemCode` or `DocNum` may exist in multiple companies, so company must always be part of the key.

6. **Validation before trust**
   - Inventory totals shown in the portal must be compared against SAP reports before business rollout.

---

## 3. Out of Scope

These are not part of the SAP integration implementation plan:

- HRMS integration
- Attendance
- Leave
- Payroll processing
- Payroll cost from HRMS
- Employee document management
- External bank API integration
- Account Aggregator integration
- WhatsApp, Slack, Teams, email notification integrations
- SAP write-back or approvals that post into SAP
- Replacing SAP B1 screens

SAP employee reference data may still be pulled later only for SAP ownership/user mapping, but it is not an HR module.

---

## 4. Target Architecture

### 4.1 Backend Components

Create a backend that contains:

- SAP Service Layer client
- SAP HANA read-only client
- Company configuration loader
- Sync job runner
- Normalized database tables
- Raw payload store
- API routes for the React frontend
- Validation and reconciliation jobs
- Sync logs and error tracking

Recommended backend stack:

- Python FastAPI or Node.js/NestJS
- PostgreSQL or MS SQL Server for normalized app data
- Background jobs for sync tasks
- Redis or a simple job table for retry queues

Since the current backend folder has no source code yet, the first task is backend scaffolding.

### 4.2 Frontend Integration Pattern

The React app should move from mock data to API-backed data gradually:

1. Keep the existing UI layout.
2. Add an API client layer.
3. Add loading, empty, and error states.
4. Replace mock inventory data first.
5. Keep other modules mocked or hidden until their SAP backend is ready.

---

## 5. Inventory Module First

Inventory should be built before finance, sales, purchase, or payments.

### 5.1 Inventory Pages to Make Functional First

| Page | Priority | SAP-backed data |
|---|---:|---|
| Inventory dashboard | P0 | stock value, SKU count, low stock, warehouse value |
| Item master | P0 | item list, item group, status, quantities |
| Item detail | P0 | item master, stock by warehouse, batches, movements |
| Warehouse stock | P0 | stock by warehouse/item |
| Stock movements | P0 | goods receipt, goods issue, stock transfer |
| Inventory valuation | P1 | valuation rows, value by item/warehouse |
| Inventory aging | P1 | last receipt/issue, slow-moving stock |
| Production inventory impact | P2 | production orders, issue/receipt from production |
| Landed cost impact | P2 | landed costs and inventory capitalization |

### 5.2 Inventory SAP Sources

| Area | Service Layer entities | HANA tables/views |
|---|---|---|
| Item master | `Items`, `ItemGroups` | `OITM`, `OITB`, `ITM1` |
| Warehouse master | `Warehouses` | `OWHS` |
| Item stock by warehouse | `Items.ItemWarehouseInfoCollection` | `OITW` |
| Batch details | `BatchNumberDetails` | `OBTN`, `OBTQ` |
| Serial details | `SerialNumberDetails` | `OSRN`, `OSRQ` |
| Goods receipt | `InventoryGenEntries` | `OIGN`, `IGN1` |
| Goods issue | `InventoryGenExits` | `OIGE`, `IGE1` |
| Stock transfer | `StockTransfers` | `OWTR`, `WTR1` |
| Transfer request | `InventoryTransferRequests` | SAP transfer request tables |
| Production order | `ProductionOrders` | `OWOR`, `WOR1` |
| Landed cost | `LandedCosts` | `OIPF`, `IPF1` |
| Valuation | HANA preferred | `OIVL`, `OIVK`, `OILM` |

### 5.3 Inventory Data Already Confirmed in SAP

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| Items / `OITM` | 2,170 | 1,361 | 2,141 |
| Item groups / `OITB` | 10 | 9 | 10 |
| Warehouses / `OWHS` | 37 | 24 | 53 |
| Item-warehouse stock / `OITW` | 79,392 | 32,008 | 107,231 |
| Batch master / `OBTN` | 1,630 | 4,867 | 11,954 |
| Batch quantity / `OBTQ` | 2,819 | 7,939 | 21,497 |
| Stock transfers / `OWTR` | 1,315 | 839 | 6,741 |
| Goods receipts / `OIGN` | 1,050 | 49 | 5,073 |
| Goods issues / `OIGE` | 974 | 43 | 4,969 |
| Production orders / `OWOR` | 1,028 | 7 | 4,910 |
| Inventory valuation / `OIVL` | 26,198 | 92,783 | 172,291 |
| Inventory log / `OILM` | 67,040 | 289,446 | 429,799 |

### 5.4 Inventory Data Model

Create these normalized backend tables first:

| Table | Purpose |
|---|---|
| `sap_company` | Company database/schema registry |
| `sap_sync_run` | Sync history and status |
| `sap_raw_payload` | Raw Service Layer payload snapshots |
| `sap_item_group` | Item groups/categories |
| `sap_item` | Item master |
| `sap_warehouse` | Warehouse master |
| `sap_item_warehouse_stock` | Item stock per warehouse |
| `sap_batch` | Batch master and batch quantity |
| `sap_inventory_document` | Goods receipt, goods issue, stock transfer headers |
| `sap_inventory_document_line` | Inventory document lines |
| `sap_production_order` | Production order header |
| `sap_production_order_line` | Production order lines |
| `sap_landed_cost` | Landed cost header/lines |
| `sap_inventory_valuation` | Valuation rows from HANA |
| `sap_inventory_snapshot` | Periodic stock/value snapshot |
| `sap_source_reference` | Universal SAP source reference |

Every table should include:

- `company_db`
- SAP source key fields
- `last_synced_at`
- `created_at`
- `updated_at`
- `source_hash` or equivalent change-detection value where useful

### 5.5 Inventory Backend APIs

Build these API endpoints first:

| Endpoint | Purpose |
|---|---|
| `GET /api/sap/companies` | List configured SAP companies |
| `GET /api/inventory/dashboard` | KPI cards and chart totals |
| `GET /api/inventory/items` | Paginated item master |
| `GET /api/inventory/items/{company}/{itemCode}` | Item detail |
| `GET /api/inventory/items/{company}/{itemCode}/warehouses` | Stock by warehouse |
| `GET /api/inventory/items/{company}/{itemCode}/batches` | Batch details |
| `GET /api/inventory/items/{company}/{itemCode}/movements` | Item movement history |
| `GET /api/inventory/warehouses` | Warehouse list |
| `GET /api/inventory/warehouses/{company}/{warehouseCode}/stock` | Warehouse stock |
| `GET /api/inventory/movements` | Stock movement list |
| `GET /api/inventory/valuation` | Inventory valuation report |
| `GET /api/inventory/aging` | Inventory aging report |
| `GET /api/sync/sap/inventory/runs` | Inventory sync history |
| `POST /api/sync/sap/inventory/run` | Manual read-only sync trigger |

The manual sync trigger should only pull data. It must not post anything into SAP.

### 5.6 Inventory Sync Jobs

Run inventory sync in this order:

1. Companies
2. Warehouses
3. Item groups
4. Items
5. Item-warehouse stock
6. Batch master and batch quantities
7. Stock transfers
8. Goods receipts
9. Goods issues
10. Production orders
11. Landed costs
12. Inventory valuation rows
13. Inventory dashboard snapshots

Suggested sync frequency:

| Data | Frequency |
|---|---|
| Item groups | Daily |
| Warehouses | Daily |
| Item master | Every 6 hours |
| Item warehouse stock | Every 15-30 minutes |
| Batch quantities | Every 30-60 minutes |
| Goods receipts/issues | Every 30 minutes |
| Stock transfers | Every 30 minutes |
| Production orders | Every 60 minutes |
| Landed costs | Daily |
| Valuation rows | Every 60 minutes, nightly backfill |
| Dashboard snapshots | After each stock/valuation sync |

### 5.7 Inventory Validation Rules

Before users trust the inventory module, build validation checks:

- Item count in portal equals SAP item count for each company.
- Warehouse count in portal equals SAP warehouse count.
- Sum of item warehouse stock matches SAP `OITW`.
- Batch-managed items have batch quantities available where expected.
- Goods receipt/issue/transfer counts match SAP for selected date range.
- Inventory valuation total is reconciled against SAP valuation report.
- Low stock logic is validated against item min stock fields.
- Negative stock is flagged separately.
- Each inventory movement links to SAP company, document, line, and item.

### 5.8 Inventory UI Changes

In the React app:

- Add API client functions.
- Replace mocked inventory cards with API data.
- Replace item table with paginated API data.
- Add filters for company, warehouse, item group, stock status, batch-managed, active/inactive.
- Add item detail route or drawer with:
  - overview
  - stock by warehouse
  - batches
  - stock movements
  - valuation
  - SAP source reference
- Add loading, empty, error, and stale-data states.
- Keep finance, banking, and mappings visually present but mark them as coming later if needed.

---

## 6. Inventory Delivery Timeline

Estimate assumes:

- One backend developer full-time.
- One frontend developer part-time to full-time during UI connection.
- SAP credentials and network access remain stable.
- No SAP write-back.
- No custom approval workflows in phase one.

| Inventory workstream | Estimated time |
|---|---:|
| Backend scaffold and project setup | 1-2 working days |
| SAP Service Layer client | 1 working day |
| HANA read-only client | 1 working day |
| Company-aware sync framework | 2-3 working days |
| Inventory master sync: items, groups, warehouses | 2-3 working days |
| Stock sync: item warehouse stock, batch stock | 2-4 working days |
| Movement sync: receipts, issues, transfers | 3-5 working days |
| Production and landed cost sync | 2-3 working days |
| Valuation and aging sync | 3-5 working days |
| Inventory API endpoints | 2-4 working days |
| React inventory module API integration | 3-5 working days |
| Validation screens/checks | 2-3 working days |
| Testing, UAT fixes, performance tuning | 3-5 working days |

### Inventory Module Total

| Delivery mode | Time |
|---|---:|
| Focused team with backend and frontend overlap | 8-12 calendar days |
| Mostly one developer end-to-end | 14-20 calendar days |

Recommended milestone:

Deliver a usable inventory MVP in **8-12 days**, then spend another **3-5 days** validating valuation and edge cases with SAP users.

---

## 7. SAP Integration Phases After Inventory

After inventory is working and validated, continue with finance, sales, purchase, and payments.

### Phase 2: SAP Finance

Scope:

- Chart of accounts
- Fiscal periods
- Profit centers / cost centers
- Journal entries
- Journal entry lines
- Trial Balance
- General Ledger explorer
- P&L
- Balance Sheet
- Budget vs actual where budgets exist

SAP sources:

- Service Layer: `ChartOfAccounts`, `JournalEntries`, `FinancialYears`, `ProfitCenters`, `Budgets`, `BudgetScenarios`
- HANA: `OACT`, `OJDT`, `JDT1`, `OFPR`, `OPRC`, `OOCR`, `OBGT`, `BGT1`

Estimated time:

| Finance workstream | Estimated time |
|---|---:|
| Master sync: accounts, periods, profit centers | 2-3 working days |
| Journal sync and GL APIs | 3-5 working days |
| Trial Balance | 1-2 working days |
| P&L and Balance Sheet mapping | 3-5 working days |
| Finance frontend API connection | 2-3 working days |
| Validation against SAP reports | 2-4 working days |

Finance total: **6-10 calendar days**.

### Phase 3: SAP Sales and AR

Scope:

- Customers
- Sales orders
- Delivery notes
- AR invoices
- AR credit notes
- Returns
- Receivables summaries
- Customer drill-down

SAP sources:

- Service Layer: `BusinessPartners`, `Orders`, `DeliveryNotes`, `Invoices`, `CreditNotes`, `Returns`
- HANA: `OCRD`, `ORDR`, `RDR1`, `ODLN`, `DLN1`, `OINV`, `INV1`, `ORIN`, `RIN1`, `ORDN`, `RDN1`

Estimated time:

| Sales/AR workstream | Estimated time |
|---|---:|
| Customer and BP sync | 1-2 working days |
| Sales document sync | 2-3 working days |
| AR invoice and credit note APIs | 2-3 working days |
| Receivables reports | 1-2 working days |
| Frontend connection | 2-3 working days |
| Validation and UAT | 1-2 working days |

Sales and AR total: **5-8 calendar days**.

### Phase 4: SAP Purchase and AP

Scope:

- Vendors
- Purchase orders
- GRPOs
- AP invoices
- AP credit notes
- Purchase returns
- Payables summaries
- Vendor drill-down

SAP sources:

- Service Layer: `BusinessPartners`, `PurchaseOrders`, `PurchaseDeliveryNotes`, `PurchaseInvoices`, `PurchaseCreditNotes`, `PurchaseReturns`
- HANA: `OCRD`, `OPOR`, `POR1`, `OPDN`, `PDN1`, `OPCH`, `PCH1`, `ORPC`, `RPC1`, `ORPD`, `RPD1`

Estimated time:

| Purchase/AP workstream | Estimated time |
|---|---:|
| Vendor/BP extension | 1 working day |
| Purchase document sync | 2-3 working days |
| AP invoice and credit note APIs | 2-3 working days |
| Payables reports | 1-2 working days |
| Frontend connection | 2-3 working days |
| Validation and UAT | 1-2 working days |

Purchase and AP total: **5-8 calendar days**.

### Phase 5: SAP Payments and SAP Bank Mapping

Scope:

- Incoming payments
- Vendor payments
- Payment invoice allocations
- SAP bank master
- SAP house bank accounts
- SAP payment-to-invoice drill-down
- SAP side of bank reconciliation

SAP sources:

- Service Layer: `IncomingPayments`, `VendorPayments`, `Banks`, `HouseBankAccounts`
- HANA: `ORCT`, `RCT2`, `OVPM`, `VPM2`, `ODSC`, `DSC1`

Not included:

- External bank statement transactions
- Corporate bank API integration
- Bank statement upload parser

Reason:

SAP currently exposes bank master and payment documents, but SAP `BankStatements` and `BankPages` were empty. Real bank transaction lines need a separate non-SAP banking integration later.

Estimated time:

| Payments workstream | Estimated time |
|---|---:|
| Bank and house bank sync | 1 working day |
| Incoming payment sync | 1-2 working days |
| Vendor payment sync | 1-2 working days |
| Payment allocation links | 1-2 working days |
| Reconciliation support APIs | 2-3 working days |
| Frontend connection | 1-2 working days |
| Validation and UAT | 1-2 working days |

SAP payments and bank mapping total: **4-7 calendar days**.

### Phase 6: SAP Master Data Mapping and Admin

Scope:

- Warehouse to branch/location mapping
- GL account to P&L line mapping
- GL account to Balance Sheet line mapping
- Profit center to department/cost bucket mapping
- House bank account to external bank account mapping placeholder
- Item group to reporting category mapping
- Data quality exceptions

Estimated time:

| Mapping/admin workstream | Estimated time |
|---|---:|
| Mapping data model | 1-2 working days |
| Mapping APIs | 1-2 working days |
| Mapping UI | 2-3 working days |
| Data quality checks | 1-2 working days |
| Validation and UAT | 1-2 working days |

Mapping and admin total: **3-5 calendar days**.

### Phase 7: Integration Control Center

Scope:

- SAP sync run status
- Failed job list
- Retry queue
- Source counts
- Last sync timestamps
- Validation results
- Error logs
- Manual read-only refresh button

Estimated time:

| Control center workstream | Estimated time |
|---|---:|
| Sync log APIs | 1-2 working days |
| Retry handling | 1-2 working days |
| Validation result storage | 1-2 working days |
| Frontend integration center | 2-3 working days |
| Testing and UAT | 1-2 working days |

Integration control center total: **3-5 calendar days**.

---

## 8. Full SAP Integration Timeline

### Sequential Delivery Estimate

If each phase is completed mostly one after another:

| Phase | Estimated calendar time |
|---|---:|
| Inventory first | 8-12 days |
| Finance | 6-10 days |
| Sales and AR | 5-8 days |
| Purchase and AP | 5-8 days |
| SAP payments and bank mapping | 4-7 days |
| Master data mapping/admin | 3-5 days |
| Integration control center | 3-5 days |
| Final hardening, performance, security, UAT | 4-7 days |

Sequential total: **38-62 calendar days**.

### Practical Overlapped Estimate

Some work can overlap after the inventory foundation is built:

- Sales and purchase can share document sync patterns.
- Finance can begin while inventory valuation is being validated.
- Mapping and integration control center can start once sync logging exists.

With overlap and a small team:

| Team shape | Full SAP integration estimate |
|---|---:|
| 1 backend + 1 frontend, limited overlap | 30-45 calendar days |
| 2 backend + 1 frontend + QA/UAT support | 24-35 calendar days |
| Mostly one developer end-to-end | 45-60 calendar days |

Recommended planning number:

**Inventory MVP: 8-12 days**

**Full read-only SAP integration: 30-60 days**

Use **30-60 days** as the realistic project estimate, depending on how much frontend, backend, validation, and UAT can run in parallel.

---

## 9. Recommended Build Order

### Milestone 1: Backend Foundation

Deliver:

- Backend scaffold
- SAP Service Layer client
- HANA read-only client
- Company registry
- Sync run logging
- Raw payload storage
- Health check endpoint

Time: **2-3 days**

### Milestone 2: Inventory MVP

Deliver:

- Item master
- Warehouses
- Item warehouse stock
- Batch stock
- Goods receipts
- Goods issues
- Stock transfers
- Inventory dashboard APIs
- React inventory dashboard and item list connected to backend

Time: **6-9 additional days**

Milestone 1 + 2 total: **8-12 days**

### Milestone 3: Inventory Advanced

Deliver:

- Inventory valuation
- Inventory aging
- Production order impact
- Landed cost impact
- Validation reports
- Performance tuning

Time: **4-7 additional days**

### Milestone 4: Finance Foundation

Deliver:

- Chart of accounts
- Journal entries and lines
- Trial Balance
- GL explorer
- P&L and Balance Sheet mapping foundation

Time: **6-10 days**

### Milestone 5: Sales, Purchase, Payments

Deliver:

- AR and AP document sync
- Sales and purchase document drill-down
- Incoming and vendor payments
- Invoice-payment allocations

Time: **10-15 days with overlap**

### Milestone 6: Mapping, Control Center, Hardening

Deliver:

- Master data mapping screens
- Integration control center
- Validation dashboards
- Error handling and retry queue
- UAT fixes

Time: **7-12 days**

---

## 10. Inventory Acceptance Criteria

The Inventory module should be considered ready only when:

- User can select company and warehouse.
- Inventory dashboard loads from backend APIs.
- Item master is searchable, filterable, and paginated.
- Item detail shows stock by warehouse.
- Batch-managed items show batch data.
- Stock movement list includes receipts, issues, and transfers.
- Movement detail links back to SAP source company and document IDs.
- Low-stock items are calculated and visible.
- Inventory valuation totals are validated against SAP.
- Last sync time is visible on every inventory page.
- Sync failures are visible in the integration control center or sync log endpoint.
- No SAP write-back exists.

---

## 11. Key Risks

| Risk | Impact | Mitigation |
|---|---|---|
| SAP valuation mismatch | Users may not trust inventory numbers | Validate against SAP report before rollout |
| Large HANA tables | Slow dashboards | Use normalized tables, indexes, snapshots, pagination |
| Service Layer pagination/rate limits | Slow initial load | Use background sync and HANA for reporting-heavy reads |
| Company-specific custom fields | Missing context | Store raw payloads and add custom field mapping later |
| Branch mismatch between Service Layer and HANA | Wrong branch reporting | Validate branch source with SAP users |
| Empty SAP bank statements | Reconciliation incomplete | Treat external bank feed as later non-SAP module |
| HRMS not functional | Confusing scope | Keep HRMS out of current SAP implementation |

---

## 12. Immediate Next Steps

1. Decide backend framework: FastAPI or NestJS.
2. Scaffold backend in `control tower backend`.
3. Create secure SAP config loader from `.env`.
4. Implement SAP Service Layer login for all companies.
5. Implement HANA read-only connection.
6. Create database schema for inventory tables.
7. Build inventory sync jobs in the order listed above.
8. Build inventory API endpoints.
9. Connect the React Inventory module to those endpoints.
10. Validate inventory counts and valuation with SAP users.
