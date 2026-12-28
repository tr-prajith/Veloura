import { NextResponse } from "next/server";
import { requestManageOtp } from "@/server/otp";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";
export async function POST(req: Request) {
  const limited = await rateLimitDistributed(clientKey(req, "otp-request"), 3, 15 * 60_000);
  if (!limited.allowed) return NextResponse.json({ok:false,error:"Please wait before requesting another code."},{status:429});
  try { const body=await req.json(); await requestManageOtp(body.reference,body.email);return NextResponse.json({ok:true,message:"If the details match, a code has been sent to the booking email."}); }
  catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:"Verification unavailable"},{status:503});}
}
