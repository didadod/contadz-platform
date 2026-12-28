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

  const allOrders = db.orders.filter((o) => o.tenantId === tenantId);
  const allExpenses = db.expenses.filter((e) => e.tenantId === tenantId);
  const products = db.products.filter((p) => p.tenantId === tenantId);
  const carriers = db.deliveryCompanies.filter((c) => c.tenantId === tenantId);

  const orders = filterByDateRange(allOrders, (o) => o.orderDate || o.createdAt, from, to);
  const expenses = filterByDateRange(allExpenses, (e) => e.expenseDate || e.createdAt, from, to);

  const summary = calculateFinancialSummary(orders, expenses);
  const monthlySeries = buildMonthlySeries(orders, expenses);
  const topProducts = analyzeProducts(orders).slice(0, 6);
  const carrierRanking = analyzeCarriers(carriers, orders);
  const returnsSummary = analyzeReturns(orders);
  const lowStock = getLowStockProducts(products);
  const notifications = db.notifications
    .filter((n) => n.tenantId === tenantId)
    .slice(0, 10);

  return NextResponse.json({
    summary,
    monthlySeries,
    topProducts,
    carrierRanking,
    returnsSummary,
    lowStockCount: lowStock.length,
    lowStockProducts: lowStock.slice(0, 5),
    notifications,
    recentOrders: orders.slice(0, 5),
  });
}
