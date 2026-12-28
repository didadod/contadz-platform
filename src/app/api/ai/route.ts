import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { generateAiResponse } from "@/lib/ai-engine";
import { mutateDb, readDb } from "@/lib/db/store";
import { generateId } from "@/lib/utils";

const chatSchema = z.object({
  message: z.string().min(1).max(1000),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const db = await readDb();
  const messages = db.aiMessages
    .filter((m) => m.tenantId === auth.user.tenantId)
    .slice(-50);
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "يرجى كتابة سؤال واضح." }, { status: 400 });
  }

  const db = await readDb();
  const tenantId = auth.user.tenantId;
  const orders = db.orders.filter((o) => o.tenantId === tenantId);
  const expenses = db.expenses.filter((e) => e.tenantId === tenantId);
  const products = db.products.filter((p) => p.tenantId === tenantId);
  const carriers = db.deliveryCompanies.filter((c) => c.tenantId === tenantId);

  const replyText = await generateAiResponse(parsed.data.message, {
    orders,
    expenses,
    products,
    carriers,
    locale: auth.user.locale,
  });

  const saved = await mutateDb((draft) => {
    const now = new Date().toISOString();
    const userMsg = {
      id: generateId("msg"),
      tenantId,
      role: "user" as const,
      content: parsed.data.message.trim(),
      createdAt: now,
    };
    const assistantMsg = {
      id: generateId("msg"),
      tenantId,
      role: "assistant" as const,
      content: replyText,
      createdAt: new Date(Date.now() + 1).toISOString(),
    };
    draft.aiMessages.push(userMsg, assistantMsg);
    return { userMsg, assistantMsg };
  });

  return NextResponse.json(saved);
}
