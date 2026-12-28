import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readDb } from "@/lib/db/store";
import {
  analyzeCarriers,
  analyzeProducts,
  analyzeReturns,
  buildMonthlySeries,
  calculateFinancialSummary,
  filterByDateRange,
  getLowStockProducts,
} from "@/lib/accounting";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const db = await readDb();
  const tenantId = auth.user.tenantId;

  const orders = filterByDateRange(
    db.orders.filter((o) => o.tenantId === tenantId),
    (o) => o.orderDate || o.createdAt,
    from,
    to
  );
  const expenses = filterByDateRange(
    db.expenses.filter((e) => e.tenantId === tenantId),
    (e) => e.expenseDate || e.createdAt,
    from,
    to
  );
  const products = db.products.filter((p) => p.tenantId === tenantId);
  const carriers = db.deliveryCompanies.filter((c) => c.tenantId === tenantId);

  const summary = calculateFinancialSummary(orders, expenses);
  const expensesByCategory: Record<string, number> = {};
  for (const e of expenses) {
    expensesByCategory[e.category] =
      (expensesByCategory[e.category] || 0) + (Number(e.amount) || 0);
  }

  return NextResponse.json({
    summary,
    monthlySeries: buildMonthlySeries(orders, expenses),
    productsReport: analyzeProducts(orders),
    carriersReport: analyzeCarriers(carriers, orders),
    returnsReport: analyzeReturns(orders),
    expensesByCategory: Object.entries(expensesByCategory).map(
      ([category, amount]) => ({ category, amount })
    ),
    lowStock: getLowStockProducts(products),
    inventoryValue: products.reduce(
      (s, p) => s + p.stockQty * p.purchasePrice,
      0
    ),
  });
}
