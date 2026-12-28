import { restaurantService } from "@/server/services/restaurantService";
import { fail, ok } from "@/server/http";
import { requireAdminApi } from "@/server/auth";
import { createOrderForReservation, markPaymentFailed } from "@/server/payment";
import { sendReservationStatusEmail, sendEmail } from "@/server/email";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";

export async function GET() {
  const unauthorized = await requireAdminApi();
  if (unauthorized) return unauthorized;
  try {
    return ok((await restaurantService.snapshot()).reservations);
  } catch (error) {
    return fail(error, 500);
  }
}

export async function POST(req: Request) {
  const limited = await rateLimitDistributed(clientKey(req, "reservation-create"), 20, 10 * 60 * 1000);
  if (!limited.allowed) {
    return Response.json(
      { ok: false, error: "Too many reservation attempts. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } },
    );
  }
  try {
    const body = await req.json();
    const result=await restaurantService.createReservation(body);
    if(result.payNow>0){try{const checkout=await createOrderForReservation(result.id);
      const origin=new URL(req.url).origin;
      const link=`${origin}/manage-booking?reference=${encodeURIComponent(result.id)}&token=${encodeURIComponent(result.manageToken)}`;
      if(typeof body.email==="string")await sendEmail(body.email,`Payment required · ${result.id}`,`<p>Your Veloura reservation ${result.id} is awaiting payment and is not yet confirmed.</p><p><a href="${link}">Manage reservation</a></p>`);
      return ok({...result,checkout},201)}catch(error){await markPaymentFailed(result.id);throw error;}}
    const origin=new URL(req.url).origin;
    const link=`${origin}/manage-booking?reference=${encodeURIComponent(result.id)}&token=${encodeURIComponent(result.manageToken)}`;
    if(typeof body.email==="string")await sendEmail(body.email,`Reservation received · ${result.id}`,`<p>Your Veloura reservation ${result.id} has been received and is pending confirmation.</p><p><a href="${link}">Manage your reservation securely</a></p>`);
    return ok(result, 201);
  } catch (error) {
    return fail(error, 409);
  }
}
