import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { writingDrafts } from "../../../../db/schema";
import { readBody, sameOrigin, studentContext, unavailable } from "../../../inbox/server";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  prompt: z.string().trim().max(500),
  format: z.enum(["short", "cover", "email"]),
  body: z.string().trim().min(20).max(5000),
}).strict();

export async function PATCH(request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await route.params;
  const payload = await readBody(request, 7000);
  if (payload instanceof NextResponse) return payload;
  const parsed = updateSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Check the draft" }, { status: 400 });
  const now = new Date().toISOString();
  const rows = await context.db.update(writingDrafts).set({ ...parsed.data, updatedAt: now })
    .where(and(eq(writingDrafts.id, id), eq(writingDrafts.userId, context.user.userId))).returning({ id: writingDrafts.id });
  if (!rows.length) return unavailable();
  return NextResponse.json({ id, updatedAt: now });
}

export async function DELETE(request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await route.params;
  const rows = await context.db.delete(writingDrafts)
    .where(and(eq(writingDrafts.id, id), eq(writingDrafts.userId, context.user.userId))).returning({ id: writingDrafts.id });
  if (!rows.length) return unavailable();
  return NextResponse.json({ ok: true });
}
