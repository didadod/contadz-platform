import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { appendAuditLog, mutateDb } from "@/lib/db/store";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await params;

  const outcome = await mutateDb((db) => {
    const found = db.expenses.find(
      (e) => e.id === id && e.tenantId === auth.user.tenantId
    );
    if (!found) return { error: "المصروف غير موجود.", status: 404 as const };
    db.expenses = db.expenses.filter(
      (e) => !(e.id === id && e.tenantId === auth.user.tenantId)
    );
    db.journalEntries = db.journalEntries.filter(
      (j) => !(j.tenantId === auth.user.tenantId && j.sourceId === id && j.sourceType === "EXPENSE")
    );
    appendAuditLog(db, {
      tenantId: auth.user.tenantId,
      userId: auth.user.id,
      userEmail: auth.user.email,
      action: "DELETE",
      entity: "EXPENSE",
      entityId: id,
      details: `حذف مصروف: ${found.title}`,
    });
    return { ok: true, status: 200 as const };
  });

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json({ ok: true });
}
