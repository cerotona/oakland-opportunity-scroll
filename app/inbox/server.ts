import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getChatGPTUser } from "../chatgpt-auth";
import { getDb } from "../../db";
import { appUsers, studentProfiles } from "../../db/schema";

export async function studentContext() {
  const user = await getChatGPTUser();
  if (!user) return { error: NextResponse.json({ error: "Sign in required" }, { status: 401 }) };
  const db = getDb();
  const account = await db.select().from(appUsers).where(eq(appUsers.userId, user.userId)).get();
  if (account?.role !== "student") return { error: NextResponse.json({ error: "Student account required" }, { status: 403 }) };
  const profile = await db.select({ userId: studentProfiles.userId }).from(studentProfiles).where(eq(studentProfiles.userId, user.userId)).get();
  if (!profile) return { error: NextResponse.json({ error: "Complete your student profile first" }, { status: 403 }) };
  return { user, db, account };
}

export function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

export async function readBody(request: NextRequest, maxLength: number): Promise<unknown | NextResponse> {
  const raw = await request.text();
  if (raw.length > maxLength) return NextResponse.json({ error: "Request too large" }, { status: 400 });
  try { return JSON.parse(raw); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
}

export function unavailable() {
  return NextResponse.json({ error: "Conversation unavailable" }, { status: 404 });
}
