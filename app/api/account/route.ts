import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { appUsers, applicationTracker, counselorFollows, gpaShares, recommendations, studentProfiles, writingDrafts } from "../../../db/schema";
import { clearStudentInbox } from "../../inbox/data";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  role: z.enum(["student", "teacher"]),
  displayName: z.string().trim().min(2).max(60).optional(),
}).strict();

function safeOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

function newShareCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map(byte => alphabet[byte % alphabet.length]).join("");
}

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const db = getDb();
  let account = await db.select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (!account) {
    const profile = await db.select({ userId: studentProfiles.userId }).from(studentProfiles).where(eq(studentProfiles.userId, user.userId)).get();
    if (profile) {
      await db.insert(appUsers).values({ userId: user.userId, role: "student", displayName: "Student", shareCode: newShareCode(), createdAt: new Date().toISOString() }).onConflictDoNothing();
      account = await db.select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
    }
  }
  return NextResponse.json({ account: account ? { role: account.role, displayName: account.displayName, shareCode: account.role === "student" ? account.shareCode : null } : null }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!safeOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const raw = await request.text();
  if (raw.length > 512) return NextResponse.json({ error: "Account details too large" }, { status: 400 });
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success || (parsed.data.role === "teacher" && !parsed.data.displayName)) return NextResponse.json({ error: "Choose a role and enter your name" }, { status: 400 });
  const db = getDb();
  const existing = await db.select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (existing) return NextResponse.json({ error: "An account already exists" }, { status: 409 });
  const oldProfile = await db.select({ userId: studentProfiles.userId }).from(studentProfiles).where(eq(studentProfiles.userId, user.userId)).get();
  if (oldProfile && parsed.data.role !== "student") return NextResponse.json({ error: "This sign-in already has a student profile" }, { status: 409 });
  const account = { userId: user.userId, role: parsed.data.role, displayName: parsed.data.role === "teacher" ? parsed.data.displayName! : "Student", shareCode: parsed.data.role === "student" ? newShareCode() : null, createdAt: new Date().toISOString() };
  await db.insert(appUsers).values(account);
  return NextResponse.json({ account: { role: account.role, displayName: account.displayName, shareCode: account.shareCode } }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!safeOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const db = getDb();
  const account = await db.select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (!account) return NextResponse.json({ ok: true });
  if (account.role === "student") {
    await clearStudentInbox(db, user.userId);
    await db.delete(gpaShares).where(eq(gpaShares.studentId,user.userId));
    await db.delete(counselorFollows).where(eq(counselorFollows.studentId,user.userId));
    await db.delete(writingDrafts).where(eq(writingDrafts.userId, user.userId));
    await db.delete(applicationTracker).where(eq(applicationTracker.userId, user.userId));
    await db.delete(recommendations).where(eq(recommendations.studentUserId, user.userId));
    await db.delete(studentProfiles).where(eq(studentProfiles.userId, user.userId));
  } else {
    await db.delete(recommendations).where(eq(recommendations.teacherUserId, user.userId));
  }
  await db.delete(appUsers).where(eq(appUsers.userId, user.userId));
  return NextResponse.json({ ok: true });
}
