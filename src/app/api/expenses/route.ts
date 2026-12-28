import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { buildJournalEntryForExpense } from "@/lib/accounting";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { generateId, round2 } from "@/lib/utils";

const createExpenseSchema = z.object({
  title: z.string().min(1).max(160),
  category: z
    .enum([
      "ADS",
      "PACKAGING",
      "DELIVERY",
      "SALARIES",
      "RENT",
      "SOFTWARE",
      "TAXES",
      "SUPPLIES",
      "RETURNS_LOSS",
      "OTHER",
    ])
    .default("OTHER"),
  amount: z.number().positive(),
  expenseDate: z.string().optional(),
  paymentMethod: z
    .enum(["COD", "BARIDIMOB", "CIB", "EDAHABIA", "BANK_TRANSFER", "CASH"])
    .default("CASH"),
  vendor: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  attachmentName: z.string().max(180).optional(),
  attachmentDataUrl: z.string().max(3_000_000).optional(), // max ~2MB base64
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const db = await readDb();
  const expenses = db.expenses
    .filter((e) => e.tenantId === auth.user.tenantId)
    .sort(
      (a, b) =>
        new Date(b.expenseDate || b.createdAt).getTime() -
        new Date(a.expenseDate || a.createdAt).getTime()
    );
  return NextResponse.json({ expenses });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات المصروف غير صالحة." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const expense = await mutateDb((db) => {
      const tenantId = auth.user.tenantId;
      const now = new Date().toISOString();
      const item = {
        id: generateId("exp"),
        tenantId,
        title: data.title.trim(),
        category: data.category,
        amount: round2(data.amount),
        expenseDate: data.expenseDate || now,
        paymentMethod: data.paymentMethod,
        vendor: data.vendor?.trim(),
        notes: data.notes?.trim(),
        attachmentName: data.attachmentName,
        attachmentDataUrl: data.attachmentDataUrl,
        createdAt: now,
      };
      db.expenses.unshift(item);

      const jeCount = db.journalEntries.filter(
        (j) => j.tenantId === tenantId
      ).length;
      db.journalEntries.unshift(
        buildJournalEntryForExpense(
          item,
          `JE-${String(jeCount + 1).padStart(4, "0")}`
        )
      );

      appendAuditLog(db, {
        tenantId,
        userId: auth.user.id,
        userEmail: auth.user.email,
        action: "CREATE",
        entity: "EXPENSE",
        entityId: item.id,
        details: `إضافة مصروف: ${item.title} (${item.amount} DZD)`,
      });
      return item;
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    console.error("CREATE EXPENSE ERROR:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء تسجيل المصروف." },
      { status: 500 }
    );
  }
}
