import { NextResponse } from "next/server";
import { restaurantService } from "@/server/services/restaurantService";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";

export async function POST(req: Request) {
  const limited = await rateLimitDistributed(clientKey(req, "manage-reservation"), 20, 10 * 60 * 1000);
  if (!limited.allowed) {
    return NextResponse.json({ ok: false, error: "Too many attempts. Please try again shortly." }, { status: 429 });
  }
  try {
    const body = await req.json();
    const data = body?.token
      ? await restaurantService.reservationByToken(body?.reference, body?.token)
      : await restaurantService.lookupReservation(body?.reference, body?.email);
    return NextResponse.json({ ok: true, data });
  } catch {
    return NextResponse.json({ ok: false, error: "Reservation not found or details do not match." }, { status: 404 });
  }
}
