import fs from "fs/promises";
import path from "path";
import { DEFAULT_PLANS } from "../constants";
import type { AuditLog, DatabaseSchema, NotificationItem } from "../types";
import { generateId } from "../utils";

const DATA_DIR = path.resolve(
  process.cwd(),
  process.env.CONTADZ_DATA_DIR || ".data"
);
const DB_FILE = path.join(DATA_DIR, "contadz-db.json");

function createEmptyDb(): DatabaseSchema {
  return {
    tenants: [],
    users: [],
    plans: DEFAULT_PLANS,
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

let writeQueue: Promise<void> = Promise.resolve();

async function ensureDbFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    const initial = createEmptyDb();
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), "utf-8");
  }
}

export async function readDb(): Promise<DatabaseSchema> {
  await ensureDbFile();
  const raw = await fs.readFile(DB_FILE, "utf-8");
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

export async function writeDb(data: DatabaseSchema): Promise<void> {
  await ensureDbFile();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tmpFile, DB_FILE);
}

/**
 * Serialized read-modify-write mutation to prevent concurrent race conditions.
 */
export async function mutateDb<T>(
  mutator: (db: DatabaseSchema) => T | Promise<T>
): Promise<T> {
  let result!: T;
  const run = async () => {
    const db = await readDb();
    result = await mutator(db);
    await writeDb(db);
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.catch(() => {});
  await next;
  return result;
}

export function appendAuditLog(
  db: DatabaseSchema,
  params: Omit<AuditLog, "id" | "createdAt">
): void {
  db.auditLogs.unshift({
    id: generateId("log"),
    createdAt: new Date().toISOString(),
    ...params,
  });
  // Keep latest 1000 entries to prevent unbounded growth
  if (db.auditLogs.length > 1000) {
    db.auditLogs.length = 1000;
  }
}

export function appendNotification(
  db: DatabaseSchema,
  params: Omit<NotificationItem, "id" | "createdAt" | "read">
): void {
  db.notifications.unshift({
    id: generateId("notif"),
    read: false,
    createdAt: new Date().toISOString(),
    ...params,
  });
  if (db.notifications.length > 500) {
    db.notifications.length = 500;
  }
}
