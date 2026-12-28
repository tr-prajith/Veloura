
import { restaurantService } from "@/server/services/restaurantService";
import { floorBookingService } from "@/server/services/floorBookingService";
import { fail, ok } from "@/server/http";
import { requireAdminApi } from "@/server/auth";
import { sendReservationStatusEmail } from "@/server/email";
import { refundReservationPayment } from "@/server/payment";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    const { status, preorderStatus } = await req.json();

    if (preorderStatus) {
      return ok(
        await restaurantService.changePreorderStatus(id, preorderStatus)
      );
    }

    const existing = (
      await restaurantService.snapshot()
    ).reservations.find((item) => item.id === id);

    if (!existing) {
      throw new Error("Reservation not found.");
    }

    const reservation =
      existing.bookingType === "floor"
        ? await floorBookingService.changeStatus(id, status)
        : await restaurantService.changeReservationStatus(id, status);

    if (
      status === "Cancelled" &&
      !reservation.preorderPreparedBeforeCancellation
    ) {
      await refundReservationPayment(reservation);
    }

    await sendReservationStatusEmail(reservation);

    return ok(reservation);
  } catch (error) {
    return fail(error, 409);
  }
}
