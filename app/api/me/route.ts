import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { appUsers, studentProfiles } from "../../../db/schema";

export const dynamic = "force-dynamic";

const profileSchema = z.object({
  age: z.number().int().min(14).max(19),
  grade: z.enum(["9", "10", "11", "12", "recent"]),
  gpa: z.number().min(0).max(10).nullable(),
  gpaType: z.enum(["weighted", "unweighted"]).default("unweighted"),
  oaklandResident: z.boolean(),
  interests: z.array(z.enum(["arts", "technology", "science", "health", "business", "community", "environment", "sports"])).max(8),
  preferredType: z.enum(["both", "scholarship", "internship", "job"]),
  savedIds: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(100),
}).strict().refine(profile => profile.gpaType === "weighted" || profile.gpa === null || profile.gpa <= 4, { message: "Unweighted GPA cannot exceed 4.0", path: ["gpa"] });

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const row = await getDb().select().from(studentProfiles).where(eq(studentProfiles.userId, user.userId)).get();
  if (!row) return NextResponse.json({ profile: null }, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ profile: {
    age: row.age,
    grade: row.grade,
    gpa: row.gpaHundredths === null ? null : row.gpaHundredths / 100,
    gpaType: row.gpaType,
    oaklandResident: row.oaklandResident,
    interests: JSON.parse(row.interestsJson),
    preferredType: row.preferredType,
    savedIds: JSON.parse(row.savedIdsJson),
  } }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: NextRequest) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const account = await getDb().select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (account?.role !== "student") return NextResponse.json({ error: "Student account required" }, { status: 403 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const raw = await request.text();
  if (raw.length > 4096) return NextResponse.json({ error: "Profile too large" }, { status: 400 });
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const parsed = profileSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Check your profile answers" }, { status: 400 });
  const profile = parsed.data;
  const values = {
    age: profile.age,
    grade: profile.grade,
    gpaHundredths: profile.gpa === null ? null : Math.round(profile.gpa * 100),
    gpaType: profile.gpaType,
    oaklandResident: profile.oaklandResident,
    interestsJson: JSON.stringify([...new Set(profile.interests)]),
    preferredType: profile.preferredType,
    savedIdsJson: JSON.stringify([...new Set(profile.savedIds)]),
    updatedAt: new Date().toISOString(),
  };
  await getDb().insert(studentProfiles).values({ userId: user.userId, ...values }).onConflictDoUpdate({ target: studentProfiles.userId, set: values });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  await getDb().delete(studentProfiles).where(eq(studentProfiles.userId, user.userId));
  return NextResponse.json({ ok: true });
}
