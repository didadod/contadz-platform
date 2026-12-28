import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import {
  buildGeneralLedger,
  calculateFinancialSummary,
} from "@/lib/accounting";
import { buildTenantScfAccounts } from "@/lib/constants";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { generateId, round2 } from "@/lib/utils";

const manualEntrySchema = z.object({
  description: z.string().min(2).max(200),
  entryDate: z.string().optional(),
  reference: z.string().max(60).optional(),
  lines: z
    .array(
      z.object({
        accountCode: z.string().min(1),
        accountName: z.string().min(1),
        debit: z.number().min(0),
        credit: z.number().min(0),
      })
    )
    .min(2),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const db = await readDb();
  const tenantId = auth.user.tenantId;

  let accounts = db.scfAccounts.filter((a) => a.tenantId === tenantId);
  if (accounts.length === 0) {
    accounts = buildTenantScfAccounts(tenantId);
  }
  const orders = db.orders.filter((o) => o.tenantId === tenantId);
  const expenses = db.expenses.filter((e) => e.tenantId === tenantId);
  const journalEntries = db.journalEntries
    .filter((j) => j.tenantId === tenantId)
    .sort(
      (a, b) =>
        new Date(b.entryDate || b.createdAt).getTime() -
        new Date(a.entryDate || a.createdAt).getTime()
    );

  const summary = calculateFinancialSummary(orders, expenses);
  const ledger = buildGeneralLedger(journalEntries);

  return NextResponse.json({
    summary,
    accounts,
    journalEntries,
    ledger,
    taxNote: db.platformSettings.taxNote,
    taxRateTva: db.platformSettings.taxRateTva,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = manualEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات القيد المحاسبي غير صالحة." },
        { status: 400 }
      );
    }

    const totalDebit = round2(
      parsed.data.lines.reduce((s, l) => s + l.debit, 0)
    );
    const totalCredit = round2(
      parsed.data.lines.reduce((s, l) => s + l.credit, 0)
    );

    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
      return NextResponse.json(
        {
          error: `القيد غير متوازن! مجموع المدين (${totalDebit}) يجب أن يساوي مجموع الدائن (${totalCredit}).`,
        },
        { status: 400 }
      );
    }

    const entry = await mutateDb((db) => {
      const tenantId = auth.user.tenantId;
      const count = db.journalEntries.filter(
        (j) => j.tenantId === tenantId
      ).length;
      const now = new Date().toISOString();
      const item = {
        id: generateId("je"),
        tenantId,
        entryNumber: `JE-${String(count + 1).padStart(4, "0")}`,
        entryDate: parsed.data.entryDate || now,
        description: parsed.data.description.trim(),
        reference: parsed.data.reference?.trim(),
        sourceType: "MANUAL" as const,
        lines: parsed.data.lines,
        createdAt: now,
      };
      db.journalEntries.unshift(item);

      appendAuditLog(db, {
        tenantId,
        userId: auth.user.id,
        userEmail: auth.user.email,
        action: "CREATE",
        entity: "JOURNAL_ENTRY",
        entityId: item.id,
        details: `قيد محاسبي يدوي ${item.entryNumber} (${totalDebit} DZD)`,
      });
      return item;
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    console.error("MANUAL JOURNAL ERROR:", err);
    return NextResponse.json({ error: "تعذر حفظ القيد." }, { status: 500 });
  }
}
