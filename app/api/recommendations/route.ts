import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { appUsers, recommendations, studentProfiles } from "../../../db/schema";

export const dynamic = "force-dynamic";

const opportunityIds = new Set([
  "oakland-promise-2027", "calkids", "yep", "curyj", "trybe", "ebmud", "oakland-summer", "youth-beat",
  "promise-great-expectations", "promise-k12", "moore-memorial", "rising-sun", "new-door", "team-oakland",
  "oakland-recreation-aide", "oakland-lifeguard", "oakland-sports-official", "east-bay-parks-jobs",
]);
const bodySchema = z.object({
  studentCode: z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{12}$/),
  opportunityId: z.string().max(80),
  note: z.string().trim().max(280).default(""),
}).strict();

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const db = getDb();
  const account = await db.select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (!account) return NextResponse.json({ error: "Create an account first" }, { status: 403 });
  if (account.role === "student") {
    const rows = await db.select({ id: recommendations.id, opportunityId: recommendations.opportunityId, note: recommendations.note, createdAt: recommendations.createdAt, teacherName: appUsers.displayName })
      .from(recommendations).innerJoin(appUsers, eq(recommendations.teacherUserId, appUsers.userId))
      .where(eq(recommendations.studentUserId, user.userId)).orderBy(desc(recommendations.createdAt));
    return NextResponse.json({ recommendations: rows }, { headers: { "Cache-Control": "no-store" } });
  }
  const rows = await db.select({ id: recommendations.id, opportunityId: recommendations.opportunityId, createdAt: recommendations.createdAt })
    .from(recommendations).where(eq(recommendations.teacherUserId, user.userId)).orderBy(desc(recommendations.createdAt));
  return NextResponse.json({ recommendations: rows }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const db = getDb();
  const teacher = await db.select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (teacher?.role !== "teacher") return NextResponse.json({ error: "Teacher account required" }, { status: 403 });
  const raw = await request.text();
  if (raw.length > 1024) return NextResponse.json({ error: "Request too large" }, { status: 400 });
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success || !opportunityIds.has(parsed.data.opportunityId)) return NextResponse.json({ error: "Check the student code and opportunity" }, { status: 400 });
  const student = await db.select().from(appUsers).where(eq(appUsers.shareCode, parsed.data.studentCode)).get();
  if (!student || student.role !== "student") return NextResponse.json({ error: "Student code not found" }, { status: 404 });
  const profile = await db.select({ userId: studentProfiles.userId }).from(studentProfiles).where(eq(studentProfiles.userId, student.userId)).get();
  if (!profile) return NextResponse.json({ error: "Student code not found" }, { status: 404 });
  const existing = await db.select({ id: recommendations.id }).from(recommendations).where(and(eq(recommendations.teacherUserId, user.userId), eq(recommendations.studentUserId, student.userId), eq(recommendations.opportunityId, parsed.data.opportunityId))).get();
  if (existing) return NextResponse.json({ error: "Already sent to this student" }, { status: 409 });
  const id = crypto.randomUUID();
  await db.insert(recommendations).values({ id, teacherUserId: user.userId, studentUserId: student.userId, opportunityId: parsed.data.opportunityId, note: parsed.data.note, createdAt: new Date().toISOString() });
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
