# ContaDZ — نظام محاسبي ذكي للتجارة الإلكترونية في الجزائر

**ContaDZ** is a full-stack multi-tenant SaaS accounting platform engineered specifically for Algerian e-commerce merchants, accountants, and SMEs. Built with **Next.js 15**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Prisma ORM (PostgreSQL)**, and an Algerian **SCF (Système Comptable Financier)** double-entry accounting engine.

## Key Features

- **Identity & Multi-Language UI**: Official ContaDZ brand palette (Blue `#0B7EC8`, Green `#15803D`, Red `#DC2626`), custom vector logo, responsive desktop + mobile navigation, default Arabic (**RTL**) with instant **French** and **English** switching.
- **Dashboard**: Real-time KPIs (revenue, gross sales, total/delivered/cancelled/returned orders, COGS, expenses, true net profit, collected cash, cash held by delivery carriers, profit margin, return rate) with interactive Recharts visualizations and date-range filters.
- **Orders Management**: Full CRUD across all 58 Algerian wilayas, automatic carrier fee/commission handling, cash-transferred toggle, **Excel/CSV import**, **Excel/CSV/PDF export**.
- **Smart Accounting (SCF)**: Double-entry balanced journal entries generated automatically for delivered/returned orders and expenses, manual journal entry creation, General Ledger (دفتر الأستاذ), Income Statement (حساب النتائج), accrual profit vs cash flow separation, and configurable TVA rate.
- **Expenses**: Categorized operating expenses (Ads, Packaging, Delivery, Salaries, Rent, Software, Taxes, Supplies, Return Losses) with invoice/receipt attachment uploads.
- **Inventory & Suppliers**: Products, SKU, suppliers, purchase/sale prices, unit margin calculation, automatic stock deduction on delivery, and low-stock alerts.
- **Delivery Companies**: Carrier database with ranking comparison engine (delivery success %, return %, fees, commissions, collected/transferred/pending COD amounts, settlement days).
- **Returns Analysis**: Loss breakdown by reason, product, and wilaya.
- **ContaDZ AI**: Data-grounded financial analyst answering Arabic, French, and English questions (profits, return losses, top products, best carrier, pending COD cash, ad/discount simulations). Supports optional external LLM via `AI_API_KEY`.
- **Reports Center**: P&L, sales, expenses, inventory, returns, carriers, and cash flow with full multi-sheet Excel & printable PDF export.
- **SaaS Billing & Admin Panel**: 3 plans (**Basic 1,500 DZD**, **Professional 3,000 DZD**, **Enterprise 6,000 DZD**), 14-day free trial, invoices, payment history, Chargily Pay/CIB/Edahabia/BaridiMob readiness, and strict `ADMIN`-gated owner dashboard with pricing controls, user management, and audit logs.

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v3, Recharts, Lucide React
- **Backend**: Next.js Route Handlers (REST API), Zod validation, `jose` HS256 JWT sessions (`HttpOnly`, `SameSite=Lax`, `Secure` in prod), `bcryptjs` password hashing (cost 12)
- **Database**: Production PostgreSQL schema via **Prisma ORM** (`prisma/schema.prisma`) + zero-config serialized atomic JSON store (`src/lib/db/store.ts`) for local execution without an external DB
- **Import/Export**: SheetJS (`xlsx`), RFC-4180 safe CSV export, print-ready PDF styles
- **Testing**: Vitest (`src/lib/__tests__/accounting.test.ts`)

## Quick Start (Local)

```bash
npm install
cp .env.example .env.local
# Edit .env.local and set a strong AUTH_SECRET (min 32 chars)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Create the First Platform Admin Account

No default or weak admin passwords are hardcoded. Set environment variables and run:

```bash
ADMIN_EMAIL="admin@contadz.dz" \
ADMIN_PASSWORD="YOUR_STRONG_PASSWORD_10+_CHARS" \
npx tsx prisma/seed.ts
```

## Database (PostgreSQL / Supabase / Neon)

The production multi-tenant schema is defined in [`prisma/schema.prisma`](prisma/schema.prisma).

```bash
npm run db:generate
npm run db:push
```

## Deployment (Vercel)

1. Push this repository to a **private** GitHub repository named `contadz-platform`.
2. Import the repository in [Vercel](https://vercel.com).
3. Configure environment variables from `.env.example`:
   - `DATABASE_URL` (Supabase / Neon PostgreSQL)
   - `AUTH_SECRET` (generate with `openssl rand -base64 32`)
   - `NEXT_PUBLIC_APP_URL`
   - Optional: `AI_API_KEY`, `CHARGILY_API_KEY`, `CHARGILY_SECRET_KEY`
4. Deploy. Run `npm run db:push` and bootstrap your first admin account.

## Estimated Hosting Costs

- **Stage 1 (Launch / MVP)**: **$0 / month** (Vercel Hobby + Supabase Free Tier + Neon Free Tier)
- **Stage 2 (Growing SaaS)**: **~$20–45 / month** (Vercel Pro + Supabase Pro / managed PostgreSQL + backups)

## Security Notes

- Every API route enforces `requireAuth()` and strictly scopes queries by `tenantId`.
- Admin routes enforce `requireAdmin()`.
- Passwords hashed with `bcryptjs` (salt rounds: 12).
- Never commit `.env`, `.env.local`, `.data/`, or any API/OAuth tokens.
