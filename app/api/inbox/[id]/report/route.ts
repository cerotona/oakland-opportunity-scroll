import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { studentConnections, studentMessages, studentReports } from "../../../../../db/schema";
import { readBody, sameOrigin, studentContext, unavailable } from "../../../../inbox/server";

export const dynamic = "force-dynamic";

const reportSchema = z.object({
  reason: z.enum(["bullying", "unsafe", "spam", "other"]),
  details: z.string().trim().max(280).default(""),
  messageId: z.string().uuid().nullable().default(null),
}).strict();

export async function POST(request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await route.params;
  const { db, user } = context;
  const connection = await db.select().from(studentConnections).where(eq(studentConnections.id, id)).get();
  if (!connection || (connection.studentAId !== user.userId && connection.studentBId !== user.userId)) return unavailable();
  if (connection.status !== "accepted" && connection.status !== "pending") return unavailable();
  const payload = await readBody(request, 512);
  if (payload instanceof NextResponse) return payload;
  const parsed = reportSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Choose a report reason" }, { status: 400 });
  if (parsed.data.messageId) {
    const message = await db.select().from(studentMessages).where(eq(studentMessages.id, parsed.data.messageId)).get();
    if (!message || message.connectionId !== id || message.senderId === user.userId) return NextResponse.json({ error: "Message not found" }, { status: 400 });
  }
  const reportedUserId = connection.studentAId === user.userId ? connection.studentBId : connection.studentAId;
  const now = new Date().toISOString();
  await db.insert(studentReports).values({
    id: crypto.randomUUID(), connectionId: id, reporterId: user.userId, reportedUserId,
    messageId: parsed.data.messageId, reason: parsed.data.reason, details: parsed.data.details, createdAt: now,
  });
  await db.update(studentConnections).set({ status: "blocked", blockedById: user.userId, updatedAt: now }).where(eq(studentConnections.id, id));
  return NextResponse.json({ ok: true, status: "blocked" });
}
