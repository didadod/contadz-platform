# ContaDZ Technical Architecture

## Multi-Tenant Data Isolation
Every tenant record (`Order`, `Expense`, `Product`, `Supplier`, `DeliveryCompany`, `ScfAccount`, `JournalEntry`, `Invoice`, `Payment`, `AuditLog`, `Notification`, `AiChatMessage`) carries a mandatory `tenantId`. All API handlers derive `tenantId` exclusively from the verified `HttpOnly` JWT session — never from client request bodies or query strings.

## Double-Entry SCF Accounting Engine (`src/lib/accounting.ts`)
- **Delivered Order**:
  - `Debit 4112 (or 512 if transferred)` / `Credit 700` = Sale Price
  - `Debit 600` / `Credit 300` = COGS (Purchase Cost)
  - `Debit 624` / `Credit 4112` = Delivery Fee
  - `Debit 627` / `Credit 4112` = Carrier Commission
- **Returned Order**:
  - `Debit 658` / `Credit 401` = Return Loss / Return Fee
- **Expense**:
  - `Debit <SCF class 6xx>` / `Credit 530 or 512` = Expense Amount

Every generated and manual journal entry is validated to satisfy `sum(debit) === sum(credit)`.

## Cash Flow vs Accrual Distinction
- **Accrual Net Profit**: `Delivered Revenue - COGS - Delivery Fees - Commissions - Packaging - Return Losses - Ad Spend - Operating Expenses`
- **Collected Cash**: Net proceeds of delivered orders already transferred by the carrier (or non-COD collected orders)
- **Cash with Carriers (Receivables)**: Net proceeds of delivered COD orders not yet transferred
