import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { applicationTracker } from "../../../db/schema";
import { opportunityIds } from "../../opportunity-ids.js";
import { readBody, sameOrigin, studentContext } from "../../inbox/server";

export const dynamic = "force-dynamic";

export const statuses = ["interested", "preparing", "applied", "interview", "offer", "closed"] as const;
export const deadlineSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).nullable();

export async function GET() {
  const context = await studentContext();
  if ("error" in context) return context.error;
  const applications = await context.db.select().from(applicationTracker)
    .where(eq(applicationTracker.userId, context.user.userId)).orderBy(desc(applicationTracker.updatedAt)).limit(100);
  return NextResponse.json({ applications: applications.map(({ userId: _userId, ...item }) => item) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const payload = await readBody(request, 1024);
  if (payload instanceof NextResponse) return payload;
  const parsed = z.object({ opportunityId: z.string().max(80) }).strict().safeParse(payload);
  if (!parsed.success || !opportunityIds.has(parsed.data.opportunityId)) return NextResponse.json({ error: "Choose a catalog opportunity" }, { status: 400 });
  const existing = await context.db.select({ id: applicationTracker.id }).from(applicationTracker)
    .where(eq(applicationTracker.userId, context.user.userId));
  if (existing.length >= 100) return NextResponse.json({ error: "Tracker limit reached" }, { status: 429 });
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await context.db.insert(applicationTracker).values({
    id, userId: context.user.userId, opportunityId: parsed.data.opportunityId,
    status: "interested", deadline: null, notes: "", createdAt: now, updatedAt: now,
  }).onConflictDoNothing();
  const row = await context.db.select().from(applicationTracker)
    .where(eq(applicationTracker.userId, context.user.userId)).all();
  const match = row.find(item => item.opportunityId === parsed.data.opportunityId);
  return NextResponse.json({ id: match?.id, existing: match?.id !== id }, { status: match?.id === id ? 201 : 200 });
}
