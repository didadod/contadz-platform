import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { analyzeCarriers } from "@/lib/accounting";
import { mutateDb, readDb } from "@/lib/db/store";
import { generateId, round2 } from "@/lib/utils";

const carrierSchema = z.object({
  name: z.string().min(1).max(120),
  defaultFee: z.number().min(0).default(0),
  returnFee: z.number().min(0).default(0),
  commissionRate: z.number().min(0).max(100).default(0),
  settlementDays: z.number().int().min(0).max(90).default(7),
  transferredAmt: z.number().min(0).default(0),
  contactPhone: z.string().max(40).optional(),
  apiEnabled: z.boolean().default(false),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const db = await readDb();
  const tenantId = auth.user.tenantId;
  const companies = db.deliveryCompanies.filter((c) => c.tenantId === tenantId);
  const orders = db.orders.filter((o) => o.tenantId === tenantId);
  const analytics = analyzeCarriers(companies, orders);

  return NextResponse.json({ companies, analytics });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = carrierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "بيانات شركة التوصيل غير صالحة." },
      { status: 400 }
    );
  }

  const company = await mutateDb((db) => {
    const now = new Date().toISOString();
    const item = {
      id: generateId("dlv"),
      tenantId: auth.user.tenantId,
      name: parsed.data.name.trim(),
      defaultFee: round2(parsed.data.defaultFee),
      returnFee: round2(parsed.data.returnFee),
      commissionRate: round2(parsed.data.commissionRate),
      settlementDays: parsed.data.settlementDays,
      transferredAmt: round2(parsed.data.transferredAmt),
      contactPhone: parsed.data.contactPhone?.trim(),
      apiEnabled: parsed.data.apiEnabled,
      createdAt: now,
      updatedAt: now,
    };
    db.deliveryCompanies.unshift(item);
    return item;
  });

  return NextResponse.json({ company }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const id = String(body?.id || "");
  if (!id) {
    return NextResponse.json({ error: "معرف الشركة مفقود." }, { status: 400 });
  }

  const outcome = await mutateDb((db) => {
    const idx = db.deliveryCompanies.findIndex(
      (c) => c.id === id && c.tenantId === auth.user.tenantId
    );
    if (idx === -1) return { error: "الشركة غير موجودة.", status: 404 as const };
    const next = {
      ...db.deliveryCompanies[idx],
      ...(body.transferredAmt !== undefined
        ? { transferredAmt: round2(Number(body.transferredAmt) || 0) }
        : {}),
      ...(body.defaultFee !== undefined
        ? { defaultFee: round2(Number(body.defaultFee) || 0) }
        : {}),
      ...(body.returnFee !== undefined
        ? { returnFee: round2(Number(body.returnFee) || 0) }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    db.deliveryCompanies[idx] = next;
    return { company: next, status: 200 as const };
  });

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  }
  return NextResponse.json({ company: outcome.company });
}
