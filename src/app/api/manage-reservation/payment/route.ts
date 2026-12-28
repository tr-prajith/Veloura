import { NextResponse } from "next/server";
import { resumeReservationPayment } from "@/server/payment";
import {
  clientKey,
  rateLimitDistributed,
} from "@/server/rateLimit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const limited = await rateLimitDistributed(
      clientKey(req, "resume-payment"),
      8,
      15 * 60_000,
    );

    if (!limited.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many attempts. Please try later.",
        },
        { status: 429 },
      );
    }

    const body = await req.json();

    if (
      typeof body?.reference !== "string" ||
      typeof body?.token !== "string"
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid request." },
        { status: 400 },
      );
    }

    const data = await resumeReservationPayment(
      body.reference,
      body.token,
    );

    return NextResponse.json({ ok: true, data });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Payment could not be resumed.",
      },
      { status: 409 },
    );
  }
}
