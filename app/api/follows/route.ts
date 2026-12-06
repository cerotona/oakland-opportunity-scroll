import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { counselorAccess, counselorFollows } from "../../../db/schema";
import { readBody, studentContext } from "../../inbox/server";

export const dynamic = "force-dynamic";
const headers={ "Cache-Control": "no-store" };
const error=(error:string,status:number)=>NextResponse.json({error},{status,headers});
export async function GET() {
  const ctx=await studentContext();
  if("error" in ctx) return ctx.error;
  const directory=await ctx.db.select({id:counselorAccess.publicId,name:counselorAccess.displayName})
    .from(counselorAccess).orderBy(asc(counselorAccess.displayName)).limit(200);
  const follows=await ctx.db.select({id:counselorFollows.counselorPublicId})
    .from(counselorFollows).where(eq(counselorFollows.studentId,ctx.user.userId));
  return NextResponse.json({directory,following:follows.map(x=>x.id)},{headers});
}
export async function PUT(request:NextRequest) {
  if(request.headers.get("origin")!==request.nextUrl.origin || request.headers.get("content-type")?.split(";")[0]!=="application/json") return error("Invalid request.",403);
  const ctx=await studentContext();
  if("error" in ctx) return ctx.error;
  const payload=await readBody(request,500);
  if(payload instanceof NextResponse) return payload;
  if(!payload||typeof payload!=="object"||!("id" in payload)||typeof payload.id!=="string"||!/^[a-zA-Z0-9-]{8,80}$/.test(payload.id)||!("follow" in payload)||typeof payload.follow!=="boolean") return error("Choose a counselor.",400);
  const row=await ctx.db.select({id:counselorAccess.publicId}).from(counselorAccess).where(eq(counselorAccess.publicId,payload.id)).get();
  if(!row) return error("Counselor not found.",404);
  if(payload.follow) {
    await ctx.db.insert(counselorFollows).values({studentId:ctx.user.userId,counselorPublicId:row.id}).onConflictDoNothing();
  } else {
    await ctx.db.delete(counselorFollows).where(and(eq(counselorFollows.studentId,ctx.user.userId),eq(counselorFollows.counselorPublicId,row.id)));
  }
  return NextResponse.json({ok:true},{headers});
}
