import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gte, or } from "drizzle-orm";
import { z } from "zod";
import { appUsers, studentConnections, studentProfiles } from "../../../db/schema";
import { clearStudentInbox } from "../../inbox/data";
import { canonicalPair, normalizeConnectionCode } from "../../inbox/policy.js";
import { readBody, sameOrigin, studentContext } from "../../inbox/server";

export const dynamic = "force-dynamic";

const nicknameSchema = z.string().trim().min(2).max(24).regex(/^[\p{L}\p{N} ._-]+$/u);

function newPeerCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map(byte => alphabet[byte % alphabet.length]).join("");
}

export async function GET() {
  const context = await studentContext();
  if ("error" in context) return context.error;
  const { db, user, account } = context;
  const rows = await db.select().from(studentConnections)
    .where(or(eq(studentConnections.studentAId, user.userId), eq(studentConnections.studentBId, user.userId)))
    .orderBy(desc(studentConnections.updatedAt));
  const connections = [];
  for (const row of rows) {
    if (row.status !== "pending" && row.status !== "accepted") continue;
    const peerId = row.studentAId === user.userId ? row.studentBId : row.studentAId;
    const peer = await db.select({ displayName: appUsers.displayName }).from(appUsers).where(eq(appUsers.userId, peerId)).get();
    if (!peer) continue;
    connections.push({
      id: row.id, status: row.status, direction: row.status === "pending" ? (row.requestedById === user.userId ? "outbound" : "inbound") : null,
      peerName: peer.displayName, updatedAt: row.updatedAt,
    });
  }
  return NextResponse.json({ enabled: Boolean(account.peerCode), peerCode: account.peerCode, displayName: account.displayName, connections }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const { db, user, account } = context;
  const payload = await readBody(request, 512);
  if (payload instanceof NextResponse || typeof payload !== "object" || payload === null) return payload instanceof NextResponse ? payload : NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const action = (payload as Record<string, unknown>).action;
  if (action === "enable") {
    const parsed = nicknameSchema.safeParse((payload as Record<string, unknown>).displayName);
    if (!parsed.success) return NextResponse.json({ error: "Choose a nickname of 2–24 letters or numbers" }, { status: 400 });
    if (account.peerCode) return NextResponse.json({ error: "Inbox is already enabled" }, { status: 409 });
    const peerCode = newPeerCode();
    await db.update(appUsers).set({ peerCode, displayName: parsed.data }).where(eq(appUsers.userId, user.userId));
    return NextResponse.json({ enabled: true, peerCode, displayName: parsed.data }, { status: 201 });
  }
  if (action !== "request") return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  if (!account.peerCode) return NextResponse.json({ error: "Enable your inbox first" }, { status: 403 });
  let code: string;
  try { code = normalizeConnectionCode((payload as Record<string, unknown>).peerCode); }
  catch { return NextResponse.json({ error: "Enter a valid student code" }, { status: 400 }); }
  const peer = await db.select().from(appUsers).where(eq(appUsers.peerCode, code)).get();
  if (!peer || peer.role !== "student" || peer.userId === user.userId) return NextResponse.json({ error: "Student code not found" }, { status: 404 });
  const peerProfile = await db.select({ userId: studentProfiles.userId }).from(studentProfiles).where(eq(studentProfiles.userId, peer.userId)).get();
  if (!peerProfile) return NextResponse.json({ error: "Student code not found" }, { status: 404 });
  const [studentAId, studentBId] = canonicalPair(user.userId, peer.userId);
  const existing = await db.select({ status: studentConnections.status }).from(studentConnections)
    .where(and(eq(studentConnections.studentAId, studentAId), eq(studentConnections.studentBId, studentBId))).get();
  if (existing) return NextResponse.json({ error: "A request or conversation already exists for this code" }, { status: 409 });
  const all = await db.select({ status: studentConnections.status }).from(studentConnections)
    .where(or(eq(studentConnections.studentAId, user.userId), eq(studentConnections.studentBId, user.userId)));
  if (all.filter(item => item.status === "pending" || item.status === "accepted").length >= 30) return NextResponse.json({ error: "Connection limit reached" }, { status: 429 });
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const recent = await db.select({ id: studentConnections.id }).from(studentConnections)
    .where(and(eq(studentConnections.requestedById, user.userId), gte(studentConnections.createdAt, cutoff)));
  if (recent.length >= 10) return NextResponse.json({ error: "Try again tomorrow" }, { status: 429 });
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  try {
    await db.insert(studentConnections).values({ id, studentAId, studentBId, requestedById: user.userId, status: "pending", createdAt: now, updatedAt: now });
  } catch { return NextResponse.json({ error: "A request already exists" }, { status: 409 }); }
  return NextResponse.json({ id, status: "pending" }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const payload = await readBody(request, 256);
  if (payload instanceof NextResponse || typeof payload !== "object" || payload === null) return payload instanceof NextResponse ? payload : NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const parsed = nicknameSchema.safeParse((payload as Record<string, unknown>).displayName);
  if (!parsed.success || !context.account.peerCode) return NextResponse.json({ error: "Enable your inbox and enter a valid nickname" }, { status: 400 });
  await context.db.update(appUsers).set({ displayName: parsed.data }).where(eq(appUsers.userId, context.user.userId));
  return NextResponse.json({ displayName: parsed.data });
}

export async function DELETE(request: NextRequest) {
  const context = await studentContext();
  if ("error" in context) return context.error;
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  await clearStudentInbox(context.db, context.user.userId);
  return NextResponse.json({ ok: true });
}
