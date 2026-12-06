import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { appUsers, opportunityInquiries, studentProfiles } from "../../../db/schema";

export const dynamic = "force-dynamic";
const inquirySchema = z.object({
  counselorCode: z.string().trim().toUpperCase().regex(/^C[A-HJ-NP-Z2-9]{12}$/),
  opportunityId: z.enum(["oakland-promise-2027", "calkids", "yep", "curyj", "trybe", "ebmud", "oakland-summer", "youth-beat", "promise-great-expectations", "promise-k12", "moore-memorial", "rising-sun", "new-door", "team-oakland", "oakland-recreation-aide", "oakland-lifeguard", "oakland-sports-official", "east-bay-parks-jobs"]),
  message: z.string().trim().min(1).max(1000),
  shareProfile: z.literal(true),
}).strict();
const statusSchema = z.object({ id: z.string().uuid(), status: z.enum(["new", "reviewed"]) }).strict();
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const db = getDb();
  const account = await db.select({ role: appUsers.role }).from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (account?.role !== "teacher") return NextResponse.json({ error: "Counselor account required" }, { status: 403 });
  const rows = await db.select().from(opportunityInquiries).where(eq(opportunityInquiries.counselorUserId, user.userId)).orderBy(desc(opportunityInquiries.createdAt)).limit(100);
  return NextResponse.json({ inquiries: rows.map(row => ({ id: row.id, opportunityId: row.opportunityId, message: row.message, student: JSON.parse(row.profileSnapshotJson), status: row.status, createdAt: row.createdAt })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const raw = await request.text();
  if (raw.length > 1800) return NextResponse.json({ error: "Message is too large" }, { status: 400 });
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = inquirySchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Enter the counselor code, message, and confirm profile sharing" }, { status: 400 });
  const db = getDb();
  const [account, profile, counselor] = await Promise.all([
    db.select({ role: appUsers.role }).from(appUsers).where(eq(appUsers.userId, user.userId)).get(),
    db.select().from(studentProfiles).where(eq(studentProfiles.userId, user.userId)).get(),
    db.select({ userId: appUsers.userId }).from(appUsers).where(and(eq(appUsers.counselorCode, parsed.data.counselorCode), eq(appUsers.role, "teacher"))).get(),
  ]);
  if (account?.role !== "student" || !profile) return NextResponse.json({ error: "Complete a student profile before contacting a counselor" }, { status: 403 });
  if (!counselor) return NextResponse.json({ error: "Counselor code not found" }, { status: 404 });
  if (counselor.userId === user.userId) return NextResponse.json({ error: "Choose a counselor account" }, { status: 400 });
  const interests = JSON.parse(profile.interestsJson);
  const snapshot = { age: profile.age, grade: profile.grade, oaklandResident: profile.oaklandResident, interests };
  await db.insert(opportunityInquiries).values({ id: crypto.randomUUID(), counselorUserId: counselor.userId, studentUserId: user.userId, opportunityId: parsed.data.opportunityId, message: parsed.data.message, profileSnapshotJson: JSON.stringify(snapshot), status: "new", createdAt: new Date().toISOString() });
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const raw = await request.text();
  if (raw.length > 256) return NextResponse.json({ error: "Request too large" }, { status: 400 });
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = statusSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid inquiry status" }, { status: 400 });
  const db = getDb();
  const account = await db.select({ role: appUsers.role }).from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (account?.role !== "teacher") return NextResponse.json({ error: "Counselor account required" }, { status: 403 });
  await db.update(opportunityInquiries).set({ status: parsed.data.status }).where(and(eq(opportunityInquiries.id, parsed.data.id), eq(opportunityInquiries.counselorUserId, user.userId))).run();
  return NextResponse.json({ ok: true });
}
