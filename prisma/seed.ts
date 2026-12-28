/**
 * ContaDZ — Explicit Admin Bootstrap Script
 * Creates the initial Platform Super Admin account safely from environment variables.
 * Does NOT inject fake orders or fake business data into production.
 *
 * Usage:
 *   ADMIN_EMAIL=admin@contadz.dz ADMIN_PASSWORD='StrongPassword!' npx tsx prisma/seed.ts
 */
import bcrypt from "bcryptjs";
import { readDb, writeDb } from "../src/lib/db/store";
import { buildTenantScfAccounts, DEFAULT_PLANS } from "../src/lib/constants";
import { generateId } from "../src/lib/utils";

async function main() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const fullName = process.env.ADMIN_NAME || "ContaDZ Administrator";

  if (!email || password.length < 10) {
    console.error(
      "ERROR: Set ADMIN_EMAIL and ADMIN_PASSWORD (min 10 chars) in environment variables."
    );
    process.exit(1);
  }

  const db = await readDb();
  if (!db.plans || db.plans.length === 0) {
    db.plans = DEFAULT_PLANS;
  }

  const existing = db.users.find((u) => u.email.toLowerCase() === email);
  if (existing) {
    existing.role = "ADMIN";
    existing.isActive = true;
    await writeDb(db);
    console.log(`Existing user ${email} ensured as ADMIN.`);
    return;
  }

  const now = new Date().toISOString();
  const tenantId = generateId("ten");
  db.tenants.push({
    id: tenantId,
    name: "ContaDZ Platform HQ",
    currency: "DZD",
    locale: "ar",
    wilaya: "16 - الجزائر",
    createdAt: now,
    updatedAt: now,
  });

  const passwordHash = await bcrypt.hash(password, 12);
  db.users.push({
    id: generateId("usr"),
    tenantId,
    email,
    passwordHash,
    fullName,
    role: "ADMIN",
    locale: "ar",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  const enterprisePlan =
    db.plans.find((p) => p.tier === "ENTERPRISE") ?? DEFAULT_PLANS[2];
  db.subscriptions.push({
    id: generateId("sub"),
    tenantId,
    planId: enterprisePlan.id,
    tier: "ENTERPRISE",
    status: "ACTIVE",
    trialEndsAt: null,
    currentPeriodStart: now,
    currentPeriodEnd: new Date(
      Date.now() + 365 * 24 * 60 * 60 * 1000
    ).toISOString(),
    updatedAt: now,
  });

  db.scfAccounts.push(...buildTenantScfAccounts(tenantId));
  await writeDb(db);
  console.log(`Super Admin account created: ${email}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
