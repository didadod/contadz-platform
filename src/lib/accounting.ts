import type {
  DeliveryCompany,
  Expense,
  JournalEntry,
  Order,
  Product,
} from "./types";
import { round2, generateId } from "./utils";
import { EXPENSE_CATEGORY_TO_SCF } from "./constants";

export interface FinancialSummary {
  // Volume metrics
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  returnedOrders: number;

  // Revenue & Costs
  grossSales: number; // All non-cancelled order sale prices
  revenue: number; // رقم الأعمال (Delivered orders sale prices)
  cogs: number; // تكلفة البضاعة المباعة (Delivered orders purchase cost)
  grossProfit: number; // الربح الإجمالي = revenue - cogs

  deliveryCosts: number; // Delivery fees on delivered orders
  carrierCommissions: number; // Commissions on delivered orders
  packagingCosts: number; // Packaging on delivered & returned orders
  returnLosses: number; // Losses from returned orders (return fees + return loss)
  adSpend: number; // Ads expenses
  operatingExpenses: number; // All other operating expenses from Expenses table
  totalExpenses: number; // Sum of all costs excluding COGS

  // Profit & Cash Flow distinction
  netProfit: number; // Accrual net profit (صافي الربح الحقيقي)
  profitMarginPct: number; // هامش الربح %
  returnRatePct: number; // نسبة المرتجعات %
  deliverySuccessRatePct: number; // نسبة نجاح التسليم %

  // Cash vs Receivables
  collectedCash: number; // الأموال المحصلة (transferred or direct non-COD delivered)
  cashWithCarriers: number; // الأموال لدى شركات التوصيل (delivered COD not transferred)
  cashFlowNet: number; // Collected cash - cash expenses paid
  receivables: number; // Total uncollected/untransferred amounts
}

export interface ProductProfitRow {
  name: string;
  unitsSold: number;
  unitsReturned: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  returnRatePct: number;
  marginPct: number;
}

export interface CarrierAnalyticsRow {
  id: string;
  name: string;
  totalOrders: number;
  deliveredOrders: number;
  returnedOrders: number;
  cancelledOrders: number;
  successRatePct: number;
  returnRatePct: number;
  totalDeliveryFees: number;
  totalCommissions: number;
  totalReturnLosses: number;
  collectedAmount: number;
  transferredAmount: number;
  pendingAmount: number;
  settlementDays: number;
  score: number; // 0-100 ranking score
}

export interface ReturnsAnalytics {
  totalReturned: number;
  totalReturnLoss: number;
  byReason: Array<{ reason: string; count: number; loss: number }>;
  byProduct: Array<{ name: string; count: number; loss: number }>;
  byWilaya: Array<{ wilaya: string; count: number; loss: number }>;
}

export interface LedgerAccountSummary {
  accountCode: string;
  accountName: string;
  totalDebit: number;
  totalCredit: number;
  balance: number;
}

export function filterByDateRange<T>(
  items: T[],
  getDate: (item: T) => string,
  from?: string | null,
  to?: string | null
): T[] {
  const fromTime = from ? new Date(from).getTime() : null;
  const toTime = to ? new Date(to).setHours(23, 59, 59, 999) : null;

  return items.filter((item) => {
    const t = new Date(getDate(item)).getTime();
    if (Number.isNaN(t)) return true;
    if (fromTime !== null && !Number.isNaN(fromTime) && t < fromTime) return false;
    if (toTime !== null && !Number.isNaN(toTime) && t > toTime) return false;
    return true;
  });
}

export function calculateFinancialSummary(
  orders: Order[],
  expenses: Expense[]
): FinancialSummary {
  const totalOrders = orders.length;
  let pendingOrders = 0;
  let confirmedOrders = 0;
  let shippedOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let returnedOrders = 0;

  let grossSales = 0;
  let revenue = 0;
  let cogs = 0;
  let deliveryCostsFromOrders = 0;
  let carrierCommissions = 0;
  let packagingFromOrders = 0;
  let returnLossesFromOrders = 0;

  let collectedCash = 0;
  let cashWithCarriers = 0;

  for (const o of orders) {
    const sale = Number(o.salePrice) || 0;
    const cost = Number(o.purchaseCost) || 0;
    const deliv = Number(o.deliveryFee) || 0;
    const comm = Number(o.commissionFee) || 0;
    const pack = Number(o.packagingCost) || 0;
    const retLoss = Number(o.returnLoss) || 0;

    if (o.status !== "CANCELLED") {
      grossSales += sale;
    }

    switch (o.status) {
      case "PENDING":
        pendingOrders++;
        break;
      case "CONFIRMED":
        confirmedOrders++;
        break;
      case "SHIPPED":
        shippedOrders++;
        break;
      case "DELIVERED":
        deliveredOrders++;
        revenue += sale;
        cogs += cost;
        deliveryCostsFromOrders += deliv;
        carrierCommissions += comm;
        packagingFromOrders += pack;

        // Cash vs carrier receivable distinction
        const netOrderProceeds = Math.max(0, sale - deliv - comm);
        if (o.cashTransferred || (o.paymentMethod !== "COD" && o.cashCollected)) {
          collectedCash += netOrderProceeds;
        } else {
          cashWithCarriers += netOrderProceeds;
        }
        break;
      case "CANCELLED":
        cancelledOrders++;
        break;
      case "RETURNED":
        returnedOrders++;
        packagingFromOrders += pack;
        returnLossesFromOrders += retLoss > 0 ? retLoss : deliv;
        break;
    }
  }

  let adSpend = 0;
  let packagingFromExpenses = 0;
  let deliveryFromExpenses = 0;
  let returnsFromExpenses = 0;
  let operatingExpenses = 0;

  for (const e of expenses) {
    const amt = Number(e.amount) || 0;
    switch (e.category) {
      case "ADS":
        adSpend += amt;
        break;
      case "PACKAGING":
        packagingFromExpenses += amt;
        break;
      case "DELIVERY":
        deliveryFromExpenses += amt;
        break;
      case "RETURNS_LOSS":
        returnsFromExpenses += amt;
        break;
      default:
        operatingExpenses += amt;
        break;
    }
  }

  const deliveryCosts = round2(deliveryCostsFromOrders + deliveryFromExpenses);
  const packagingCosts = round2(packagingFromOrders + packagingFromExpenses);
  const returnLosses = round2(returnLossesFromOrders + returnsFromExpenses);
  const grossProfit = round2(revenue - cogs);

  const totalExpenses = round2(
    deliveryCosts +
      carrierCommissions +
      packagingCosts +
      returnLosses +
      adSpend +
      operatingExpenses
  );

  const netProfit = round2(grossProfit - totalExpenses);
  const profitMarginPct = revenue > 0 ? round2((netProfit / revenue) * 100) : 0;

  const finalizedOrders = deliveredOrders + returnedOrders;
  const returnRatePct =
    finalizedOrders > 0 ? round2((returnedOrders / finalizedOrders) * 100) : 0;
  const deliverySuccessRatePct =
    finalizedOrders > 0 ? round2((deliveredOrders / finalizedOrders) * 100) : 0;

  const totalExpensesTable = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const cashFlowNet = round2(collectedCash - totalExpensesTable);

  return {
    totalOrders,
    pendingOrders,
    confirmedOrders,
    shippedOrders,
    deliveredOrders,
    cancelledOrders,
    returnedOrders,
    grossSales: round2(grossSales),
    revenue: round2(revenue),
    cogs: round2(cogs),
    grossProfit,
    deliveryCosts,
    carrierCommissions: round2(carrierCommissions),
    packagingCosts,
    returnLosses,
    adSpend: round2(adSpend),
    operatingExpenses: round2(operatingExpenses),
    totalExpenses,
    netProfit,
    profitMarginPct,
    returnRatePct,
    deliverySuccessRatePct,
    collectedCash: round2(collectedCash),
    cashWithCarriers: round2(cashWithCarriers),
    cashFlowNet,
    receivables: round2(cashWithCarriers),
  };
}

export function analyzeProducts(orders: Order[]): ProductProfitRow[] {
  const map = new Map<
    string,
    { sold: number; returned: number; revenue: number; cogs: number }
  >();

  for (const o of orders) {
    for (const item of o.items || []) {
      const key = item.name.trim() || "منتج غير مسمى";
      const cur = map.get(key) ?? { sold: 0, returned: 0, revenue: 0, cogs: 0 };
      const qty = Number(item.qty) || 1;
      if (o.status === "DELIVERED") {
        cur.sold += qty;
        cur.revenue += qty * (Number(item.unitSalePrice) || 0);
        cur.cogs += qty * (Number(item.unitPurchaseCost) || 0);
      } else if (o.status === "RETURNED") {
        cur.returned += qty;
      }
      map.set(key, cur);
    }
  }

  return Array.from(map.entries())
    .map(([name, v]) => {
      const grossProfit = round2(v.revenue - v.cogs);
      const totalFinal = v.sold + v.returned;
      return {
        name,
        unitsSold: v.sold,
        unitsReturned: v.returned,
        revenue: round2(v.revenue),
        cogs: round2(v.cogs),
        grossProfit,
        returnRatePct: totalFinal > 0 ? round2((v.returned / totalFinal) * 100) : 0,
        marginPct: v.revenue > 0 ? round2((grossProfit / v.revenue) * 100) : 0,
      };
    })
    .sort((a, b) => b.grossProfit - a.grossProfit);
}

export function analyzeCarriers(
  companies: DeliveryCompany[],
  orders: Order[]
): CarrierAnalyticsRow[] {
  return companies
    .map((c) => {
      const cOrders = orders.filter((o) => o.deliveryCompanyId === c.id);
      const delivered = cOrders.filter((o) => o.status === "DELIVERED");
      const returned = cOrders.filter((o) => o.status === "RETURNED");
      const cancelled = cOrders.filter((o) => o.status === "CANCELLED");

      const finalCount = delivered.length + returned.length;
      const successRatePct =
        finalCount > 0 ? round2((delivered.length / finalCount) * 100) : 0;
      const returnRatePct =
        finalCount > 0 ? round2((returned.length / finalCount) * 100) : 0;

      const totalDeliveryFees = round2(
        delivered.reduce((s, o) => s + (Number(o.deliveryFee) || 0), 0)
      );
      const totalCommissions = round2(
        delivered.reduce((s, o) => s + (Number(o.commissionFee) || 0), 0)
      );
      const totalReturnLosses = round2(
        returned.reduce(
          (s, o) => s + (Number(o.returnLoss) || Number(o.deliveryFee) || 0),
          0
        )
      );

      const collectedAmount = round2(
        delivered.reduce(
          (s, o) =>
            s +
            Math.max(
              0,
              (Number(o.salePrice) || 0) -
                (Number(o.deliveryFee) || 0) -
                (Number(o.commissionFee) || 0)
            ),
          0
        )
      );

      const transferredFromOrders = round2(
        delivered
          .filter((o) => o.cashTransferred)
          .reduce(
            (s, o) =>
              s +
              Math.max(
                0,
                (Number(o.salePrice) || 0) -
                  (Number(o.deliveryFee) || 0) -
                  (Number(o.commissionFee) || 0)
              ),
            0
          )
      );

      const transferredAmount = round2(
        Math.max(Number(c.transferredAmt) || 0, transferredFromOrders)
      );
      const pendingAmount = round2(Math.max(0, collectedAmount - transferredAmount));

      // Ranking score: high delivery rate, fast settlement, lower return fee
      const speedScore = Math.max(0, 100 - c.settlementDays * 4);
      const costPenalty = Math.min(30, c.defaultFee / 50);
      const score = round2(
        Math.max(0, Math.min(100, successRatePct * 0.65 + speedScore * 0.35 - costPenalty * 0.2))
      );

      return {
        id: c.id,
        name: c.name,
        totalOrders: cOrders.length,
        deliveredOrders: delivered.length,
        returnedOrders: returned.length,
        cancelledOrders: cancelled.length,
        successRatePct,
        returnRatePct,
        totalDeliveryFees,
        totalCommissions,
        totalReturnLosses,
        collectedAmount,
        transferredAmount,
        pendingAmount,
        settlementDays: c.settlementDays,
        score,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export function analyzeReturns(orders: Order[]): ReturnsAnalytics {
  const returned = orders.filter((o) => o.status === "RETURNED");
  const byReasonMap = new Map<string, { count: number; loss: number }>();
  const byProductMap = new Map<string, { count: number; loss: number }>();
  const byWilayaMap = new Map<string, { count: number; loss: number }>();

  let totalReturnLoss = 0;

  for (const o of returned) {
    const loss = round2(Number(o.returnLoss) || Number(o.deliveryFee) || 0);
    totalReturnLoss += loss;

    const reason = o.returnReason?.trim() || "غير محدد";
    const rCur = byReasonMap.get(reason) ?? { count: 0, loss: 0 };
    rCur.count++;
    rCur.loss += loss;
    byReasonMap.set(reason, rCur);

    const wilaya = o.wilaya?.trim() || "غير محدد";
    const wCur = byWilayaMap.get(wilaya) ?? { count: 0, loss: 0 };
    wCur.count++;
    wCur.loss += loss;
    byWilayaMap.set(wilaya, wCur);

    for (const item of o.items || []) {
      const pName = item.name?.trim() || "منتج غير مسمى";
      const pCur = byProductMap.get(pName) ?? { count: 0, loss: 0 };
      pCur.count += Number(item.qty) || 1;
      pCur.loss += loss;
      byProductMap.set(pName, pCur);
    }
  }

  return {
    totalReturned: returned.length,
    totalReturnLoss: round2(totalReturnLoss),
    byReason: Array.from(byReasonMap.entries())
      .map(([reason, v]) => ({ reason, count: v.count, loss: round2(v.loss) }))
      .sort((a, b) => b.count - a.count),
    byProduct: Array.from(byProductMap.entries())
      .map(([name, v]) => ({ name, count: v.count, loss: round2(v.loss) }))
      .sort((a, b) => b.count - a.count),
    byWilaya: Array.from(byWilayaMap.entries())
      .map(([wilaya, v]) => ({ wilaya, count: v.count, loss: round2(v.loss) }))
      .sort((a, b) => b.count - a.count),
  };
}

export function buildJournalEntryForOrder(
  order: Order,
  entryNumber: string
): JournalEntry | null {
  const sale = round2(Number(order.salePrice) || 0);
  const cogs = round2(Number(order.purchaseCost) || 0);
  const deliv = round2(Number(order.deliveryFee) || 0);
  const comm = round2(Number(order.commissionFee) || 0);

  if (order.status === "DELIVERED") {
    const lines = [
      {
        accountCode: order.cashTransferred ? "512" : "4112",
        accountName: order.cashTransferred
          ? "البنوك والحسابات الجارية"
          : "مستحقات لدى شركات التوصيل",
        debit: sale,
        credit: 0,
      },
      {
        accountCode: "700",
        accountName: "مبيعات البضائع (رقم الأعمال)",
        debit: 0,
        credit: sale,
      },
    ];

    if (cogs > 0) {
      lines.push(
        {
          accountCode: "600",
          accountName: "مشتريات البضائع المباعة (COGS)",
          debit: cogs,
          credit: 0,
        },
        {
          accountCode: "300",
          accountName: "مخزونات البضائع",
          debit: 0,
          credit: cogs,
        }
      );
    }

    if (deliv > 0) {
      lines.push(
        {
          accountCode: "624",
          accountName: "مصاريف النقل والتوصيل",
          debit: deliv,
          credit: 0,
        },
        {
          accountCode: "4112",
          accountName: "مستحقات لدى شركات التوصيل",
          debit: 0,
          credit: deliv,
        }
      );
    }

    if (comm > 0) {
      lines.push(
        {
          accountCode: "627",
          accountName: "عمولات شركات التوصيل",
          debit: comm,
          credit: 0,
        },
        {
          accountCode: "4112",
          accountName: "مستحقات لدى شركات التوصيل",
          debit: 0,
          credit: comm,
        }
      );
    }

    return {
      id: generateId("je"),
      tenantId: order.tenantId,
      entryNumber,
      entryDate: order.orderDate,
      description: `إثبات بيع وتسليم الطلبية ${order.orderNumber} — ${order.customerName}`,
      reference: order.orderNumber,
      sourceType: "ORDER",
      sourceId: order.id,
      lines,
      createdAt: new Date().toISOString(),
    };
  }

  if (order.status === "RETURNED") {
    const loss = round2(Number(order.returnLoss) || deliv);
    if (loss <= 0) return null;
    return {
      id: generateId("je"),
      tenantId: order.tenantId,
      entryNumber,
      entryDate: order.orderDate,
      description: `إثبات خسارة إرجاع الطلبية ${order.orderNumber}`,
      reference: order.orderNumber,
      sourceType: "ORDER",
      sourceId: order.id,
      lines: [
        {
          accountCode: "658",
          accountName: "خسائر المرتجعات",
          debit: loss,
          credit: 0,
        },
        {
          accountCode: "401",
          accountName: "شركات التوصيل / موردو الخدمات",
          debit: 0,
          credit: loss,
        },
      ],
      createdAt: new Date().toISOString(),
    };
  }

  return null;
}

export function buildJournalEntryForExpense(
  expense: Expense,
  entryNumber: string
): JournalEntry {
  const amt = round2(Number(expense.amount) || 0);
  const scf = EXPENSE_CATEGORY_TO_SCF[expense.category] ?? {
    code: "658",
    nameAr: "أعباء تشغيلية أخرى",
  };
  const creditCode =
    expense.paymentMethod === "BANK_TRANSFER" ||
    expense.paymentMethod === "CIB" ||
    expense.paymentMethod === "EDAHABIA" ||
    expense.paymentMethod === "BARIDIMOB"
      ? "512"
      : "530";
  const creditName =
    creditCode === "512" ? "البنوك والحسابات الجارية" : "الصندوق";

  return {
    id: generateId("je"),
    tenantId: expense.tenantId,
    entryNumber,
    entryDate: expense.expenseDate,
    description: `قيد مصروف: ${expense.title}`,
    reference: expense.id,
    sourceType: "EXPENSE",
    sourceId: expense.id,
    lines: [
      {
        accountCode: scf.code,
        accountName: scf.nameAr,
        debit: amt,
        credit: 0,
      },
      {
        accountCode: creditCode,
        accountName: creditName,
        debit: 0,
        credit: amt,
      },
    ],
    createdAt: new Date().toISOString(),
  };
}

export function buildGeneralLedger(entries: JournalEntry[]): LedgerAccountSummary[] {
  const map = new Map<
    string,
    { name: string; debit: number; credit: number }
  >();

  for (const entry of entries) {
    for (const line of entry.lines) {
      const cur = map.get(line.accountCode) ?? {
        name: line.accountName,
        debit: 0,
        credit: 0,
      };
      cur.debit += Number(line.debit) || 0;
      cur.credit += Number(line.credit) || 0;
      map.set(line.accountCode, cur);
    }
  }

  return Array.from(map.entries())
    .map(([accountCode, v]) => ({
      accountCode,
      accountName: v.name,
      totalDebit: round2(v.debit),
      totalCredit: round2(v.credit),
      balance: round2(v.debit - v.credit),
    }))
    .sort((a, b) => a.accountCode.localeCompare(b.accountCode));
}

export function getLowStockProducts(products: Product[]): Product[] {
  return products.filter((p) => p.stockQty <= p.minStockAlert);
}

export function buildMonthlySeries(
  orders: Order[],
  expenses: Expense[]
): Array<{ month: string; revenue: number; expenses: number; netProfit: number }> {
  const map = new Map<
    string,
    { revenue: number; cogs: number; expenses: number }
  >();

  for (const o of orders) {
    const key = (o.orderDate || o.createdAt).slice(0, 7);
    const cur = map.get(key) ?? { revenue: 0, cogs: 0, expenses: 0 };
    if (o.status === "DELIVERED") {
      cur.revenue += Number(o.salePrice) || 0;
      cur.cogs += Number(o.purchaseCost) || 0;
      cur.expenses += (Number(o.deliveryFee) || 0) + (Number(o.commissionFee) || 0) + (Number(o.packagingCost) || 0);
    } else if (o.status === "RETURNED") {
      cur.expenses += (Number(o.returnLoss) || Number(o.deliveryFee) || 0) + (Number(o.packagingCost) || 0);
    }
    map.set(key, cur);
  }

  for (const e of expenses) {
    const key = (e.expenseDate || e.createdAt).slice(0, 7);
    const cur = map.get(key) ?? { revenue: 0, cogs: 0, expenses: 0 };
    cur.expenses += Number(e.amount) || 0;
    map.set(key, cur);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => {
      const totalExp = round2(v.cogs + v.expenses);
      return {
        month,
        revenue: round2(v.revenue),
        expenses: totalExp,
        netProfit: round2(v.revenue - totalExp),
      };
    });
}
