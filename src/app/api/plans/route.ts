import { NextResponse } from "next/server";
import { readDb } from "@/lib/db/store";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    plans: db.plans.filter((p) => p.isActive),
  });
}
