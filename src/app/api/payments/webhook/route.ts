import { verifyWebhook } from "@/server/payment";
import { NextResponse } from "next/server";
export const runtime="nodejs";
export async function POST(req:Request){try{const raw=await req.text();await verifyWebhook(raw,req.headers.get("x-razorpay-signature")||"");return NextResponse.json({ok:true})}catch{return NextResponse.json({ok:false},{status:400})}}
