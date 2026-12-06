import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { counselorAccess, counselorPostings } from "../../../db/schema";
import { canArchive, canPost, parsePosting } from "../../counselor/policy.js";
import { readBody } from "../../inbox/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const error = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers });

async function context() {
  const user = await getChatGPTUser();
  if (!user) return { denied: error("Sign in first.", 401) } as const;
  const db = getDb();
  const entry = await db.select({ role: counselorAccess.role }).from(counselorAccess)
    .where(eq(counselorAccess.userId, user.userId)).get();
  const role = entry?.role ?? "";
  return canPost(role) ? { db, userId: user.userId, role } : { denied: error("This account hasn’t been approved for counselor posting.", 403) } as const;
}
function validOrigin(request: NextRequest) {
  return request.headers.get("origin") === request.nextUrl.origin && request.headers.get("content-type")?.split(";")[0] === "application/json";
}

export async function GET() {
  const ctx = await context();
  if ("denied" in ctx && ctx.denied) return ctx.denied;
  const rows = await ctx.db.select().from(counselorPostings)
    .where(ctx.role === "admin" ? undefined : eq(counselorPostings.authorId, ctx.userId))
    .orderBy(desc(counselorPostings.createdAt)).limit(100);
  return NextResponse.json({ posts: rows.map(({ authorId: _authorId, ...post }) => post) }, { headers });
}

export async function POST(request: NextRequest) {
  if (!validOrigin(request)) return error("Invalid posting request.", 403);
  const ctx = await context();
  if ("denied" in ctx && ctx.denied) return ctx.denied;
  const body = await readBody(request, 7000);
  if (body instanceof NextResponse) return body;
  let listing;
  try { listing = parsePosting(body); }
  catch (cause) { return error(cause instanceof Error ? cause.message : "Check your listing details.", 400); }
  const id = `counselor-${crypto.randomUUID()}`;
  await ctx.db.insert(counselorPostings).values({ ...listing, id, authorId: ctx.userId, createdAt: new Date().toISOString() });
  return NextResponse.json({ id }, { status: 201, headers });
}

export async function PATCH(request: NextRequest) {
  if (!validOrigin(request)) return error("Invalid posting request.", 403);
  const ctx = await context();
  if ("denied" in ctx && ctx.denied) return ctx.denied;
  const body = await readBody(request, 500);
  if (body instanceof NextResponse) return body;
  if (!body || typeof body !== "object" || !("id" in body) || typeof body.id !== "string" || !/^counselor-[a-f0-9-]{36}$/.test(body.id)) return error("Choose a listing to archive.", 400);
  const row = await ctx.db.select({ authorId: counselorPostings.authorId }).from(counselorPostings).where(eq(counselorPostings.id, body.id)).get();
  if (!row || !canArchive(ctx.userId, row.authorId, ctx.role)) return error("Listing not found.", 404);
  await ctx.db.update(counselorPostings).set({ archivedAt: new Date().toISOString() })
    .where(and(eq(counselorPostings.id, body.id), isNull(counselorPostings.archivedAt)));
  return NextResponse.json({ ok: true }, { headers });
}
