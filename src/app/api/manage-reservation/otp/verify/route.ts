import { NextResponse } from "next/server";
import { verifyManageOtp } from "@/server/otp";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";
export async function POST(req: Request) {
  const limited = await rateLimitDistributed(clientKey(req, "otp-verify"), 8, 15 * 60_000);
  if (!limited.allowed) return NextResponse.json({ok:false,error:"Too many attempts. Try again later."},{status:429});
  try {const body=await req.json();const result=await verifyManageOtp(body.reference,body.email,body.code);if(!result.verified)return NextResponse.json({ok:false,error:"Invalid or expired verification code."},{status:401});return NextResponse.json({ok:true,data:result});}
  catch{return NextResponse.json({ok:false,error:"Invalid or expired verification code."},{status:401});}
}
