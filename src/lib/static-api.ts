import {
  analyzeCarriers,
  analyzeProducts,
  analyzeReturns,
  buildGeneralLedger,
  buildJournalEntryForExpense,
  buildJournalEntryForOrder,
  buildMonthlySeries,
  calculateFinancialSummary,
  filterByDateRange,
  getLowStockProducts,
} from "./accounting";
import { generateAiResponse } from "./ai-engine";
import { buildTenantScfAccounts, DEFAULT_PLANS } from "./constants";
import { mergeMissingScfAccounts } from "./scf";
import type {
  AuditLog,
  DatabaseSchema,
  DeliveryCompany,
  Expense,
  ExpenseCategory,
  JournalEntry,
  Locale,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PlanTier,
  SafeUser,
} from "./types";
import { csvEscape, generateId, round2, toNumber } from "./utils";

const DB_KEY = "contadz_static_db_v1";
const SESSION_KEY = "contadz_static_session_v1";
const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

let installed = false;

async function hashLocal(password: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(`contadz:${password}`);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0")
    ).join("");
  }
  return `plain:${password}`;
}

function createEmptyDb(): DatabaseSchema {
  return {
    tenants: [],
    users: [],
    plans: DEFAULT_PLANS.map((p) => ({ ...p })),
    subscriptions: [],
    invoices: [],
    payments: [],
    suppliers: [],
    products: [],
    deliveryCompanies: [],
    orders: [],
    expenses: [],
    scfAccounts: [],
    journalEntries: [],
    auditLogs: [],
    notifications: [],
    aiMessages: [],
    platformSettings: {
      siteName: "ContaDZ",
      supportEmail: "support@contadz.dz",
      defaultTrialDays: 14,
      maintenanceMode: false,
      allowNewRegistrations: true,
      taxRateTva: 19,
      taxNote:
        "المعالجات الجبائية والمحاسبية قابلة للتحديث وفق قانون المالية الجزائري الساري والنظام المحاسبي المالي SCF.",
    },
  };
}

async function seedDemoDb(): Promise<DatabaseSchema> {
  const db = createEmptyDb();
  const now = new Date();
  const daysAgo = (d: number) =>
    new Date(now.getTime() - d * 24 * 60 * 60 * 1000).toISOString();
  const isoNow = now.toISOString();

  const tenantId = "ten_demo";
  const userId = "usr_demo";
  const adminId = "usr_admin_demo";
  const trialEndsAt = new Date(
    now.getTime() + 14 * 24 * 60 * 60 * 1000
  ).toISOString();

  db.tenants.push({
    id: tenantId,
    name: "متجر كونتا الجزائر (تجريبي)",
    currency: "DZD",
    locale: "ar",
    wilaya: "16 - الجزائر",
    createdAt: daysAgo(30),
    updatedAt: isoNow,
  });

  db.users.push(
    {
      id: userId,
      tenantId,
      email: "demo@contadz.dz",
      passwordHash: await hashLocal("demo1234"),
      fullName: "تاجر تجريبي",
      phone: "0550123456",
      role: "USER",
      locale: "ar",
      isActive: true,
      createdAt: daysAgo(30),
      updatedAt: isoNow,
    },
    {
      id: adminId,
      tenantId,
      email: "admin@contadz.dz",
      passwordHash: await hashLocal("admin1234"),
      fullName: "مدير المنصة (تجريبي)",
      phone: "0550000000",
      role: "ADMIN",
      locale: "ar",
      isActive: true,
      createdAt: daysAgo(30),
      updatedAt: isoNow,
    }
  );

  const proPlan = DEFAULT_PLANS[1];
  db.subscriptions.push({
    id: "sub_demo",
    tenantId,
    planId: proPlan.id,
    tier: proPlan.tier,
    status: "ACTIVE",
    trialEndsAt,
    currentPeriodStart: daysAgo(15),
    currentPeriodEnd: trialEndsAt,
    updatedAt: isoNow,
  });

  db.scfAccounts.push(...buildTenantScfAccounts(tenantId));

  db.suppliers.push({
    id: "sup_demo_1",
    tenantId,
    name: "مورد العلمة للجملة",
    phone: "0661234567",
    wilaya: "19 - سطيف",
    createdAt: daysAgo(25),
  });

  const p1 = {
    id: "prd_demo_1",
    tenantId,
    supplierId: "sup_demo_1",
    sku: "SKU-0001",
    name: "ساعة ذكية برو",
    category: "إلكترونيات",
    purchasePrice: 2800,
    salePrice: 4900,
    stockQty: 18,
    minStockAlert: 5,
    createdAt: daysAgo(25),
    updatedAt: isoNow,
  };
  const p2 = {
    id: "prd_demo_2",
    tenantId,
    supplierId: "sup_demo_1",
    sku: "SKU-0002",
    name: "سماعات لاسلكية",
    category: "إلكترونيات",
    purchasePrice: 1500,
    salePrice: 3200,
    stockQty: 4,
    minStockAlert: 5,
    createdAt: daysAgo(20),
    updatedAt: isoNow,
  };
  const p3 = {
    id: "prd_demo_3",
    tenantId,
    supplierId: "sup_demo_1",
    sku: "SKU-0003",
    name: "حقيبة جلدية فاخرة",
    category: "أزياء",
    purchasePrice: 2200,
    salePrice: 4500,
    stockQty: 12,
    minStockAlert: 4,
    createdAt: daysAgo(18),
    updatedAt: isoNow,
  };
  db.products.push(p1, p2, p3);

  const c1: DeliveryCompany = {
    id: "dlv_demo_1",
    tenantId,
    name: "Yalidine Express",
    defaultFee: 600,
    returnFee: 300,
    commissionRate: 0,
    settlementDays: 5,
    transferredAmt: 7500,
    contactPhone: "0560001122",
    apiEnabled: false,
    createdAt: daysAgo(25),
    updatedAt: isoNow,
  };
  const c2: DeliveryCompany = {
    id: "dlv_demo_2",
    tenantId,
    name: "ZR Express",
    defaultFee: 550,
    returnFee: 250,
    commissionRate: 0,
    settlementDays: 4,
    transferredAmt: 3200,
    contactPhone: "0770003344",
    apiEnabled: false,
    createdAt: daysAgo(25),
    updatedAt: isoNow,
  };
  db.deliveryCompanies.push(c1, c2);

  const sampleOrders: Order[] = [
    {
      id: "ord_demo_1",
      tenantId,
      orderNumber: "DZ-0001",
      customerName: "أحمد بن علي",
      customerPhone: "0551234567",
      wilaya: "16 - الجزائر",
      commune: "باب الزوار",
      items: [{ productId: p1.id, name: p1.name, qty: 1, unitSalePrice: 4900, unitPurchaseCost: 2800 }],
      salePrice: 4900,
      purchaseCost: 2800,
      deliveryCompanyId: c1.id,
      deliveryCompanyName: c1.name,
      deliveryFee: 600,
      commissionFee: 0,
      returnLoss: 0,
      packagingCost: 100,
      paymentMethod: "COD",
      status: "DELIVERED",
      cashCollected: true,
      cashTransferred: true,
      source: "Facebook",
      orderDate: daysAgo(12),
      createdAt: daysAgo(12),
      updatedAt: daysAgo(10),
    },
    {
      id: "ord_demo_2",
      tenantId,
      orderNumber: "DZ-0002",
      customerName: "سارة مرابط",
      customerPhone: "0662345678",
      wilaya: "31 - وهران",
      commune: "وهران",
      items: [{ productId: p2.id, name: p2.name, qty: 2, unitSalePrice: 3200, unitPurchaseCost: 1500 }],
      salePrice: 6400,
      purchaseCost: 3000,
      deliveryCompanyId: c2.id,
      deliveryCompanyName: c2.name,
      deliveryFee: 550,
      commissionFee: 0,
      returnLoss: 0,
      packagingCost: 120,
      paymentMethod: "COD",
      status: "DELIVERED",
      cashCollected: true,
      cashTransferred: false,
      source: "Instagram",
      orderDate: daysAgo(8),
      createdAt: daysAgo(8),
      updatedAt: daysAgo(6),
    },
    {
      id: "ord_demo_3",
      tenantId,
      orderNumber: "DZ-0003",
      customerName: "كريم بوزيد",
      customerPhone: "0773456789",
      wilaya: "25 - قسنطينة",
      commune: "الخروب",
      items: [{ productId: p3.id, name: p3.name, qty: 1, unitSalePrice: 4500, unitPurchaseCost: 2200 }],
      salePrice: 4500,
      purchaseCost: 2200,
      deliveryCompanyId: c1.id,
      deliveryCompanyName: c1.name,
      deliveryFee: 600,
      commissionFee: 0,
      returnLoss: 300,
      packagingCost: 100,
      paymentMethod: "COD",
      status: "RETURNED",
      cashCollected: false,
      cashTransferred: false,
      source: "TikTok",
      returnReason: "العميل لم يجب على الهاتف",
      orderDate: daysAgo(6),
      createdAt: daysAgo(6),
      updatedAt: daysAgo(4),
    },
    {
      id: "ord_demo_4",
      tenantId,
      orderNumber: "DZ-0004",
      customerName: "يوسف حمادي",
      customerPhone: "0554567890",
      wilaya: "19 - سطيف",
      commune: "سطيف",
      items: [{ productId: p1.id, name: p1.name, qty: 1, unitSalePrice: 4900, unitPurchaseCost: 2800 }],
      salePrice: 4900,
      purchaseCost: 2800,
      deliveryCompanyId: c1.id,
      deliveryCompanyName: c1.name,
      deliveryFee: 600,
      commissionFee: 0,
      returnLoss: 0,
      packagingCost: 100,
      paymentMethod: "COD",
      status: "DELIVERED",
      cashCollected: true,
      cashTransferred: true,
      source: "Facebook",
      orderDate: daysAgo(4),
      createdAt: daysAgo(4),
      updatedAt: daysAgo(2),
    },
    {
      id: "ord_demo_5",
      tenantId,
      orderNumber: "DZ-0005",
      customerName: "نادية شريف",
      customerPhone: "0665678901",
      wilaya: "09 - البليدة",
      commune: "البليدة",
      items: [{ productId: p2.id, name: p2.name, qty: 1, unitSalePrice: 3200, unitPurchaseCost: 1500 }],
      salePrice: 3200,
      purchaseCost: 1500,
      deliveryCompanyId: c2.id,
      deliveryCompanyName: c2.name,
      deliveryFee: 550,
      commissionFee: 0,
      returnLoss: 0,
      packagingCost: 80,
      paymentMethod: "COD",
      status: "SHIPPED",
      cashCollected: false,
      cashTransferred: false,
      source: "WhatsApp",
      orderDate: daysAgo(1),
      createdAt: daysAgo(1),
      updatedAt: isoNow,
    },
  ];
  db.orders.push(...sampleOrders);

  const sampleExpenses: Expense[] = [
    {
      id: "exp_demo_1",
      tenantId,
      title: "إعلانات فيسبوك — حملة أكتوبر",
      category: "ADS",
      amount: 3500,
      expenseDate: daysAgo(10),
      paymentMethod: "CIB",
      vendor: "Meta Ads",
      createdAt: daysAgo(10),
    },
    {
      id: "exp_demo_2",
      tenantId,
      title: "علب وأكياس تغليف",
      category: "PACKAGING",
      amount: 1200,
      expenseDate: daysAgo(7),
      paymentMethod: "CASH",
      vendor: "مطبعة الأمل",
      createdAt: daysAgo(7),
    },
  ];
  db.expenses.push(...sampleExpenses);

  let jeIdx = 1;
  for (const o of sampleOrders) {
    const je = buildJournalEntryForOrder(o, `JE-${String(jeIdx).padStart(4, "0")}`);
    if (je) {
      db.journalEntries.push(je);
      jeIdx++;
    }
  }
  for (const e of sampleExpenses) {
    db.journalEntries.push(
      buildJournalEntryForExpense(e, `JE-${String(jeIdx).padStart(4, "0")}`)
    );
    jeIdx++;
  }

  db.notifications.push(
    {
      id: "notif_demo_1",
      tenantId,
      title: "مرحباً بك في نسخة GitHub Pages التجريبية",
      message:
        "كل الميزات تعمل داخل متصفحك عبر localStorage. البيانات لا تُرفع إلى أي خادم.",
      level: "info",
      read: false,
      createdAt: isoNow,
    },
    {
      id: "notif_demo_2",
      tenantId,
      title: "تنبيه مخزون منخفض",
      message: `المنتج "${p2.name}" وصل إلى ${p2.stockQty} وحدات.`,
      level: "warning",
      read: false,
      createdAt: isoNow,
    }
  );

  return db;
}

async function readDb(): Promise<DatabaseSchema> {
  const raw = window.localStorage.getItem(DB_KEY);
  if (!raw) {
    const seeded = await seedDemoDb();
    writeDb(seeded);
    return seeded;
  }
  const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
  const empty = createEmptyDb();
  return {
    ...empty,
    ...parsed,
    plans:
      Array.isArray(parsed.plans) && parsed.plans.length > 0
        ? parsed.plans
        : DEFAULT_PLANS,
    platformSettings: {
      ...empty.platformSettings,
      ...(parsed.platformSettings || {}),
    },
  };
}

function writeDb(db: DatabaseSchema): void {
  window.localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function appendAudit(
  db: DatabaseSchema,
  params: Omit<AuditLog, "id" | "createdAt">
): void {
  db.auditLogs.unshift({
    id: generateId("log"),
    createdAt: new Date().toISOString(),
    ...params,
  });
  if (db.auditLogs.length > 500) db.auditLogs.length = 500;
}

function appendNotif(
  db: DatabaseSchema,
  params: Omit<NotificationItem, "id" | "createdAt" | "read">
): void {
  db.notifications.unshift({
    id: generateId("notif"),
    createdAt: new Date().toISOString(),
    read: false,
    ...params,
  });
}

function buildSafeUser(db: DatabaseSchema, userId: string | null): SafeUser | null {
  if (!userId) return null;
  const user = db.users.find((u) => u.id === userId && u.isActive);
  if (!user) return null;
  const tenant = db.tenants.find((t) => t.id === user.tenantId);
  const sub = db.subscriptions.find((s) => s.tenantId === user.tenantId);
  return {
    id: user.id,
    tenantId: user.tenantId,
    tenantName: tenant?.name ?? "ContaDZ Store",
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    locale: user.locale,
    planTier: sub?.tier ?? "BASIC",
    subscriptionStatus: sub?.status ?? "TRIALING",
    trialEndsAt: sub?.trialEndsAt ?? null,
  };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function unauthorized(): Response {
  return json({ error: "يجب تسجيل الدخول أولاً." }, 401);
}

function forbidden(): Response {
  return json({ error: "غير مصرح لك بالوصول." }, 403);
}

async function parseBody(init?: RequestInit): Promise<Record<string, unknown>> {
  if (!init?.body || typeof init.body !== "string") return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function handleApi(
  pathname: string,
  searchParams: URLSearchParams,
  method: string,
  init?: RequestInit
): Promise<Response> {
  const db = await readDb();
  const sessionUserId = window.localStorage.getItem(SESSION_KEY);
  const currentUser = buildSafeUser(db, sessionUserId);
  const body = method === "GET" || method === "DELETE" ? {} : await parseBody(init);

  // AUTH
  if (pathname === "/api/auth/me" && method === "GET") {
    return json({ user: currentUser });
  }
  if (pathname === "/api/auth/logout" && method === "POST") {
    window.localStorage.removeItem(SESSION_KEY);
    return json({ ok: true });
  }
  if (pathname === "/api/auth/login" && method === "POST") {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.isActive) {
      return json({ error: "بيانات الدخول غير صحيحة." }, 401);
    }
    const hashed = await hashLocal(password);
    if (user.passwordHash !== hashed) {
      return json({ error: "بيانات الدخول غير صحيحة." }, 401);
    }
    window.localStorage.setItem(SESSION_KEY, user.id);
    appendAudit(db, {
      tenantId: user.tenantId,
      userId: user.id,
      userEmail: user.email,
      action: "LOGIN",
      entity: "AUTH",
      details: "تسجيل دخول محلي (GitHub Pages)",
    });
    writeDb(db);
    return json({ user: buildSafeUser(db, user.id) });
  }
  if (pathname === "/api/auth/register" && method === "POST") {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.fullName || "").trim();
    const storeName = String(body.storeName || "").trim();
    const locale = (["ar", "fr", "en"].includes(String(body.locale))
      ? body.locale
      : "ar") as Locale;
    const planTier = (["BASIC", "PROFESSIONAL", "ENTERPRISE"].includes(
      String(body.planTier)
    )
      ? body.planTier
      : "PROFESSIONAL") as PlanTier;

    if (!email || password.length < 8 || fullName.length < 2 || storeName.length < 2) {
      return json({ error: "بيانات غير صالحة." }, 400);
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return json({ error: "هذا البريد الإلكتروني مسجل مسبقاً." }, 409);
    }
    const now = new Date().toISOString();
    const tenantId = generateId("ten");
    const userId = generateId("usr");
    const plan = db.plans.find((p) => p.tier === planTier) ?? DEFAULT_PLANS[1];
    const trialDays = plan.trialDays || db.platformSettings.defaultTrialDays || 14;
    const trialEndsAt = new Date(
      Date.now() + trialDays * 24 * 60 * 60 * 1000
    ).toISOString();

    db.tenants.push({
      id: tenantId,
      name: storeName,
      currency: "DZD",
      locale,
      wilaya: String(body.wilaya || "").trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    db.users.push({
      id: userId,
      tenantId,
      email,
      passwordHash: await hashLocal(password),
      fullName,
      phone: String(body.phone || "").trim() || undefined,
      role: "USER",
      locale,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    db.subscriptions.push({
      id: generateId("sub"),
      tenantId,
      planId: plan.id,
      tier: plan.tier,
      status: "TRIALING",
      trialEndsAt,
      currentPeriodStart: now,
      currentPeriodEnd: trialEndsAt,
      updatedAt: now,
    });
    db.scfAccounts.push(...buildTenantScfAccounts(tenantId));
    appendNotif(db, {
      tenantId,
      title: "مرحباً بك في ContaDZ!",
      message: `تم تفعيل الفترة التجريبية (${trialDays} يوماً) لباقة ${plan.nameAr}.`,
      level: "success",
    });
    writeDb(db);
    window.localStorage.setItem(SESSION_KEY, userId);
    return json({ user: buildSafeUser(db, userId) }, 201);
  }

  // PUBLIC PLANS
  if (pathname === "/api/plans" && method === "GET") {
    return json({ plans: db.plans.filter((p) => p.isActive) });
  }

  // Require auth for all remaining routes
  if (!currentUser) return unauthorized();
  const tenantId = currentUser.tenantId;

  // DASHBOARD
  if (pathname === "/api/dashboard" && method === "GET") {
    const from = searchParams.get("from");
    const to = searchParams.get("to");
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
    const lowStock = getLowStockProducts(products);
    return json({
      summary: calculateFinancialSummary(orders, expenses),
      monthlySeries: buildMonthlySeries(orders, expenses),
      topProducts: analyzeProducts(orders).slice(0, 6),
      carrierRanking: analyzeCarriers(carriers, orders),
      returnsSummary: analyzeReturns(orders),
      lowStockCount: lowStock.length,
      lowStockProducts: lowStock.slice(0, 5),
      notifications: db.notifications.filter((n) => n.tenantId === tenantId).slice(0, 10),
      recentOrders: orders.slice(0, 5),
    });
  }

  // ORDERS
  if (pathname === "/api/orders/import" && method === "POST") {
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const now = new Date().toISOString();
    let imported = 0;
    for (const r of rows.slice(0, 500) as Record<string, unknown>[]) {
      const customerName = String(r.customerName || r["العميل"] || r.client || "").trim();
      if (!customerName) continue;
      const salePrice = round2(toNumber(r.salePrice ?? r["سعر البيع"] ?? r.total, 0));
      const purchaseCost = round2(toNumber(r.purchaseCost ?? r["تكلفة الشراء"] ?? r.cost, 0));
      const statusRaw = String(r.status || r["الحالة"] || "PENDING").trim().toUpperCase() as OrderStatus;
      const status: OrderStatus = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"].includes(statusRaw)
        ? statusRaw
        : "PENDING";
      const count = db.orders.filter((o) => o.tenantId === tenantId).length;
      const order: Order = {
        id: generateId("ord"),
        tenantId,
        orderNumber: String(r.orderNumber || r["رقم الطلب"] || "").trim() || `DZ-${String(count + 1).padStart(4, "0")}`,
        customerName,
        customerPhone: String(r.customerPhone || r["الهاتف"] || r.phone || "").trim(),
        wilaya: String(r.wilaya || r["الولاية"] || "16 - الجزائر").trim(),
        commune: String(r.commune || r["البلدية"] || "").trim(),
        items: [{
          name: String(r.productName || r["المنتج"] || "منتج").trim(),
          qty: Math.max(1, Math.round(toNumber(r.qty ?? r["الكمية"], 1))),
          unitSalePrice: salePrice,
          unitPurchaseCost: purchaseCost,
        }],
        salePrice,
        purchaseCost,
        deliveryCompanyId: null,
        deliveryFee: round2(toNumber(r.deliveryFee ?? r["التوصيل"], 0)),
        commissionFee: round2(toNumber(r.commissionFee ?? 0, 0)),
        returnLoss: round2(toNumber(r.returnLoss ?? 0, 0)),
        packagingCost: round2(toNumber(r.packagingCost ?? 0, 0)),
        paymentMethod: "COD",
        status,
        cashCollected: status === "DELIVERED",
        cashTransferred: Boolean(r.cashTransferred),
        source: String(r.source || r["المصدر"] || "Import").trim(),
        returnReason: String(r.returnReason || "").trim() || undefined,
        orderDate: String(r.orderDate || now),
        createdAt: now,
        updatedAt: now,
      };
      db.orders.unshift(order);
      const jeCount = db.journalEntries.filter((j) => j.tenantId === tenantId).length;
      const je = buildJournalEntryForOrder(order, `JE-${String(jeCount + 1).padStart(4, "0")}`);
      if (je) db.journalEntries.unshift(je);
      imported++;
    }
    writeDb(db);
    return json({ imported });
  }

  if (pathname === "/api/orders" && method === "GET") {
    const status = searchParams.get("status");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const format = searchParams.get("format");
    let orders = db.orders.filter((o) => o.tenantId === tenantId);
    if (status && status !== "ALL") orders = orders.filter((o) => o.status === status);
    if (q) {
      orders = orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.wilaya.toLowerCase().includes(q)
      );
    }
    orders.sort((a, b) => new Date(b.orderDate || b.createdAt).getTime() - new Date(a.orderDate || a.createdAt).getTime());
    if (format === "csv") {
      const header = ["orderNumber","orderDate","customerName","customerPhone","wilaya","commune","salePrice","purchaseCost","deliveryFee","commissionFee","packagingCost","returnLoss","paymentMethod","status","source","returnReason"].join(",");
      const rows = orders.map((o) =>
        [o.orderNumber,o.orderDate.slice(0,10),o.customerName,o.customerPhone,o.wilaya,o.commune,o.salePrice,o.purchaseCost,o.deliveryFee,o.commissionFee,o.packagingCost,o.returnLoss,o.paymentMethod,o.status,o.source,o.returnReason||""]
          .map(csvEscape)
          .join(",")
      );
      return new Response("\uFEFF" + [header, ...rows].join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="contadz-orders.csv"',
        },
      });
    }
    return json({ orders });
  }

  if (pathname === "/api/orders" && method === "POST") {
    const items = Array.isArray(body.items) ? (body.items as Order["items"]) : [];
    if (!body.customerName || !body.customerPhone || items.length === 0) {
      return json({ error: "بيانات الطلبية غير صالحة." }, 400);
    }
    const existingCount = db.orders.filter((o) => o.tenantId === tenantId).length;
    const carrier = body.deliveryCompanyId
      ? db.deliveryCompanies.find((c) => c.id === body.deliveryCompanyId && c.tenantId === tenantId)
      : undefined;
    const salePrice = round2(
      body.salePrice !== undefined
        ? Number(body.salePrice)
        : items.reduce((s, i) => s + i.qty * i.unitSalePrice, 0)
    );
    const purchaseCost = round2(
      body.purchaseCost !== undefined
        ? Number(body.purchaseCost)
        : items.reduce((s, i) => s + i.qty * i.unitPurchaseCost, 0)
    );
    const deliveryFee = round2(toNumber(body.deliveryFee, carrier?.defaultFee || 0));
    const status = (body.status || "PENDING") as OrderStatus;
    const now = new Date().toISOString();
    const order: Order = {
      id: generateId("ord"),
      tenantId,
      orderNumber: String(body.orderNumber || "").trim() || `DZ-${String(existingCount + 1).padStart(4, "0")}`,
      customerName: String(body.customerName).trim(),
      customerPhone: String(body.customerPhone).trim(),
      wilaya: String(body.wilaya || "16 - الجزائر").trim(),
      commune: String(body.commune || "").trim(),
      items,
      salePrice,
      purchaseCost,
      deliveryCompanyId: carrier?.id ?? null,
      deliveryCompanyName: carrier?.name,
      deliveryFee,
      commissionFee: round2(
        toNumber(body.commissionFee, carrier ? (salePrice * carrier.commissionRate) / 100 : 0)
      ),
      returnLoss: round2(
        status === "RETURNED"
          ? toNumber(body.returnLoss, carrier?.returnFee || deliveryFee || 0)
          : toNumber(body.returnLoss, 0)
      ),
      packagingCost: round2(toNumber(body.packagingCost, 0)),
      paymentMethod: (body.paymentMethod || "COD") as PaymentMethod,
      status,
      cashCollected: status === "DELIVERED" ? true : Boolean(body.cashCollected),
      cashTransferred: Boolean(body.cashTransferred),
      source: String(body.source || "Facebook"),
      returnReason: String(body.returnReason || "").trim() || undefined,
      orderDate: String(body.orderDate || now),
      createdAt: now,
      updatedAt: now,
    };
    db.orders.unshift(order);
    if (order.status === "DELIVERED") {
      for (const item of order.items) {
        if (item.productId) {
          const p = db.products.find((pr) => pr.id === item.productId && pr.tenantId === tenantId);
          if (p) {
            p.stockQty = Math.max(0, p.stockQty - item.qty);
            p.updatedAt = now;
          }
        }
      }
    }
    const jeCount = db.journalEntries.filter((j) => j.tenantId === tenantId).length;
    const je = buildJournalEntryForOrder(order, `JE-${String(jeCount + 1).padStart(4, "0")}`);
    if (je) db.journalEntries.unshift(je);
    writeDb(db);
    return json({ order }, 201);
  }

  const orderIdMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (orderIdMatch) {
    const id = decodeURIComponent(orderIdMatch[1]);
    if (method === "PATCH") {
      const idx = db.orders.findIndex((o) => o.id === id && o.tenantId === tenantId);
      if (idx === -1) return json({ error: "الطلبية غير موجودة." }, 404);
      const prev = db.orders[idx];
      const next: Order = { ...prev, ...(body as Partial<Order>), updatedAt: new Date().toISOString() };
      if (next.status === "DELIVERED" && prev.status !== "DELIVERED") next.cashCollected = true;
      db.orders[idx] = next;
      if (prev.status !== next.status && (next.status === "DELIVERED" || next.status === "RETURNED")) {
        db.journalEntries = db.journalEntries.filter((j) => !(j.tenantId === tenantId && j.sourceId === next.id && j.sourceType === "ORDER"));
        const jeCount = db.journalEntries.filter((j) => j.tenantId === tenantId).length;
        const je = buildJournalEntryForOrder(next, `JE-${String(jeCount + 1).padStart(4, "0")}`);
        if (je) db.journalEntries.unshift(je);
      }
      writeDb(db);
      return json({ order: next });
    }
    if (method === "DELETE") {
      db.orders = db.orders.filter((o) => !(o.id === id && o.tenantId === tenantId));
      db.journalEntries = db.journalEntries.filter((j) => !(j.tenantId === tenantId && j.sourceId === id && j.sourceType === "ORDER"));
      writeDb(db);
      return json({ ok: true });
    }
  }

  // EXPENSES
  if (pathname === "/api/expenses" && method === "GET") {
    const expenses = db.expenses
      .filter((e) => e.tenantId === tenantId)
      .sort((a, b) => new Date(b.expenseDate || b.createdAt).getTime() - new Date(a.expenseDate || a.createdAt).getTime());
    return json({ expenses });
  }
  if (pathname === "/api/expenses" && method === "POST") {
    const now = new Date().toISOString();
    const item: Expense = {
      id: generateId("exp"),
      tenantId,
      title: String(body.title || "").trim(),
      category: (body.category || "OTHER") as ExpenseCategory,
      amount: round2(toNumber(body.amount, 0)),
      expenseDate: String(body.expenseDate || now),
      paymentMethod: (body.paymentMethod || "CASH") as PaymentMethod,
      vendor: String(body.vendor || "").trim() || undefined,
      notes: String(body.notes || "").trim() || undefined,
      attachmentName: body.attachmentName ? String(body.attachmentName) : undefined,
      attachmentDataUrl: body.attachmentDataUrl ? String(body.attachmentDataUrl) : undefined,
      createdAt: now,
    };
    if (!item.title || item.amount <= 0) return json({ error: "بيانات المصروف غير صالحة." }, 400);
    db.expenses.unshift(item);
    const jeCount = db.journalEntries.filter((j) => j.tenantId === tenantId).length;
    db.journalEntries.unshift(buildJournalEntryForExpense(item, `JE-${String(jeCount + 1).padStart(4, "0")}`));
    writeDb(db);
    return json({ expense: item }, 201);
  }
  const expenseIdMatch = pathname.match(/^\/api\/expenses\/([^/]+)$/);
  if (expenseIdMatch && method === "DELETE") {
    const id = decodeURIComponent(expenseIdMatch[1]);
    db.expenses = db.expenses.filter((e) => !(e.id === id && e.tenantId === tenantId));
    db.journalEntries = db.journalEntries.filter((j) => !(j.tenantId === tenantId && j.sourceId === id && j.sourceType === "EXPENSE"));
    writeDb(db);
    return json({ ok: true });
  }

  // PRODUCTS & SUPPLIERS
  if (pathname === "/api/products" && method === "GET") {
    return json({
      products: db.products.filter((p) => p.tenantId === tenantId),
      suppliers: db.suppliers.filter((s) => s.tenantId === tenantId),
    });
  }
  if (pathname === "/api/products" && method === "POST") {
    const existing = db.products.filter((p) => p.tenantId === tenantId);
    const now = new Date().toISOString();
    const product = {
      id: generateId("prd"),
      tenantId,
      supplierId: (body.supplierId as string | null) ?? null,
      sku: String(body.sku || "").trim() || `SKU-${String(existing.length + 1).padStart(4, "0")}`,
      name: String(body.name || "").trim(),
      category: String(body.category || "عام").trim(),
      purchasePrice: round2(toNumber(body.purchasePrice, 0)),
      salePrice: round2(toNumber(body.salePrice, 0)),
      stockQty: Math.max(0, Math.round(toNumber(body.stockQty, 0))),
      minStockAlert: Math.max(0, Math.round(toNumber(body.minStockAlert, 5))),
      createdAt: now,
      updatedAt: now,
    };
    if (!product.name) return json({ error: "بيانات المنتج غير صالحة." }, 400);
    db.products.unshift(product);
    writeDb(db);
    return json({ product }, 201);
  }
  const productIdMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
  if (productIdMatch) {
    const id = decodeURIComponent(productIdMatch[1]);
    if (method === "PATCH") {
      const idx = db.products.findIndex((p) => p.id === id && p.tenantId === tenantId);
      if (idx === -1) return json({ error: "المنتج غير موجود." }, 404);
      db.products[idx] = { ...db.products[idx], ...(body as Record<string, unknown>), updatedAt: new Date().toISOString() };
      writeDb(db);
      return json({ product: db.products[idx] });
    }
    if (method === "DELETE") {
      db.products = db.products.filter((p) => !(p.id === id && p.tenantId === tenantId));
      writeDb(db);
      return json({ ok: true });
    }
  }
  if (pathname === "/api/suppliers" && method === "POST") {
    const supplier = {
      id: generateId("sup"),
      tenantId,
      name: String(body.name || "").trim(),
      phone: String(body.phone || "").trim() || undefined,
      email: String(body.email || "").trim() || undefined,
      wilaya: String(body.wilaya || "").trim() || undefined,
      notes: String(body.notes || "").trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    if (!supplier.name) return json({ error: "بيانات المورد غير صالحة." }, 400);
    db.suppliers.unshift(supplier);
    writeDb(db);
    return json({ supplier }, 201);
  }

  // DELIVERY
  if (pathname === "/api/delivery" && method === "GET") {
    const companies = db.deliveryCompanies.filter((c) => c.tenantId === tenantId);
    const orders = db.orders.filter((o) => o.tenantId === tenantId);
    return json({ companies, analytics: analyzeCarriers(companies, orders) });
  }
  if (pathname === "/api/delivery" && method === "POST") {
    const now = new Date().toISOString();
    const company: DeliveryCompany = {
      id: generateId("dlv"),
      tenantId,
      name: String(body.name || "").trim(),
      defaultFee: round2(toNumber(body.defaultFee, 0)),
      returnFee: round2(toNumber(body.returnFee, 0)),
      commissionRate: round2(toNumber(body.commissionRate, 0)),
      settlementDays: Math.max(0, Math.round(toNumber(body.settlementDays, 7))),
      transferredAmt: round2(toNumber(body.transferredAmt, 0)),
      contactPhone: String(body.contactPhone || "").trim() || undefined,
      apiEnabled: Boolean(body.apiEnabled),
      createdAt: now,
      updatedAt: now,
    };
    if (!company.name) return json({ error: "بيانات شركة التوصيل غير صالحة." }, 400);
    db.deliveryCompanies.unshift(company);
    writeDb(db);
    return json({ company }, 201);
  }
  if (pathname === "/api/delivery" && method === "PATCH") {
    const id = String(body.id || "");
    const idx = db.deliveryCompanies.findIndex((c) => c.id === id && c.tenantId === tenantId);
    if (idx === -1) return json({ error: "الشركة غير موجودة." }, 404);
    db.deliveryCompanies[idx] = {
      ...db.deliveryCompanies[idx],
      ...(body.transferredAmt !== undefined ? { transferredAmt: round2(toNumber(body.transferredAmt, 0)) } : {}),
      ...(body.defaultFee !== undefined ? { defaultFee: round2(toNumber(body.defaultFee, 0)) } : {}),
      ...(body.returnFee !== undefined ? { returnFee: round2(toNumber(body.returnFee, 0)) } : {}),
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    return json({ company: db.deliveryCompanies[idx] });
  }

  // ACCOUNTING
  if (pathname === "/api/accounting" && method === "GET") {
    const accounts = mergeMissingScfAccounts(
      tenantId,
      db.scfAccounts.filter((a) => a.tenantId === tenantId)
    );
    const orders = db.orders.filter((o) => o.tenantId === tenantId);
    const expenses = db.expenses.filter((e) => e.tenantId === tenantId);
    const journalEntries = db.journalEntries
      .filter((j) => j.tenantId === tenantId)
      .sort((a, b) => new Date(b.entryDate || b.createdAt).getTime() - new Date(a.entryDate || a.createdAt).getTime());
    return json({
      summary: calculateFinancialSummary(orders, expenses),
      accounts,
      journalEntries,
      ledger: buildGeneralLedger(journalEntries),
      taxNote: db.platformSettings.taxNote,
      taxRateTva: db.platformSettings.taxRateTva,
    });
  }
  if (pathname === "/api/accounting" && method === "POST") {
    const lines = Array.isArray(body.lines) ? (body.lines as JournalEntry["lines"]) : [];
    const totalDebit = round2(lines.reduce((s, l) => s + Number(l.debit || 0), 0));
    const totalCredit = round2(lines.reduce((s, l) => s + Number(l.credit || 0), 0));
    if (lines.length < 2 || totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
      return json({ error: `القيد غير متوازن! المدين (${totalDebit}) يجب أن يساوي الدائن (${totalCredit}).` }, 400);
    }
    const count = db.journalEntries.filter((j) => j.tenantId === tenantId).length;
    const now = new Date().toISOString();
    const entry: JournalEntry = {
      id: generateId("je"),
      tenantId,
      entryNumber: `JE-${String(count + 1).padStart(4, "0")}`,
      entryDate: String(body.entryDate || now),
      description: String(body.description || "").trim(),
      reference: String(body.reference || "").trim() || undefined,
      sourceType: "MANUAL",
      lines,
      createdAt: now,
    };
    db.journalEntries.unshift(entry);
    writeDb(db);
    return json({ entry }, 201);
  }

  // RETURNS
  if (pathname === "/api/returns" && method === "GET") {
    const orders = db.orders.filter((o) => o.tenantId === tenantId);
    const expenses = db.expenses.filter((e) => e.tenantId === tenantId);
    return json({
      returns: analyzeReturns(orders),
      returnRatePct: calculateFinancialSummary(orders, expenses).returnRatePct,
      totalOrders: orders.length,
    });
  }

  // REPORTS
  if (pathname === "/api/reports" && method === "GET") {
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const orders = filterByDateRange(db.orders.filter((o) => o.tenantId === tenantId), (o) => o.orderDate || o.createdAt, from, to);
    const expenses = filterByDateRange(db.expenses.filter((e) => e.tenantId === tenantId), (e) => e.expenseDate || e.createdAt, from, to);
    const products = db.products.filter((p) => p.tenantId === tenantId);
    const carriers = db.deliveryCompanies.filter((c) => c.tenantId === tenantId);
    const expensesByCategory: Record<string, number> = {};
    for (const e of expenses) {
      expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + (Number(e.amount) || 0);
    }
    return json({
      summary: calculateFinancialSummary(orders, expenses),
      monthlySeries: buildMonthlySeries(orders, expenses),
      productsReport: analyzeProducts(orders),
      carriersReport: analyzeCarriers(carriers, orders),
      returnsReport: analyzeReturns(orders),
      expensesByCategory: Object.entries(expensesByCategory).map(([category, amount]) => ({ category, amount })),
      lowStock: getLowStockProducts(products),
      inventoryValue: products.reduce((s, p) => s + p.stockQty * p.purchasePrice, 0),
    });
  }

  // AI
  if (pathname === "/api/ai" && method === "GET") {
    return json({ messages: db.aiMessages.filter((m) => m.tenantId === tenantId).slice(-50) });
  }
  if (pathname === "/api/ai" && method === "POST") {
    const message = String(body.message || "").trim();
    if (!message) return json({ error: "يرجى كتابة سؤال واضح." }, 400);
    const replyText = await generateAiResponse(message, {
      orders: db.orders.filter((o) => o.tenantId === tenantId),
      expenses: db.expenses.filter((e) => e.tenantId === tenantId),
      products: db.products.filter((p) => p.tenantId === tenantId),
      carriers: db.deliveryCompanies.filter((c) => c.tenantId === tenantId),
      locale: currentUser.locale,
    });
    const now = new Date().toISOString();
    const userMsg = { id: generateId("msg"), tenantId, role: "user" as const, content: message, createdAt: now };
    const assistantMsg = { id: generateId("msg"), tenantId, role: "assistant" as const, content: replyText, createdAt: new Date(Date.now() + 1).toISOString() };
    db.aiMessages.push(userMsg, assistantMsg);
    writeDb(db);
    return json({ userMsg, assistantMsg });
  }

  // BILLING
  if (pathname === "/api/billing" && method === "GET") {
    return json({
      subscription: db.subscriptions.find((s) => s.tenantId === tenantId),
      plans: db.plans.filter((p) => p.isActive),
      invoices: db.invoices.filter((i) => i.tenantId === tenantId),
      payments: db.payments.filter((p) => p.tenantId === tenantId),
      chargilyConfigured: false,
    });
  }
  if (pathname === "/api/billing" && method === "POST") {
    const plan = db.plans.find((p) => p.tier === body.planTier);
    if (!plan) return json({ error: "الباقة غير موجودة." }, 404);
    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const subIdx = db.subscriptions.findIndex((s) => s.tenantId === tenantId);
    const updatedSub = {
      id: subIdx >= 0 ? db.subscriptions[subIdx].id : generateId("sub"),
      tenantId,
      planId: plan.id,
      tier: plan.tier,
      status: "ACTIVE" as const,
      trialEndsAt: null,
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: periodEnd.toISOString(),
      updatedAt: now.toISOString(),
    };
    if (subIdx >= 0) db.subscriptions[subIdx] = updatedSub;
    else db.subscriptions.push(updatedSub);
    const invoice = {
      id: generateId("inv"),
      tenantId,
      invoiceNumber: `INV-${now.getFullYear()}-${String(db.invoices.length + 1).padStart(4, "0")}`,
      amountDzd: plan.priceDzd,
      planTier: plan.tier,
      status: "PAID" as const,
      issuedAt: now.toISOString(),
      dueAt: now.toISOString(),
    };
    const payment = {
      id: generateId("pay"),
      tenantId,
      amountDzd: plan.priceDzd,
      provider: String(body.paymentProvider || "MANUAL"),
      reference: `DEMO-${Date.now()}`,
      status: "COMPLETED" as const,
      paidAt: now.toISOString(),
    };
    db.invoices.unshift(invoice);
    db.payments.unshift(payment);
    writeDb(db);
    return json({ subscription: updatedSub, invoice, payment });
  }

  // ADMIN
  if (pathname === "/api/admin") {
    if (currentUser.role !== "ADMIN") return forbidden();
    if (method === "GET") {
      return json({
        stats: {
          totalTenants: db.tenants.length,
          totalUsers: db.users.length,
          activeSubscriptions: db.subscriptions.filter((s) => s.status === "ACTIVE" || s.status === "TRIALING").length,
          totalOrdersPlatform: db.orders.length,
          totalRevenueDzd: db.payments.filter((p) => p.status === "COMPLETED").reduce((s, p) => s + p.amountDzd, 0),
        },
        users: db.users.map((u) => {
          const t = db.tenants.find((x) => x.id === u.tenantId);
          const s = db.subscriptions.find((x) => x.tenantId === u.tenantId);
          return {
            id: u.id,
            email: u.email,
            fullName: u.fullName,
            role: u.role,
            isActive: u.isActive,
            tenantName: t?.name ?? "-",
            planTier: s?.tier ?? "BASIC",
            subscriptionStatus: s?.status ?? "TRIALING",
            createdAt: u.createdAt,
          };
        }),
        plans: db.plans,
        payments: db.payments.slice(0, 50),
        auditLogs: db.auditLogs.slice(0, 100),
        platformSettings: db.platformSettings,
      });
    }
    if (method === "PATCH") {
      if (body.type === "plan" && body.planId) {
        const plan = db.plans.find((p) => p.id === body.planId);
        if (plan) {
          if (typeof body.priceDzd === "number" && body.priceDzd >= 0) plan.priceDzd = Math.round(body.priceDzd);
          if (typeof body.trialDays === "number" && body.trialDays >= 0) plan.trialDays = Math.round(body.trialDays);
          if (typeof body.isActive === "boolean") plan.isActive = body.isActive;
        }
      }
      if (body.type === "user" && body.userId) {
        const u = db.users.find((x) => x.id === body.userId);
        if (u && u.id !== currentUser.id) {
          if (typeof body.isActive === "boolean") u.isActive = body.isActive;
          if (body.role === "USER" || body.role === "ADMIN") u.role = body.role;
        }
      }
      if (body.type === "settings" && body.settings) {
        db.platformSettings = { ...db.platformSettings, ...(body.settings as Partial<DatabaseSchema["platformSettings"]>) };
      }
      appendAudit(db, {
        tenantId,
        userId: currentUser.id,
        userEmail: currentUser.email,
        action: "ADMIN_UPDATE",
        entity: String(body.type || "PLATFORM").toUpperCase(),
        details: "تحديث إعدادات المنصة",
      });
      writeDb(db);
      return json({ ok: true });
    }
  }

  return json({ error: `Route not implemented in static mode: ${method} ${pathname}` }, 404);
}

export function installStaticApi(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
        ? input.href
        : input.url;

    const url = new URL(rawUrl, window.location.origin);
    let pathname = url.pathname;
    if (BASE_PATH && pathname.startsWith(BASE_PATH + "/")) {
      pathname = pathname.slice(BASE_PATH.length);
    }

    if (url.origin === window.location.origin && pathname.startsWith("/api/")) {
      const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
      return handleApi(pathname, url.searchParams, method, init);
    }
    return nativeFetch(input, init);
  };
}
