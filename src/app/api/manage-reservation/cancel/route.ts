import { NextResponse } from "next/server";
import { restaurantService } from "@/server/services/restaurantService";
import { refundReservationPayment } from "@/server/payment";
import { sendReservationStatusEmail } from "@/server/email";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";

export async function POST(req: Request) {
  const limited = await rateLimitDistributed(
    clientKey(req, "cancel-reservation"),
    8,
    15 * 60 * 1000,
  );

  if (!limited.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many cancellation attempts. Please try again later.",
      },
      { status: 429 },
    );
  }

  try {
    const body = await req.json();

    const data = await restaurantService.cancelReservation(
      body?.reference,
      body?.token,
      body?.reason,
    );

    const snapshot = await restaurantService.snapshot();

    const reservation = snapshot.reservations.find(
      (r) => r.id === data.id,
    );

    if (!reservation) {
      throw new Error(
        "Reservation was cancelled, but its payment status could not be retrieved.",
      );
    }

    await refundReservationPayment(reservation);

    // Refund reconciliation can change paymentStatus.
    // Read the updated reservation before returning.
    const updatedSnapshot = await restaurantService.snapshot();

    const updated = updatedSnapshot.reservations.find(
      (r) => r.id === data.id,
    );

    if (!updated) {
      throw new Error(
        "Reservation was cancelled, but its latest status could not be retrieved.",
      );
    }

    void sendReservationStatusEmail(updated).catch((error) => {
      console.error(
        "Cancellation email failed:",
        data.id,
        error,
      );
    });

    return NextResponse.json({
      ok: true,
      data: {
        ...data,
        paymentStatus: updated.paymentStatus || "NotRequired",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Cancellation failed.",
      },
      { status: 409 },
    );
  }
}
