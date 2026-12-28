import { confirmPayment } from "@/server/payment";
import { sendReservationStatusEmail } from "@/server/email";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";
import { NextResponse } from "next/server";
export async function POST(req:Request){
 const limited=await rateLimitDistributed(clientKey(req,"payment-verify"),20,15*60_000);if(!limited.allowed)return NextResponse.json({ok:false,error:"Too many attempts."},{status:429});
 try{const b=await req.json();if(!b.razorpay_signature)return NextResponse.json({ok:false,error:"Missing signature"},{status:400});const r=await confirmPayment(b.razorpay_order_id,b.razorpay_payment_id,b.razorpay_signature);void sendReservationStatusEmail(r);return NextResponse.json({ok:true,data:{id:r.id,status:r.status,paymentStatus:r.paymentStatus}})}catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:"Payment verification failed"},{status:409})}
}
