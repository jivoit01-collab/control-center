# SAP Implementation Plan for Control Tower

This plan is based on the SAP connection details found in the sibling backend folder:

`../control tower backend/.env`

No credentials are copied into this document. The backend folder currently contains only environment configuration, not backend source code.

The SAP system was checked through two read paths:

1. **SAP Business One Service Layer `/b1s/v2`**
   - Login worked for all configured company databases.
   - Metadata was readable for all configured company databases.
   - Service Layer should be the primary source for documents, master data, and source-safe object access.

2. **SAP HANA read-only catalog**
   - HANA schemas and SAP B1 physical tables/views were readable.
   - HANA should be used for reporting-heavy reads, stock-by-warehouse snapshots, inventory valuation, and ledger queries where Service Layer becomes too slow.

The first portal version should stay **read-only**. Every SAP-derived number should store source company, source object, `DocEntry` / `DocNum` / table key, and last sync time so it can drill back to the SAP record.

---

## 1. Connected SAP Companies

These are the company databases configured and successfully readable.

| Config key | HANA schema / company database | Service Layer status | HANA status |
|---|---:|---:|---:|
| `COMPANY_DB_JIVO_BEVERAGES` | `TEST_BEVERAGES_15122025` | Login OK | Read OK |
| `COMPANY_DB_JIVO_MART` | `TEST_MART_15122025` | Login OK | Read OK |
| `COMPANY_DB_JIVO_OIL` | `TEST_OIL_15122025` | Login OK | Read OK |

Service Layer metadata size:

| Company | Service Layer entity sets | Relevant SAP object matches |
|---|---:|---:|
| Beverages | 348 | 129 |
| Mart | 346 | 129 |
| Oil | 350 | 130 |

HANA catalog size:

| HANA schema | Tables | Views |
|---|---:|---:|
| `TEST_BEVERAGES_15122025` | 3,064 | 214 |
| `TEST_MART_15122025` | 3,047 | 238 |
| `TEST_OIL_15122025` | 3,113 | 289 |

---

## 2. Data Source Strategy

Use both SAP read paths, but with clear ownership.

| Use case | Preferred source | Reason |
|---|---|---|
| Document headers and lines | Service Layer | Stable object API with nested document lines |
| Master data | Service Layer | Clean source IDs and object structure |
| Stock by warehouse | HANA `OITW` plus Service Layer `Items` | Large matrix; HANA is faster |
| Inventory valuation | HANA `OIVL`, `OIVK`, document tables | Reporting-heavy and ledger-like |
| General ledger explorer | HANA `OJDT`, `JDT1` plus Service Layer `JournalEntries` | Fast filtering and drill-down |
| P&L / Balance Sheet / Trial Balance | HANA ledger and chart of accounts | Needs aggregation by account, date, branch, cost center |
| Payment-to-invoice links | Service Layer payments plus HANA payment tables | Service Layer has nested payment invoice allocations |
| Custom reporting views | HANA views | Several useful SAP B1 and custom views already exist |

Important rule:

Do not write directly to SAP tables. Future write-back, if ever needed, should use SAP-approved APIs.

---

## 3. SAP Master Data We Will Pull

### 3.1 Company, Branch, Fiscal Period

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Company database | Login company DB | Schema name | Company selector and data partition |
| Branch / business place | `Branches` | `OBPL` | Branch filter, document branch, P&L by branch |
| Fiscal periods | `FinancialYears` | `OFPR` | Date filters, financial year, posting period |

Observed data:

| Table/entity | Beverages | Mart | Oil |
|---|---:|---:|---:|
| Service Layer `Branches` | 1 | 1 | 1 |
| HANA `OBPL` | 6 | 8 | 6 |
| `FinancialYears` / `OFPR` | 2 / 24 | 2 / 24 | 3 / 25 |

Note: branch counts differ between Service Layer `Branches` and HANA `OBPL`. For branch-wise reporting, validate which source reflects the active business places users expect.

### 3.2 Item Master and Item Groups

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Item master | `Items` | `OITM` | Item list, item detail, stock reports |
| Item groups | `ItemGroups` | `OITB` | Category filters and inventory grouping |
| Item prices | `Items.ItemPrices` | `ITM1` | Price list and margin context |
| Item warehouse stock | `Items.ItemWarehouseInfoCollection` | `OITW` | Warehouse stock, committed, ordered, available |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `Items` / `OITM` | 2,170 | 1,361 | 2,141 |
| `ItemGroups` / `OITB` | 10 | 9 | 10 |
| `OITW` item-warehouse rows | 79,392 | 32,008 | 107,231 |
| `ITM1` price rows | 21,700 | 13,610 | 21,410 |

Fields to sync:

- `ItemCode`
- `ItemName`
- `ForeignName`
- `ItemsGroupCode`
- `BarCode`
- `PurchaseItem`
- `SalesItem`
- `InventoryItem`
- `IncomeAccount`
- `ExpanseAccount`
- `Mainsupplier`
- `QuantityOnStock`
- `QuantityOrderedFromVendors`
- `QuantityOrderedByCustomers`
- `ManageBatchNumbers`
- `ManageSerialNumbers`
- `Valid`
- `Frozen`
- `MovingAveragePrice`
- Warehouse rows: `WarehouseCode`, `InStock`, `Committed`, `Ordered`, `StandardAveragePrice`, `InventoryAccount`, `CostAccount`, `TransferAccount`, `RevenuesAccount`

### 3.3 Warehouses, Bins, Batches, Serials

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Warehouses | `Warehouses` | `OWHS` | Warehouse dashboard and filters |
| Bin locations | `BinLocations` | `OBIN`, `OBTL` | Later only; no bin rows found |
| Batch numbers | `BatchNumberDetails` | `OBTN`, `OBTQ` | Batch stock, expiry, manufacturing dates |
| Serial numbers | `SerialNumberDetails` | `OSRN`, `OSRQ` | Later only; no serial rows found |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `Warehouses` / `OWHS` | 37 | 24 | 53 |
| `BinLocations` / `OBIN` | 0 | 0 | 0 |
| `BatchNumberDetails` / `OBTN` | 1,630 | 4,867 | 11,954 |
| `OBTQ` batch quantity rows | 2,819 | 7,939 | 21,497 |
| `SerialNumberDetails` / `OSRN` | 0 | 0 | 0 |

Fields to sync:

- Warehouse: `WarehouseCode`, `WarehouseName`, `Location`, `City`, `State`, `Country`, `Inactive`, `StockAccount`, `CostOfGoodsSold`, `TransfersAcc`, `EnableBinLocations`
- Batch: `ItemCode`, `ItemDescription`, `Batch`, `Status`, `AdmissionDate`, `ManufacturingDate`, `ExpirationDate`, `SystemNumber`, custom fields such as `U_BaseType`, `U_BaseEntry`, `U_CardCode`

### 3.4 Business Partners

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Customers and vendors | `BusinessPartners` | `OCRD` | Customer/vendor drill-down |
| BP groups | `BusinessPartnerGroups` | `OCRG` | Customer/vendor grouping |
| BP addresses | `BusinessPartners.BPAddresses` | `CRD1` | Ship-to/bill-to context |
| BP bank accounts | `BusinessPartners.BPBankAccounts` | `OCRB` | Payment and bank reconciliation context |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `BusinessPartners` / `OCRD` | 2,618 | 2,142 | 3,094 |
| `BusinessPartnerGroups` / `OCRG` | 45 | 45 | 47 |
| `CRD1` address rows | 10,737 | 10,893 | 11,916 |
| `OCRB` BP bank rows | 1,141 | 835 | 1,637 |

Fields to sync:

- `CardCode`
- `CardName`
- `CardType`
- `GroupCode`
- `Phone1`
- `EmailAddress`
- `Currency`
- `SalesPersonCode`
- `PayTermsGrpCode`
- `CreditLimit`
- `CurrentAccountBalance`
- `OpenOrdersBalance`
- `Valid`
- `Frozen`
- Address and bank-account child collections

### 3.5 Finance Master Data

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Chart of accounts | `ChartOfAccounts` | `OACT` | P&L, Balance Sheet, Trial Balance, GL explorer |
| Profit centers / cost centers | `ProfitCenters` | `OPRC`, `OOCR` | Cost center filters and allocations |
| Projects | `Projects` | Project tables | Later only; no project rows found |
| Budgets | `Budgets`, `BudgetScenarios` | `OBGT`, `BGT1` | Budget vs actual |
| Account categories | `AccountCategory` | SAP internal | Report mapping |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `ChartOfAccounts` / `OACT` | 730 | 1,036 | 1,273 |
| `ProfitCenters` / `OPRC` | 157 | 141 | 176 |
| `OOCR` distribution rules | 152 | 136 | 171 |
| `Projects` | 0 | 0 | 0 |
| `Budgets` / `OBGT` | 161 | 0 | 156 |
| `BGT1` budget lines | 1,932 | 0 | 1,872 |
| `BudgetScenarios` | 116 | 1 | 122 |
| `AccountCategory` | 54 | 54 | 54 |

Fields to sync:

- Account: `Code`, `Name`, `Balance`, `AccountLevel`, `FatherAccountKey`, `AccountType`, `AcctCurrency`, `ActiveAccount`, `CashAccount`, `BudgetAccount`, `Category`, `BPLID`, `BPLName`, `ValidFor`, `FrozenFor`
- Profit center: `CenterCode`, `CenterName`, `GroupCode`, `InWhichDimension`, `EffectiveFrom`, `EffectiveTo`, `Active`, `CenterOwner`
- Budget: `BudgetScenario`, `AccountCode`, `StartofFiscalYear`, budget line collection, debit/credit totals

### 3.6 Banks and House Bank Accounts

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Bank master | `Banks` | `ODSC` | Bank account mapping |
| House bank accounts | `HouseBankAccounts` | `DSC1` | SAP bank GL mapping |
| Bank statements | `BankStatements`, `BankPages` | SAP bank statement tables | Currently empty |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `Banks` / `ODSC` | 58 | 55 | 64 |
| `HouseBankAccounts` / `DSC1` | 3 | 1 | 5 |
| `BankStatements` | 0 | 0 | 0 |
| `BankPages` | 0 | 0 | 0 |

Fields to sync:

- Bank: `BankCode`, `BankName`, `SwiftNo`, `IBAN`, `CountryCode`
- House bank: `BankCode`, `AccNo`, `Branch`, `GLAccount`, `IBAN`, `AccountName`, `IncomingPaymentSeries`, `OutgoingPaymentSeries`, `JournalEntrySeries`

Important: SAP has bank master and house-bank setup, but no SAP bank statement rows were found. External bank feeds will still need a separate banking connector or statement upload.

### 3.7 SAP Employees, Salespersons, Payment Terms, Tax

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| SAP employees | `EmployeesInfo` | `OHEM` | SAP user/person mapping, not full HRMS |
| Salespersons | `SalesPersons` | `OSLP` | Sales owner filters |
| Payment terms | `PaymentTermsTypes` | SAP payment terms | Receivables/payables aging |
| Tax and withholding | Tax/withholding entities | `OSTC`, `OWHT` | GST/tax reporting context |
| Users | Service Layer user entities / HANA | `OUSR` | Audit attribution and created-by mapping |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `EmployeesInfo` / `OHEM` | 15 | 1 | 17 |
| `SalesPersons` / `OSLP` | 64 | 40 | 124 |
| `PaymentTermsTypes` | 28 | 28 | 29 |
| `OSTC` tax codes | 24 | 24 | 22 |
| `OWHT` withholding tax | 8 | 14 | 10 |
| `OUSR` SAP users | 49 | 50 | 52 |

Important: SAP employee data is small and should not be treated as the main HRMS source. It is useful for mapping SAP users, salespersons, document owners, and employee/vendor references.

### 3.8 Custom SAP User Tables / Objects

Service Layer metadata exposes custom `U_` entity sets.

| Company | Custom entity sets found |
|---|---|
| Beverages | `U_SERVER`, `U_UNE_CONF`, `U_UNE_MULTILOC`, `U_UNE_USERSEL`, `U_UNE_USERSELTAX`, `U_UTL_CARES`, `U_UTL_CONF`, `U_UTL_EXRES`, `U_UTL_LICENSE`, `U_UTL_UPDTRES`, `U_UTL_VURES` |
| Mart | `U_SERVER`, `U_UNE_USERSEL`, `U_UNE_USERSELTAX`, `U_UTL_CARES`, `U_UTL_CONF`, `U_UTL_EXRES`, `U_UTL_LICENSE`, `U_UTL_UPDTRES`, `U_UTL_VURES` |
| Oil | `U_SERVER`, `U_UNE_CONF`, `U_UNE_MULTILOC`, `U_UNE_USERSEL`, `U_UNE_USERSELTAX`, `U_UTL_CARES`, `U_UTL_CONF`, `U_UTL_EXRES`, `U_UTL_LICENSE`, `U_UTL_UPDTRES`, `U_UTL_VURES` |

These should be inspected before deciding whether they belong in the portal. Likely uses include tax selection, multi-location configuration, utility configuration, update/license metadata, and custom operational reports.

---

## 4. SAP Transaction Data We Will Pull

### 4.1 Inventory Transactions

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Goods receipts | `InventoryGenEntries` | `OIGN`, `IGN1` | Stock increases and adjustment receipts |
| Goods issues | `InventoryGenExits` | `OIGE`, `IGE1` | Stock decreases and consumption |
| Stock transfers | `StockTransfers` | `OWTR`, `WTR1` | Warehouse transfer trail |
| Transfer requests | `InventoryTransferRequests` | Request tables | Requested transfers and pending movement |
| Production orders | `ProductionOrders` | `OWOR`, `WOR1` | Production issue/receipt trail |
| Landed costs | `LandedCosts` | `OIPF`, `IPF1` | Cost capitalization and inventory valuation |
| Inventory valuation layers | HANA only | `OIVL`, `OIVK` | Valuation, item ledger, inventory aging |
| Inventory log/message layer | HANA only | `OILM` | Movement support and advanced tracing |
| Inventory counting/posting/opening | `InventoryCountings`, `InventoryPostings`, `InventoryOpeningBalances` | SAP tables | Currently empty |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `StockTransfers` / `OWTR` | 1,315 | 839 | 6,741 |
| `WTR1` stock transfer lines | 3,719 | 5,255 | 26,886 |
| `InventoryTransferRequests` | 55 | 583 | 754 |
| `InventoryGenEntries` / `OIGN` | 1,050 | 49 | 5,073 |
| `IGN1` goods receipt lines | 2,501 | 219 | 11,122 |
| `InventoryGenExits` / `OIGE` | 974 | 43 | 4,969 |
| `IGE1` goods issue lines | 4,857 | 241 | 33,293 |
| `ProductionOrders` / `OWOR` | 1,028 | 7 | 4,910 |
| `WOR1` production order lines | 5,335 | 8 | 32,515 |
| `LandedCosts` / `OIPF` | 5 | 0 | 373 |
| `IPF1` landed cost lines | 14 | 0 | 381 |
| `OIVL` valuation rows | 26,198 | 92,783 | 172,291 |
| `OIVK` valuation key rows | 33,599 | 119,402 | 220,690 |
| `OILM` inventory log rows | 67,040 | 289,446 | 429,799 |
| `InventoryCountings` | 0 | 0 | 0 |
| `InventoryPostings` | 0 | 0 | 0 |
| `InventoryOpeningBalances` | 0 | 0 | 0 |

Fields to sync:

- Common document header: `DocEntry`, `DocNum`, `DocDate`, `DocDueDate`, `CardCode`, `CardName`, `DocTotal`, `DocCurrency`, `Reference1`, `Reference2`, `Comments`, `JournalMemo`, `Series`, `TaxDate`, `CreationDate`, `UpdateDate`, `TransNum`
- Document lines: `LineNum`, `ItemCode`, `ItemDescription`, `Quantity`, `Price`, `Currency`, `WarehouseCode`, `FromWarehouseCode`, `AccountCode`, `CostingCode`, `ProjectCode`, `BaseType`, `BaseEntry`, `BaseLine`
- Stock transfer header: `FromWarehouse`, `ToWarehouse`, `BPLID`, `BPLName`, `DocumentStatus`
- Production order: `AbsoluteEntry`, `DocumentNumber`, `ItemNo`, `ProductionOrderStatus`, `PlannedQuantity`, `CompletedQuantity`, `RejectedQuantity`, `PostingDate`, `DueDate`, `Warehouse`, `TransactionNumber`

### 4.2 Finance and General Ledger

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Journal entries | `JournalEntries` | `OJDT`, `JDT1` | GL explorer, P&L, Balance Sheet, Trial Balance |
| Chart of accounts | `ChartOfAccounts` | `OACT` | Account hierarchy and report mapping |
| Fiscal periods | `FinancialYears` | `OFPR` | Period filters and financial close |
| Budgets | `Budgets`, `BudgetScenarios` | `OBGT`, `BGT1` | Budget vs actual |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `JournalEntries` / `OJDT` | 14,606 | 41,391 | 94,665 |
| `JDT1` journal lines | 53,482 | 228,607 | 368,110 |
| `ChartOfAccounts` / `OACT` | 730 | 1,036 | 1,273 |
| `OFPR` fiscal periods | 24 | 24 | 25 |

Fields to sync:

- Journal header: `JdtNum`, `Number`, `ReferenceDate`, `TaxDate`, `DueDate`, `Memo`, `Reference`, `Reference2`, `Reference3`, `TransactionCode`, `ProjectCode`, `BaseReference`, `DocumentType`, `Series`
- Journal lines: `Line_ID`, `AccountCode`, `Debit`, `Credit`, `FCDebit`, `FCCredit`, `FCCurrency`, `ShortName`, `ContraAccount`, `LineMemo`, `Reference1`, `Reference2`, `CostingCode`, `CostingCode2`, `CostingCode3`, `CostingCode4`, `CostingCode5`, `ProjectCode`, `TaxGroup`

Report outputs to build from this:

- Trial Balance
- General Ledger explorer
- P&L by date range
- Balance Sheet as of date
- Account movement by branch/cost center
- Budget vs actual where budgets exist

### 4.3 Sales Documents

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Sales orders | `Orders` | `ORDR`, `RDR1` | Open sales pipeline and committed inventory |
| Deliveries | `DeliveryNotes` | `ODLN`, `DLN1` | Fulfilment and stock issue trail |
| AR invoices | `Invoices` | `OINV`, `INV1` | Revenue, receivables, customer drill-down |
| AR credit notes | `CreditNotes` | `ORIN`, `RIN1` | Revenue reversal and customer credits |
| Returns | `Returns` | `ORDN`, `RDN1` | Customer returns and inventory impact |
| Down payments | `DownPayments` | SAP tables | Currently empty |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `Orders` / `ORDR` | 3,180 | 5,579 | 10,654 |
| `RDR1` order lines | 11,243 | 25,561 | 54,817 |
| `DeliveryNotes` / `ODLN` | 291 | 4,116 | 2,623 |
| `DLN1` delivery lines | 781 | 41,292 | 23,247 |
| `Invoices` / `OINV` | 3,051 | 17,286 | 25,207 |
| `INV1` invoice lines | 8,613 | 117,693 | 80,900 |
| `CreditNotes` / `ORIN` | 269 | 3,399 | 4,997 |
| `RIN1` credit note lines | 572 | 21,671 | 11,991 |
| `Returns` / `ORDN` | 133 | 1,290 | 1,450 |
| `RDN1` return lines | 243 | 9,768 | 6,747 |
| `DownPayments` | 0 | 0 | 0 |

Fields to sync:

- Common header: `DocEntry`, `DocNum`, `DocDate`, `DocDueDate`, `CardCode`, `CardName`, `DocTotal`, `DocCurrency`, `DocRate`, `SalesPersonCode`, `BPLID`, `BPLName`, `TransNum`, `DocumentStatus`, `Cancelled`
- Lines: `LineNum`, `ItemCode`, `ItemDescription`, `Quantity`, `Price`, `WarehouseCode`, `AccountCode`, `CostingCode`, `ProjectCode`, `BaseType`, `BaseEntry`, `BaseLine`, tax fields

### 4.4 Purchase and AP Documents

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Purchase orders | `PurchaseOrders` | `OPOR`, `POR1` | Procurement pipeline and ordered stock |
| Goods receipt PO | `PurchaseDeliveryNotes` | `OPDN`, `PDN1` | Stock receipts and vendor trail |
| AP invoices | `PurchaseInvoices` | `OPCH`, `PCH1` | Expenses, payables, vendor drill-down |
| AP credit notes | `PurchaseCreditNotes` | `ORPC`, `RPC1` | Vendor credit and expense reversal |
| Purchase returns | `PurchaseReturns` | `ORPD`, `RPD1` | Stock return to vendor |
| Purchase requests | `PurchaseRequests` | SAP tables | Currently empty |
| Purchase quotations | `PurchaseQuotations` | SAP tables | Currently empty |
| Purchase down payments | `PurchaseDownPayments` | SAP tables | Currently empty |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `PurchaseOrders` / `OPOR` | 864 | 1,285 | 2,898 |
| `POR1` purchase order lines | 2,278 | 10,892 | 7,205 |
| `PurchaseDeliveryNotes` / `OPDN` | 2,806 | 1,713 | 7,682 |
| `PDN1` GRPO lines | 4,473 | 9,897 | 16,469 |
| `PurchaseInvoices` / `OPCH` | 2,181 | 2,512 | 11,073 |
| `PCH1` AP invoice lines | 6,637 | 13,322 | 26,563 |
| `PurchaseCreditNotes` / `ORPC` | 179 | 501 | 1,120 |
| `RPC1` AP credit note lines | 328 | 2,065 | 1,945 |
| `PurchaseReturns` / `ORPD` | 21 | 47 | 50 |
| `RPD1` purchase return lines | 33 | 486 | 66 |
| `PurchaseRequests` | 0 | 0 | 0 |
| `PurchaseQuotations` | 0 | 0 | 0 |
| `PurchaseDownPayments` | 0 | 0 | 0 |

### 4.5 Payments and SAP Banking

| Business object | Service Layer entity | HANA tables | Portal use |
|---|---|---|---|
| Incoming payments | `IncomingPayments` | `ORCT`, `RCT2` | Customer receipt matching |
| Vendor payments | `VendorPayments` | `OVPM`, `VPM2` | Supplier payment matching |
| Checks | `ChecksforPayment` | Check tables | Currently empty |
| Credit card payments | `CreditCardPayments` | Credit card tables | Currently empty |
| Bank master and house bank | `Banks`, `HouseBankAccounts` | `ODSC`, `DSC1` | SAP bank account mapping |

Observed data:

| Object/table | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `IncomingPayments` / `ORCT` | 2,261 | 6,917 | 10,735 |
| `RCT2` incoming payment invoice links | 2,007 | 6,238 | 11,508 |
| `VendorPayments` / `OVPM` | 1,359 | 1,235 | 9,755 |
| `VPM2` vendor payment invoice links | 1,321 | 1,617 | 7,760 |
| `ChecksforPayment` | 0 | 0 | 0 |
| `CreditCardPayments` | 0 | 0 | 0 |

Fields to sync:

- Payment header: `DocEntry`, `DocNum`, `DocDate`, `CardCode`, `CardName`, `DocCurrency`, `CashAccount`, `CashSum`, `TransferAccount`, `TransferSum`, `TransferDate`, `TransferReference`, `BankCode`, `BankAccount`, `CounterReference`, `PaymentReferenceNo`, `JournalRemarks`, `ProjectCode`, `Cancelled`, `ControlAccount`
- Payment allocations: `PaymentInvoices`, `LineNum`, `DocEntry`, `DocNum`, `SumApplied`, `InvoiceType`, `InstallmentId`, `DistributionRule`

Important: SAP payment documents can be linked to SAP invoices and journal entries. Actual bank statement lines are not present in SAP, so the portal bank transaction feed must still come from bank API/statement upload.

### 4.6 Fixed Assets

| Business object | Service Layer entity | Portal use |
|---|---|---|
| Asset classes | `AssetClasses` | Asset configuration reference |
| Asset groups | `AssetGroups` | Later only |
| Asset capitalization | `AssetCapitalization` | Later only |
| Asset retirement | `AssetRetirement` | Later only |
| Asset transfer | `AssetTransfer` | Later only |

Observed data:

| Object | Beverages | Mart | Oil |
|---|---:|---:|---:|
| `AssetClasses` | 3 | 3 | 3 |
| `AssetGroups` | 0 | 0 | 0 |
| `AssetCapitalization` | 0 | 0 | 0 |
| `AssetRetirement` | 0 | 0 | 0 |
| `AssetTransfer` | 0 | 0 | 0 |

Fixed assets should be out of MVP scope unless management needs asset reporting.

---

## 5. SAP Views We Can Use

Each HANA schema has SAP B1 views and custom views that may help reporting.

Common useful SAP B1 views:

- `B1_DocItemView`
- `B1_DocJournalEntryView`
- `B1_DocLinkedDownpaymentsView`
- `B1_JournalEntryCustomerView`
- `B1_JournalEntryVendorView`
- `B1_JournalTransSourceView`
- `B1_PaymentLinesView`
- `B1_PaymentMeansDateTotalsView`
- `B1_PaymentMeansPerDateView`
- `B1_PaymentMeansView`
- `B1_PaymentsByPayMeansView`
- `B1_PaymentsView`
- `B1_ProductionContributionView`
- `B1_ProductionVarianceView`
- `B1_SnBTransRptFirstBinView`
- `B1_ItemPriceView`

Common `ES_` views found across companies:

- `ES_ITEM`
- `ES_CHART_OF_ACCOUNT`
- `ES_JOURNALENTRY`
- `ES_EMPLOYEE_M_D`
- `ES_INVENTORYGOODSISSUE`
- `ES_INVENTORYGOODSRECEIPT`
- `ES_INVENTORYTRANSFER`
- `ES_ISSUEFORPRODUCTION`
- `ES_RECEIPTFROMPRODUCTION`
- `ES_PRODUCTIONORDER`
- `ES_SALESORDER`
- `ES_SALESDELIVERY`
- `ES_SALESARINVOICE`
- `ES_SALESRETURNS`
- `ES_AP_INVOICE`
- `ES_PURCHASE_ORDER`
- `ES_PURCHASEQUOTATION`

Custom / company-specific views found:

| Company | Views |
|---|---|
| Beverages | `DISPATCHES_BEVERAGE`, `LastPurchasePrices`, `NEXT12WEEKBEGINVIEW`, `SALES_INSTALLMENTS` |
| Mart | `NEXT12WEEKBEGINVIEW`, `SALES_INSTALLMENTS` |
| Oil | `DISPATCHES_OIL`, `D_FACTORY_PRODUCTION`, `PRODUCTION_RELEASE_OIL`, `PROD_VIEW`, `STOCK_TRANSFER_BARCODE`, `VIEW_COMPONENT_PURCHASE_REQ`, `V_WDD_COMPLETE_LOG`, `NEXT12WEEKBEGINVIEW`, `SALES_INSTALLMENTS` |

Recommended handling:

- Use Service Layer and base HANA tables first.
- Evaluate `B1_` and `ES_` views only after matching their output against source documents.
- Treat custom views as optional accelerators, not the source of truth, until their definitions are reviewed.

---

## 6. Linked Record Model

This is the core rule: every SAP number in the portal must be traceable.

### 6.1 Universal SAP Source Reference

Every normalized record should store:

- `company_db`
- `source_system = SAP_B1`
- `source_path` such as `Items`, `Invoices`, `JournalEntries`, `StockTransfers`
- `source_table` where HANA is used, such as `OITM`, `OINV`, `OJDT`, `JDT1`
- `doc_entry`
- `doc_num`
- `line_num`
- `object_type` / `DocObjectCode`
- `trans_num` when available
- `base_type`
- `base_entry`
- `base_line`
- `last_synced_at`
- `raw_payload_id` for stored Service Layer payloads

### 6.2 Master Data Links

| Link | Keys |
|---|---|
| Item to item group | `Items.ItemsGroupCode` -> `ItemGroups.Number` / `OITB.ItmsGrpCod` |
| Item to warehouse stock | `ItemCode` + `WarehouseCode` -> `OITW` |
| Item to batch | `ItemCode` -> `BatchNumberDetails.ItemCode` / `OBTN.ItemCode` |
| Warehouse stock to warehouse | `WarehouseCode` -> `Warehouses.WarehouseCode` / `OWHS.WhsCode` |
| BP to BP group | `BusinessPartners.GroupCode` -> `BusinessPartnerGroups.Code` |
| BP to salesperson | `SalesPersonCode` -> `SalesPersons.SalesEmployeeCode` / `OSLP.SlpCode` |
| Document to BP | `CardCode` -> `BusinessPartners.CardCode` |
| Document to branch | `BPLID` -> `OBPL.BPLId` |
| Account to parent account | `FatherAccountKey` -> `ChartOfAccounts.Code` |
| Journal line to account | `JournalEntryLines.AccountCode` -> `ChartOfAccounts.Code` |
| Journal line to cost center | `CostingCode...CostingCode5` -> `ProfitCenters.CenterCode` |

### 6.3 Document Chain Links

SAP document lines usually carry:

- `BaseType`
- `BaseEntry`
- `BaseLine`

Use these to build chains such as:

`Sales Order -> Delivery -> AR Invoice -> Incoming Payment -> Journal Entry`

`Purchase Order -> GRPO -> AP Invoice -> Vendor Payment -> Journal Entry`

`Production Order -> Goods Issue / Receipt -> Inventory Valuation -> Journal Entry`

`Stock Transfer -> Stock Transfer Lines -> Inventory Valuation -> Journal Entry`

### 6.4 Finance Links

| Link | Keys |
|---|---|
| SAP document to journal | `TransNum` -> `OJDT.TransId` / `JournalEntries.JdtNum` |
| Journal header to lines | `OJDT.TransId` -> `JDT1.TransId` |
| Journal line to GL account | `JDT1.Account` -> `OACT.AcctCode` |
| Journal line to BP | `JDT1.ShortName` may map to `OCRD.CardCode` |
| Journal line to source document | `BaseRef`, `CreatedBy`, `TransType`, `Ref1`, `Ref2` need validation per object |
| Journal line to cost center | `ProfitCode`, `OcrCode`, `OcrCode2-5` -> profit centers/distribution rules |

### 6.5 Payment Links

| Link | Keys |
|---|---|
| Incoming payment to AR invoice | `IncomingPayments.PaymentInvoices[].DocEntry` -> `Invoices.DocEntry` |
| Vendor payment to AP invoice | `VendorPayments.PaymentInvoices[].DocEntry` -> `PurchaseInvoices.DocEntry` |
| Payment to journal | Payment `DocEntry` / `DocNum` and `TransNum` where available |
| Payment to house bank | `BankCode`, `BankAccount`, `TransferAccount`, `CashAccount` -> `HouseBankAccounts`, `ChartOfAccounts` |
| Payment to external bank transaction | `TransferReference`, `PaymentReferenceNo`, amount, date, `CardCode`, bank account |

### 6.6 Inventory Valuation Links

| Link | Keys |
|---|---|
| Stock balance | `OITW.ItemCode` + `OITW.WhsCode` |
| Valuation row to item | `OIVL.ItemCode` -> `OITM.ItemCode` |
| Valuation row to warehouse | `OIVL.LocCode` / warehouse fields -> `OWHS.WhsCode` |
| Valuation row to document | object/document keys in `OIVL`/`OIVK`; validate fields during implementation |
| Inventory document to journal | document `TransNum` -> `OJDT.TransId` |
| Batch quantity | `OBTQ.ItemCode` + batch/system number + warehouse |

---

## 7. Portal Modules Backed by SAP

### 7.1 Executive Dashboard

SAP-backed KPIs:

- Revenue from AR invoices and revenue GL accounts
- Gross profit from revenue, COGS, inventory valuation, and journal entries
- Net profit from P&L account mappings
- Inventory value from `OIVL` / `OITW` valuation logic
- Receivables from AR invoices and BP balances
- Payables from AP invoices and BP balances
- Cash/bank balance from SAP house bank GL accounts and journal balances
- Top expenses from GL accounts and AP invoices
- Low stock from `OITW` and item min stock fields

### 7.2 Inventory Module

SAP-backed pages:

- Inventory dashboard
- Item master
- Item detail
- Warehouse stock
- Stock movements
- Inventory valuation
- Inventory aging
- Batch tracking
- Production order view
- Landed cost view

Primary sources:

- `Items`
- `Warehouses`
- `BatchNumberDetails`
- `StockTransfers`
- `InventoryGenEntries`
- `InventoryGenExits`
- `ProductionOrders`
- `LandedCosts`
- HANA `OITW`, `OIVL`, `OIVK`, `OILM`, line tables

### 7.3 Finance Module

SAP-backed pages:

- P&L report
- Balance Sheet report
- Trial Balance
- General Ledger explorer
- Account detail
- Journal entry detail
- Budget vs actual
- Cost center analysis

Primary sources:

- `JournalEntries`
- `ChartOfAccounts`
- `ProfitCenters`
- `Budgets`
- `BudgetScenarios`
- HANA `OJDT`, `JDT1`, `OACT`, `OPRC`, `OOCR`, `OBGT`, `BGT1`

### 7.4 Banking and Reconciliation Module

SAP-backed pages:

- SAP bank account mapping
- Incoming payment list
- Vendor payment list
- Payment detail
- Invoice-payment matching
- SAP side of bank reconciliation

Primary sources:

- `IncomingPayments`
- `VendorPayments`
- `Banks`
- `HouseBankAccounts`
- HANA `ORCT`, `RCT2`, `OVPM`, `VPM2`, `ODSC`, `DSC1`

Not available in SAP currently:

- Bank statement transactions in `BankStatements` / `BankPages`

Therefore, actual bank transaction lines must come from bank APIs or statement upload, then be matched to SAP payments and journal entries.

### 7.5 Sales and Receivables Module

SAP-backed pages:

- Sales order list
- Delivery list
- AR invoice list
- AR credit note list
- Customer returns
- Customer detail
- Receivables aging

Primary sources:

- `Orders`
- `DeliveryNotes`
- `Invoices`
- `CreditNotes`
- `Returns`
- `BusinessPartners`
- HANA sales header/line tables

### 7.6 Purchasing and Payables Module

SAP-backed pages:

- Purchase order list
- GRPO list
- AP invoice list
- AP credit note list
- Purchase returns
- Vendor detail
- Payables aging

Primary sources:

- `PurchaseOrders`
- `PurchaseDeliveryNotes`
- `PurchaseInvoices`
- `PurchaseCreditNotes`
- `PurchaseReturns`
- `BusinessPartners`
- HANA purchase header/line tables

### 7.7 Master Data Mapping

SAP-backed mapping pages:

- Company database to portal company
- Branch/business place to portal branch
- Warehouse to branch/location
- SAP GL account to P&L line
- SAP GL account to Balance Sheet line
- SAP profit center to department/cost center
- SAP house bank account to bank connector account
- SAP BP aliases to external bank counterparties
- SAP employee/salesperson to portal user/owner
- Item group to reporting category

---

## 8. MVP SAP Sync Scope

### Phase 1: SAP Foundation

Pull:

- Company databases
- Branch/business place from `OBPL`
- Financial years / periods
- Users, employees, salespersons
- Chart of accounts
- Profit centers / distribution rules
- Warehouses
- Item groups
- Items
- Item warehouse stock
- Business partners
- Banks and house bank accounts

### Phase 2: Inventory

Pull:

- Stock balances from `OITW`
- Batch balances from `OBTN`, `OBTQ`
- Goods receipts
- Goods issues
- Stock transfers
- Transfer requests
- Production orders
- Landed costs
- Inventory valuation rows from `OIVL`, `OIVK`

### Phase 3: Finance

Pull:

- Journal entries
- Journal entry lines
- Account hierarchy
- Fiscal periods
- Budgets where available
- Cost center dimensions

Build:

- Trial Balance
- GL explorer
- P&L
- Balance Sheet
- Budget vs actual

### Phase 4: Sales, Purchase, Payments

Pull:

- Sales orders
- Deliveries
- AR invoices
- AR credit notes
- Customer returns
- Purchase orders
- GRPOs
- AP invoices
- AP credit notes
- Purchase returns
- Incoming payments
- Vendor payments

Build:

- Customer/vendor drill-down
- Receivables/payables summaries
- Invoice-to-payment links
- SAP side of reconciliation

### Phase 5: Custom Views and Advanced Reports

Evaluate:

- `B1_` views
- `ES_` views
- `DISPATCHES_BEVERAGE`
- `DISPATCHES_OIL`
- `D_FACTORY_PRODUCTION`
- `PRODUCTION_RELEASE_OIL`
- `PROD_VIEW`
- `STOCK_TRANSFER_BARCODE`
- `VIEW_COMPONENT_PURCHASE_REQ`
- `SALES_INSTALLMENTS`
- `LastPurchasePrices`

Use only after validating totals against base SAP documents.

---

## 9. Incremental Sync Plan

### 9.1 Initial Load

Initial sync order:

1. Company and periods
2. Chart of accounts
3. Profit centers and branches
4. Warehouses and item groups
5. Items and item warehouse stock
6. Business partners
7. Banks and house banks
8. Open sales/purchase documents
9. Inventory movement history
10. Journal history
11. Payments
12. Valuation rows

### 9.2 Incremental Sync Keys

Use these where available:

- `DocEntry`
- `DocNum`
- `UpdateDate`
- `CreationDate`
- `DocDate`
- `TaxDate`
- `TransNum`
- `JdtNum`
- `ItemCode`
- `WarehouseCode`
- `CardCode`
- HANA row keys for large reporting tables

Some SAP B1 objects do not have perfect updated-at behavior. For important financial and inventory records, use a rolling date-window refresh plus key-based upsert.

### 9.3 Suggested Frequency

| Data | Frequency |
|---|---|
| Items, warehouses, BPs, accounts | Every 6-12 hours |
| Item warehouse stock | Every 15-30 minutes |
| Inventory movements | Every 15-30 minutes |
| Journal entries | Every 30-60 minutes |
| Payments | Every 30-60 minutes |
| Sales/purchase documents | Every 30-60 minutes |
| Budgets and mappings | Daily |
| Historical valuation backfill | Nightly |

---

## 10. Data Validation Checks

### 10.1 Inventory

- Sum `OITW.OnHand` by item equals item stock expectations.
- Warehouse stock value ties to valuation logic.
- Goods receipt/issue/transfer counts match SAP for date range.
- Batch quantity by warehouse matches item warehouse stock where batch-managed.
- Negative stock and low stock are flagged.

### 10.2 Finance

- Trial Balance debit total equals credit total.
- P&L total matches SAP for the same period after mapping.
- Balance Sheet balances as of selected date.
- Journal entry counts match `OJDT` for date range.
- Journal line totals match `JDT1`.
- GL account balances reconcile to `OACT` where applicable.

### 10.3 Sales and Purchase

- AR invoice totals match `OINV`/`INV1`.
- AP invoice totals match `OPCH`/`PCH1`.
- Payment allocations match `RCT2` and `VPM2`.
- Document chain links validate from order to delivery/invoice/payment.

### 10.4 Banking

- SAP house bank GL accounts are mapped to portal bank accounts.
- Incoming/vendor payments can be matched to invoice allocations.
- External bank transaction connector must supply statement lines because SAP bank statement entities are empty.

---

## 11. Backend Data Model Additions

Create normalized SAP tables in the backend database.

Core:

- `sap_company`
- `sap_source_object`
- `sap_sync_run`
- `sap_raw_payload`
- `sap_source_reference`

Master:

- `sap_branch`
- `sap_fiscal_period`
- `sap_gl_account`
- `sap_profit_center`
- `sap_warehouse`
- `sap_item_group`
- `sap_item`
- `sap_item_warehouse_stock`
- `sap_batch`
- `sap_business_partner`
- `sap_bank`
- `sap_house_bank_account`
- `sap_salesperson`
- `sap_employee_ref`

Documents:

- `sap_document_header`
- `sap_document_line`
- `sap_sales_document`
- `sap_purchase_document`
- `sap_inventory_document`
- `sap_stock_transfer`
- `sap_production_order`
- `sap_payment`
- `sap_payment_allocation`

Finance:

- `sap_journal_entry`
- `sap_journal_entry_line`
- `sap_budget`
- `sap_budget_line`
- `sap_inventory_valuation`
- `sap_trial_balance_snapshot`
- `sap_pnl_snapshot`
- `sap_balance_sheet_snapshot`

Mapping:

- `sap_gl_report_mapping`
- `sap_warehouse_branch_mapping`
- `sap_profit_center_department_mapping`
- `sap_house_bank_connector_mapping`
- `sap_bp_counterparty_alias`
- `sap_item_reporting_category_mapping`

---

## 12. Risks and Decisions Needed

1. **Branch source mismatch**
   - Service Layer `Branches` shows one row per company, while HANA `OBPL` shows multiple rows.
   - Decision: validate the correct branch/business-place source with SAP users.

2. **Bank statements are empty in SAP**
   - SAP can provide payment documents and bank GL accounts, but not bank statement transactions.
   - Decision: keep external bank connector/upload in scope for reconciliation.

3. **`OINM` was not present as a table**
   - Use `OIVL`, `OIVK`, `OILM`, and inventory document tables for valuation/movement reporting.
   - Decision: validate inventory valuation reports against SAP before release.

4. **Custom views exist**
   - They may be useful but must be reviewed before becoming dependencies.
   - Decision: use base SAP objects first, then optimize with views.

5. **SAP employee data is not HRMS**
   - SAP has small employee/reference data only.
   - Decision: HRMS remains the workforce source of truth; SAP employee data is only for mapping.

6. **Large row counts**
   - Oil has large journal, valuation, inventory, and sales volumes.
   - Decision: implement pagination, checkpoints, background sync jobs, and indexed normalized tables.

---

## 13. Immediate Next Build Tasks

1. Create backend SAP connector module using Service Layer `/b1s/v2`.
2. Add HANA read-only connector for reporting tables.
3. Create company-aware sync framework.
4. Implement master data sync first:
   - companies
   - branches
   - fiscal periods
   - accounts
   - profit centers
   - warehouses
   - items
   - item warehouse stock
   - business partners
   - house bank accounts
5. Implement inventory sync:
   - stock balances
   - batches
   - stock transfers
   - goods receipts
   - goods issues
   - production orders
   - valuation rows
6. Implement finance sync:
   - journal entries
   - journal lines
   - budgets
7. Implement sales/purchase/payment sync.
8. Build validation screens before exposing numbers as trusted.
9. Connect the React prototype modules to backend APIs after the sync layer exists.

