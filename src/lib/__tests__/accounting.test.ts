import { describe, it, expect } from "vitest";
import {
  analyzeCarriers,
  analyzeReturns,
  buildGeneralLedger,
  buildJournalEntryForExpense,
  buildJournalEntryForOrder,
  calculateFinancialSummary,
  getLowStockProducts,
} from "../accounting";
import type { DeliveryCompany, Expense, Order, Product } from "../types";

const sampleOrders: Order[] = [
  {
    id: "o1",
    tenantId: "t1",
    orderNumber: "ORD-001",
    customerName: "أحمد بن علي",
    customerPhone: "0550000001",
    wilaya: "16 - الجزائر",
    commune: "باب الزوار",
    items: [{ name: "ساعة ذكية", qty: 2, unitSalePrice: 5000, unitPurchaseCost: 2500 }],
    salePrice: 10000,
    purchaseCost: 5000,
    deliveryCompanyId: "c1",
    deliveryFee: 600,
    commissionFee: 100,
    returnLoss: 0,
    packagingCost: 150,
    paymentMethod: "COD",
    status: "DELIVERED",
    cashCollected: true,
    cashTransferred: true,
    source: "Facebook",
    orderDate: "2026-12-01T10:00:00.000Z",
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "o2",
    tenantId: "t1",
    orderNumber: "ORD-002",
    customerName: "سارة قاسمي",
    customerPhone: "0660000002",
    wilaya: "31 - وهران",
    commune: "السانيا",
    items: [{ name: "سماعات لاسلكية", qty: 1, unitSalePrice: 4000, unitPurchaseCost: 1800 }],
    salePrice: 4000,
    purchaseCost: 1800,
    deliveryCompanyId: "c1",
    deliveryFee: 700,
    commissionFee: 50,
    returnLoss: 0,
    packagingCost: 100,
    paymentMethod: "COD",
    status: "DELIVERED",
    cashCollected: true,
    cashTransferred: false, // still with delivery company
    source: "Instagram",
    orderDate: "2026-12-05T10:00:00.000Z",
    createdAt: "2026-12-05T10:00:00.000Z",
    updatedAt: "2026-12-05T10:00:00.000Z",
  },
  {
    id: "o3",
    tenantId: "t1",
    orderNumber: "ORD-003",
    customerName: "كريم مراد",
    customerPhone: "0770000003",
    wilaya: "25 - قسنطينة",
    commune: "الخروب",
    items: [{ name: "ساعة ذكية", qty: 1, unitSalePrice: 5000, unitPurchaseCost: 2500 }],
    salePrice: 5000,
    purchaseCost: 2500,
    deliveryCompanyId: "c1",
    deliveryFee: 800,
    commissionFee: 0,
    returnLoss: 450,
    packagingCost: 100,
    paymentMethod: "COD",
    status: "RETURNED",
    cashCollected: false,
    cashTransferred: false,
    source: "TikTok",
    returnReason: "رفض الاستلام",
    orderDate: "2026-12-10T10:00:00.000Z",
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
  },
];

const sampleExpenses: Expense[] = [
  {
    id: "e1",
    tenantId: "t1",
    title: "حملة فيسبوك أدز",
    category: "ADS",
    amount: 2000,
    expenseDate: "2026-12-02T10:00:00.000Z",
    paymentMethod: "BANK_TRANSFER",
    createdAt: "2026-12-02T10:00:00.000Z",
  },
  {
    id: "e2",
    tenantId: "t1",
    title: "اشتراك إنترنت",
    category: "SOFTWARE",
    amount: 500,
    expenseDate: "2026-12-03T10:00:00.000Z",
    paymentMethod: "CASH",
    createdAt: "2026-12-03T10:00:00.000Z",
  },
];

const sampleCarriers: DeliveryCompany[] = [
  {
    id: "c1",
    tenantId: "t1",
    name: "Yalidine",
    defaultFee: 650,
    returnFee: 450,
    commissionRate: 1,
    settlementDays: 5,
    transferredAmt: 9300,
    apiEnabled: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
];

describe("ContaDZ Accounting Engine", () => {
  it("computes revenue, COGS, expenses, net profit and cash distinction accurately", () => {
    const s = calculateFinancialSummary(sampleOrders, sampleExpenses);
    expect(s.totalOrders).toBe(3);
    expect(s.deliveredOrders).toBe(2);
    expect(s.returnedOrders).toBe(1);
    expect(s.revenue).toBe(14000); // 10000 + 4000
    expect(s.cogs).toBe(6800); // 5000 + 1800
    expect(s.grossProfit).toBe(7200);
    expect(s.deliveryCosts).toBe(1300); // 600 + 700
    expect(s.carrierCommissions).toBe(150); // 100 + 50
    expect(s.packagingCosts).toBe(350); // 150 + 100 + 100
    expect(s.returnLosses).toBe(450);
    expect(s.adSpend).toBe(2000);
    expect(s.operatingExpenses).toBe(500);
    expect(s.totalExpenses).toBe(4750);
    expect(s.netProfit).toBe(2450); // 7200 - 4750
    expect(s.collectedCash).toBe(9300); // 10000 - 600 - 100
    expect(s.cashWithCarriers).toBe(3250); // 4000 - 700 - 50
    expect(s.returnRatePct).toBe(33.33);
  });

  it("generates strictly balanced double-entry SCF journal entries", () => {
    const jeOrder = buildJournalEntryForOrder(sampleOrders[0], "JE-0001");
    expect(jeOrder).not.toBeNull();
    const debitSum = jeOrder!.lines.reduce((s, l) => s + l.debit, 0);
    const creditSum = jeOrder!.lines.reduce((s, l) => s + l.credit, 0);
    expect(debitSum).toBe(creditSum);

    const jeExp = buildJournalEntryForExpense(sampleExpenses[0], "JE-0002");
    const eDebit = jeExp.lines.reduce((s, l) => s + l.debit, 0);
    const eCredit = jeExp.lines.reduce((s, l) => s + l.credit, 0);
    expect(eDebit).toBe(eCredit);

    const ledger = buildGeneralLedger([jeOrder!, jeExp]);
    const lDebit = ledger.reduce((s, a) => s + a.totalDebit, 0);
    const lCredit = ledger.reduce((s, a) => s + a.totalCredit, 0);
    expect(lDebit).toBe(lCredit);
  });

  it("analyzes carriers and returns accurately", () => {
    const cRows = analyzeCarriers(sampleCarriers, sampleOrders);
    expect(cRows[0].name).toBe("Yalidine");
    expect(cRows[0].deliveredOrders).toBe(2);
    expect(cRows[0].returnedOrders).toBe(1);
    expect(cRows[0].pendingAmount).toBe(3250);

    const rRows = analyzeReturns(sampleOrders);
    expect(rRows.totalReturned).toBe(1);
    expect(rRows.totalReturnLoss).toBe(450);
    expect(rRows.byReason[0].reason).toBe("رفض الاستلام");
    expect(rRows.byWilaya[0].wilaya).toBe("25 - قسنطينة");
  });

  it("detects low stock products", () => {
    const prods: Product[] = [
      {
        id: "p1",
        tenantId: "t1",
        sku: "SKU-1",
        name: "A",
        category: "عام",
        purchasePrice: 100,
        salePrice: 200,
        stockQty: 3,
        minStockAlert: 5,
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "p2",
        tenantId: "t1",
        sku: "SKU-2",
        name: "B",
        category: "عام",
        purchasePrice: 100,
        salePrice: 200,
        stockQty: 20,
        minStockAlert: 5,
        createdAt: "",
        updatedAt: "",
      },
    ];
    expect(getLowStockProducts(prods)).toHaveLength(1);
    expect(getLowStockProducts(prods)[0].sku).toBe("SKU-1");
  });
});
