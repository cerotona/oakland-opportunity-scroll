import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { studentConnections } from "../../../../db/schema";
import { canAccept } from "../../../inbox/policy.js";
import { readBody, sameOrigin, studentContext, unavailable } from "../../../inbox/server";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, route: { params: Promise<{ id: string }> }) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { id } = await route.params;
  const { db, user } = context;
  const connection = await db.select().from(studentConnections).where(eq(studentConnections.id, id)).get();
  if (!connection || (connection.studentAId !== user.userId && connection.studentBId !== user.userId)) return unavailable();
  const payload = await readBody(request, 128);
  if (payload instanceof NextResponse || typeof payload !== "object" || payload === null) return payload instanceof NextResponse ? payload : NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const action = (payload as Record<string, unknown>).action;
  const now = new Date().toISOString();
  if (action === "accept" || action === "decline") {
    if (!canAccept(connection, user.userId)) return NextResponse.json({ error: "Only the recipient may answer this request" }, { status: 403 });
    const status = action === "accept" ? "accepted" : "declined";
    const changed = await db.update(studentConnections).set({ status, updatedAt: now })
      .where(and(eq(studentConnections.id, id), eq(studentConnections.status, "pending"))).returning({ id: studentConnections.id });
    if (!changed.length) return NextResponse.json({ error: "Request already changed" }, { status: 409 });
    return NextResponse.json({ status });
  }
  if (action === "cancel") {
    if (connection.status !== "pending" || connection.requestedById !== user.userId) return NextResponse.json({ error: "Only the sender may cancel a pending request" }, { status: 403 });
    await db.update(studentConnections).set({ status: "declined", updatedAt: now }).where(eq(studentConnections.id, id));
    return NextResponse.json({ status: "declined" });
  }
  if (action === "block") {
    if (connection.status === "blocked") return NextResponse.json({ status: "blocked" });
    await db.update(studentConnections).set({ status: "blocked", blockedById: user.userId, updatedAt: now }).where(eq(studentConnections.id, id));
    return NextResponse.json({ status: "blocked" });
  }
  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
