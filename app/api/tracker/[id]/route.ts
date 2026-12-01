import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { applicationTracker } from "../../../../db/schema";
import { deadlineSchema, statuses } from "../route";
import { readBody, sameOrigin, studentContext, unavailable } from "../../../inbox/server";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  status: z.enum(statuses),
  deadline: deadlineSchema,
  notes: z.string().trim().max(1000),
}).strict();

export async function PATCH(request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await route.params;
  const payload = await readBody(request, 2048);
  if (payload instanceof NextResponse) return payload;
  const parsed = updateSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Check the status, deadline, and notes" }, { status: 400 });
  const updatedAt = new Date().toISOString();
  const rows = await context.db.update(applicationTracker).set({ ...parsed.data, updatedAt })
    .where(and(eq(applicationTracker.id, id), eq(applicationTracker.userId, context.user.userId))).returning({ id: applicationTracker.id });
  if (!rows.length) return unavailable();
  return NextResponse.json({ id, updatedAt });
}

export async function DELETE(request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await route.params;
  const rows = await context.db.delete(applicationTracker)
    .where(and(eq(applicationTracker.id, id), eq(applicationTracker.userId, context.user.userId))).returning({ id: applicationTracker.id });
  if (!rows.length) return unavailable();
  return NextResponse.json({ ok: true });
}
