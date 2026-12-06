import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { getDb } from "../../../db";
import { counselorAccess, counselorFollows, counselorPostings } from "../../../db/schema";
import { pacificDate } from "../../counselor/policy.js";
import { studentContext } from "../../inbox/server";

export const dynamic = "force-dynamic";
const safeNames = {
  id: counselorPostings.id, type: counselorPostings.type, title: counselorPostings.title,
  organization: counselorPostings.organization, summary: counselorPostings.summary,
  eligibility: counselorPostings.eligibility, offer: counselorPostings.offer,
  location: counselorPostings.location, url: counselorPostings.url, minAge: counselorPostings.minAge,
  maxAge: counselorPostings.maxAge, deadline: counselorPostings.deadline,
  counselorId: counselorAccess.publicId, counselorName: counselorAccess.displayName,
};
const current = () => and(isNull(counselorPostings.archivedAt), gte(counselorPostings.deadline, pacificDate()));

export async function GET(request: NextRequest) {
  const headers={ "Cache-Control": "no-store" };
  if (request.nextUrl.searchParams.get("following") === "1") {
    const ctx = await studentContext();
    if ("error" in ctx) return ctx.error;
    const posts = await ctx.db.select(safeNames).from(counselorPostings)
      .innerJoin(counselorAccess,eq(counselorPostings.authorId,counselorAccess.userId))
      .innerJoin(counselorFollows,and(eq(counselorFollows.counselorPublicId,counselorAccess.publicId),eq(counselorFollows.studentId,ctx.user.userId)))
      .where(current()).orderBy(desc(counselorPostings.createdAt)).limit(100);
    return NextResponse.json({ posts }, { headers });
  }
  const posts = await getDb().select(safeNames).from(counselorPostings)
    .innerJoin(counselorAccess,eq(counselorPostings.authorId,counselorAccess.userId))
    .where(current()).orderBy(desc(counselorPostings.createdAt)).limit(100);
  return NextResponse.json({ posts }, { headers });
}
