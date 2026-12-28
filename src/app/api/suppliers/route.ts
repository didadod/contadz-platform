import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { mutateDb } from "@/lib/db/store";
import { generateId } from "@/lib/utils";

const supplierSchema = z.object({
  name: z.string().min(1).max(120),
  phone: z.string().max(40).optional(),
  email: z.string().max(120).optional(),
  wilaya: z.string().max(60).optional(),
  notes: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = supplierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات المورد غير صالحة." }, { status: 400 });
  }

  const supplier = await mutateDb((db) => {
    const item = {
      id: generateId("sup"),
      tenantId: auth.user.tenantId,
      name: parsed.data.name.trim(),
      phone: parsed.data.phone?.trim(),
      email: parsed.data.email?.trim(),
      wilaya: parsed.data.wilaya?.trim(),
      notes: parsed.data.notes?.trim(),
      createdAt: new Date().toISOString(),
    };
    db.suppliers.unshift(item);
    return item;
  });

  return NextResponse.json({ supplier }, { status: 201 });
}
