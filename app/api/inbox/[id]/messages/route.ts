import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gte } from "drizzle-orm";
import { studentConnections, studentMessages } from "../../../../../db/schema";
import { canMessage, cleanMessage } from "../../../../inbox/policy.js";
import { readBody, sameOrigin, studentContext, unavailable } from "../../../../inbox/server";

export const dynamic = "force-dynamic";

async function acceptedConnection(id: string, userId: string, db: NonNullable<Awaited<ReturnType<typeof studentContext>>["db"]>) {
  const connection = await db.select().from(studentConnections).where(eq(studentConnections.id, id)).get();
  return connection && canMessage(connection, userId) ? connection : null;
}

export async function GET(_request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  const { id } = await route.params;
  const connection = await acceptedConnection(id, context.user.userId, context.db);
  if (!connection) return unavailable();
  const rows = await context.db.select({ id: studentMessages.id, senderId: studentMessages.senderId, body: studentMessages.body, createdAt: studentMessages.createdAt })
    .from(studentMessages).where(eq(studentMessages.connectionId, id)).orderBy(desc(studentMessages.createdAt), desc(studentMessages.id)).limit(50);
  return NextResponse.json({ messages: rows.reverse().map(row => ({
    id: row.id, sender: row.senderId === context.user.userId ? "self" : "peer", body: row.body, createdAt: row.createdAt,
  })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await route.params;
  const connection = await acceptedConnection(id, context.user.userId, context.db);
  if (!connection) return unavailable();
  const payload = await readBody(request, 1024);
  if (payload instanceof NextResponse || typeof payload !== "object" || payload === null) return payload instanceof NextResponse ? payload : NextResponse.json({ error: "Invalid request" }, { status: 400 });
  let body: string;
  try { body = cleanMessage((payload as Record<string, unknown>).body); }
  catch { return NextResponse.json({ error: "Write a message up to 500 characters" }, { status: 400 }); }
  const cutoff = new Date(Date.now() - 60 * 1000).toISOString();
  const recent = await context.db.select({ id: studentMessages.id }).from(studentMessages)
    .where(and(eq(studentMessages.connectionId, id), eq(studentMessages.senderId, context.user.userId), gte(studentMessages.createdAt, cutoff)));
  if (recent.length >= 8) return NextResponse.json({ error: "You're sending too quickly. Wait a minute." }, { status: 429 });
  const now = new Date().toISOString();
  const messageId = crypto.randomUUID();
  await context.db.insert(studentMessages).values({ id: messageId, connectionId: id, senderId: context.user.userId, body, createdAt: now });
  await context.db.update(studentConnections).set({ updatedAt: now }).where(and(eq(studentConnections.id, id), eq(studentConnections.status, "accepted")));
  return NextResponse.json({ id: messageId, createdAt: now }, { status: 201 });
}
