import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readDb } from "@/lib/db/store";
import { analyzeReturns, calculateFinancialSummary } from "@/lib/accounting";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const db = await readDb();
  const tenantId = auth.user.tenantId;
  const orders = db.orders.filter((o) => o.tenantId === tenantId);
  const expenses = db.expenses.filter((e) => e.tenantId === tenantId);

  return NextResponse.json({
    returns: analyzeReturns(orders),
    returnRatePct: calculateFinancialSummary(orders, expenses).returnRatePct,
    totalOrders: orders.length,
  });
}
