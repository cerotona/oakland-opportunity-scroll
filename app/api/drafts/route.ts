import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { writingDrafts } from "../../../db/schema";
import { opportunityIds } from "../../opportunity-ids.js";
import { readBody, sameOrigin, studentContext } from "../../inbox/server";

export const dynamic = "force-dynamic";

const draftSchema = z.object({
  opportunityId: z.string().max(80),
  prompt: z.string().trim().max(500),
  format: z.enum(["short", "cover", "email"]),
  body: z.string().trim().min(20).max(5000),
}).strict();

export async function GET() {
  const context = await studentContext();
  if ("error" in context) return context.error;
  const drafts = await context.db.select().from(writingDrafts)
    .where(eq(writingDrafts.userId, context.user.userId)).orderBy(desc(writingDrafts.updatedAt)).limit(30);
  return NextResponse.json({ drafts: drafts.map(({ userId: _userId, ...draft }) => draft) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const payload = await readBody(request, 7000);
  if (payload instanceof NextResponse) return payload;
  const parsed = draftSchema.safeParse(payload);
  if (!parsed.success || !opportunityIds.has(parsed.data.opportunityId)) return NextResponse.json({ error: "Check the opportunity and draft" }, { status: 400 });
  const existing = await context.db.select({ id: writingDrafts.id }).from(writingDrafts)
    .where(eq(writingDrafts.userId, context.user.userId));
  if (existing.length >= 30) return NextResponse.json({ error: "You can save up to 30 drafts" }, { status: 429 });
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await context.db.insert(writingDrafts).values({ id, userId: context.user.userId, ...parsed.data, createdAt: now, updatedAt: now });
  return NextResponse.json({ id, updatedAt: now }, { status: 201 });
}
