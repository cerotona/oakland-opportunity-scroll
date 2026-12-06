import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { counselorAccess, gpaShares, studentProfiles, verifiedSchoolMemberships } from "../../../db/schema";
import { readBody, studentContext } from "../../inbox/server";

export const dynamic = "force-dynamic";
const staffMembership=alias(verifiedSchoolMemberships,"staff_membership");
const headers={ "Cache-Control":"no-store" };
const error=(error:string,status:number)=>NextResponse.json({error},{status,headers});
type Db = ReturnType<typeof getDb>;
const schoolFor = (db:Db, id:string) => db.select({school:verifiedSchoolMemberships.schoolId})
  .from(verifiedSchoolMemberships).where(eq(verifiedSchoolMemberships.userId,id)).get();

export async function GET(request:NextRequest) {
  if(request.nextUrl.searchParams.get("view")==="counselor"){
    const user=await getChatGPTUser();
    if(!user) return error("Sign in first.",401);
    const db=getDb();
    const counselor=await db.select({id:counselorAccess.publicId}).from(counselorAccess)
      .where(and(eq(counselorAccess.userId,user.userId),eq(counselorAccess.role,"counselor"))).get();
    if(!counselor) return error("Only an approved school counselor can view shared GPAs.",403);
    const school=(await schoolFor(db,user.userId))?.school;
    if(!school) return error("Your school membership hasn’t been verified.",403);
    const shared=await db.select({id:gpaShares.studentId,gpaHundredths:studentProfiles.gpaHundredths,gpaType:studentProfiles.gpaType})
      .from(gpaShares)
      .innerJoin(verifiedSchoolMemberships,and(eq(verifiedSchoolMemberships.userId,gpaShares.studentId),eq(verifiedSchoolMemberships.schoolId,gpaShares.schoolId)))
      .innerJoin(studentProfiles,eq(studentProfiles.userId,gpaShares.studentId))
      .innerJoin(staffMembership,and(eq(staffMembership.userId,user.userId),eq(staffMembership.schoolId,gpaShares.schoolId)))
      .innerJoin(counselorAccess,and(eq(counselorAccess.publicId,gpaShares.counselorPublicId),eq(counselorAccess.userId,user.userId),eq(counselorAccess.role,"counselor")))
      .where(and(eq(gpaShares.counselorPublicId,counselor.id),eq(gpaShares.schoolId,school),isNotNull(studentProfiles.gpaHundredths)))
      .orderBy(asc(gpaShares.studentId)).limit(100);
    const rows=await Promise.all(shared.map(async row=>{
      const code=await shortReference(row.id,counselor.id);
      return { code,gpa:row.gpaHundredths===null?null:row.gpaHundredths/100,type:row.gpaType };
    }));
    return NextResponse.json({ rows },{headers});
  }
  const ctx=await studentContext();
  if("error" in ctx) return ctx.error;
  const school=(await schoolFor(ctx.db,ctx.user.userId))?.school;
  if(!school) return NextResponse.json({verified:false,counselors:[]},{headers});
  const directory=await ctx.db.select({id:counselorAccess.publicId,name:counselorAccess.displayName})
    .from(counselorAccess).innerJoin(verifiedSchoolMemberships,eq(verifiedSchoolMemberships.userId,counselorAccess.userId))
    .where(and(eq(verifiedSchoolMemberships.schoolId,school),eq(counselorAccess.role,"counselor")))
    .orderBy(asc(counselorAccess.displayName)).limit(100);
  const shares=await ctx.db.select({id:gpaShares.counselorPublicId}).from(gpaShares)
    .where(and(eq(gpaShares.studentId,ctx.user.userId),eq(gpaShares.schoolId,school)));
  const shared=new Set(shares.map(s=>s.id));
  return NextResponse.json({verified:true,counselors:await Promise.all(directory.map(async c=>({...c,shared:shared.has(c.id),code:shared.has(c.id)?await shortReference(ctx.user.userId,c.id):null})))},{headers});
}
async function shortReference(studentId:string,counselorId:string){
  const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([studentId,counselorId]))));
  return Array.from(hash.subarray(0,5),b=>b.toString(16).padStart(2,"0")).join("").toUpperCase();
}

export async function PUT(request:NextRequest) {
  if(request.headers.get("origin")!==request.nextUrl.origin||request.headers.get("content-type")?.split(";")[0]!=="application/json") return error("Invalid request.",403);
  const ctx=await studentContext();
  if("error" in ctx) return ctx.error;
  const payload=await readBody(request,500);
  if(payload instanceof NextResponse) return payload;
  if(!payload||typeof payload!=="object"||!("id" in payload)||typeof payload.id!=="string"||!/^[a-zA-Z0-9-]{8,80}$/.test(payload.id)||!("share" in payload)||typeof payload.share!=="boolean") return error("Choose a counselor.",400);
  if(!payload.share){
    await ctx.db.delete(gpaShares).where(and(eq(gpaShares.studentId,ctx.user.userId),eq(gpaShares.counselorPublicId,payload.id)));
  } else {
    const school=(await schoolFor(ctx.db,ctx.user.userId))?.school;
    if(!school) return error("Your school membership hasn’t been verified.",403);
    const counselor=await ctx.db.select({id:counselorAccess.publicId}).from(counselorAccess)
      .innerJoin(verifiedSchoolMemberships,eq(verifiedSchoolMemberships.userId,counselorAccess.userId))
      .where(and(eq(counselorAccess.publicId,payload.id),eq(counselorAccess.role,"counselor"),eq(verifiedSchoolMemberships.schoolId,school))).get();
    if(!counselor) return error("Choose an approved counselor at your verified school.",403);
    await ctx.db.insert(gpaShares).values({studentId:ctx.user.userId,counselorPublicId:counselor.id,schoolId:school})
      .onConflictDoUpdate({target:[gpaShares.studentId,gpaShares.counselorPublicId],set:{schoolId:school}});
  }
  return NextResponse.json({ok:true},{headers});
}
