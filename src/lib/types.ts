// ContaDZ — Domain Types & Shared Interfaces

export type Locale = "ar" | "fr" | "en";
export type UserRole = "USER" | "ADMIN";
export type PlanTier = "BASIC" | "PROFESSIONAL" | "ENTERPRISE";
export type SubscriptionStatus =
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELLED"
  | "EXPIRED";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURNED";

export type PaymentMethod =
  | "COD"
  | "BARIDIMOB"
  | "CIB"
  | "EDAHABIA"
  | "BANK_TRANSFER"
  | "CASH";

export type ExpenseCategory =
  | "ADS"
  | "PACKAGING"
  | "DELIVERY"
  | "SALARIES"
  | "RENT"
  | "SOFTWARE"
  | "TAXES"
  | "SUPPLIES"
  | "RETURNS_LOSS"
  | "OTHER";

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";

export interface Tenant {
  id: string;
  name: string;
  currency: string;
  locale: Locale;
  taxNumber?: string;
  rcNumber?: string;
  wilaya?: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  tenantId: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  locale: Locale;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  tenantId: string;
  tenantName: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  locale: Locale;
  planTier: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: string | null;
}

export interface Plan {
  id: string;
  tier: PlanTier;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  priceDzd: number;
  billingPeriod: string;
  trialDays: number;
  maxOrders: number; // -1 = unlimited
  maxProducts: number; // -1 = unlimited
  maxUsers: number;
  hasAi: boolean;
  hasScf: boolean;
  hasMultiUser: boolean;
  hasExport: boolean;
  isPopular: boolean;
  isActive: boolean;
  featuresAr: string[];
  featuresFr: string[];
  featuresEn: string[];
}

export interface Subscription {
  id: string;
  tenantId: string;
  planId: string;
  tier: PlanTier;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  amountDzd: number;
  planTier: PlanTier;
  status: "PAID" | "PENDING" | "CANCELLED";
  issuedAt: string;
  dueAt: string;
}

export interface Payment {
  id: string;
  tenantId: string;
  amountDzd: number;
  provider: string;
  reference?: string;
  status: "COMPLETED" | "PENDING" | "FAILED";
  paidAt: string;
}

export interface Supplier {
  id: string;
  tenantId: string;
  name: string;
  phone?: string;
  email?: string;
  wilaya?: string;
  notes?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  tenantId: string;
  supplierId?: string | null;
  sku: string;
  name: string;
  category: string;
  purchasePrice: number;
  salePrice: number;
  stockQty: number;
  minStockAlert: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryCompany {
  id: string;
  tenantId: string;
  name: string;
  defaultFee: number;
  returnFee: number;
  commissionRate: number; // %
  settlementDays: number;
  transferredAmt: number;
  contactPhone?: string;
  apiEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  productId?: string;
  name: string;
  qty: number;
  unitSalePrice: number;
  unitPurchaseCost: number;
}

export interface Order {
  id: string;
  tenantId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  items: OrderItem[];
  salePrice: number;
  purchaseCost: number;
  deliveryCompanyId?: string | null;
  deliveryCompanyName?: string;
  deliveryFee: number;
  commissionFee: number;
  returnLoss: number;
  packagingCost: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  cashCollected: boolean;
  cashTransferred: boolean;
  source: string;
  returnReason?: string;
  orderDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  tenantId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  vendor?: string;
  notes?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  createdAt: string;
}

export interface ScfAccount {
  id: string;
  tenantId: string;
  code: string;
  nameAr: string;
  nameFr: string;
  type: AccountType;
  isSystem: boolean;
}

export interface JournalLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  tenantId: string;
  entryNumber: string;
  entryDate: string;
  description: string;
  reference?: string;
  sourceType: "ORDER" | "EXPENSE" | "SETTLEMENT" | "MANUAL";
  sourceId?: string;
  lines: JournalLine[];
  createdAt: string;
}

export interface AuditLog {
  id: string;
  tenantId: string;
  userId?: string;
  userEmail?: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  tenantId: string;
  title: string;
  message: string;
  level: "info" | "warning" | "success" | "error";
  read: boolean;
  createdAt: string;
}

export interface AiChatMessage {
  id: string;
  tenantId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface DatabaseSchema {
  tenants: Tenant[];
  users: User[];
  plans: Plan[];
  subscriptions: Subscription[];
  invoices: Invoice[];
  payments: Payment[];
  suppliers: Supplier[];
  products: Product[];
  deliveryCompanies: DeliveryCompany[];
  orders: Order[];
  expenses: Expense[];
  scfAccounts: ScfAccount[];
  journalEntries: JournalEntry[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  aiMessages: AiChatMessage[];
  platformSettings: {
    siteName: string;
    supportEmail: string;
    defaultTrialDays: number;
    maintenanceMode: boolean;
    allowNewRegistrations: boolean;
    taxRateTva: number;
    taxNote: string;
  };
}
