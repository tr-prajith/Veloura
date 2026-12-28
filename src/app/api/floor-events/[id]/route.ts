import { floorEventService } from "@/server/services/floorEventService";
import { requireAdminApi } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { sendEmail } from "@/server/email";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    const { decision, adminNote } = await req.json();

    const result = await floorEventService.decide(
      id,
      decision,
      adminNote,
    );

    const { request, reservation, manageToken } = result;

    const origin = new URL(req.url).origin;

    const manageLink =
      reservation && manageToken
        ? `${origin}/manage-booking?reference=${encodeURIComponent(
            reservation.id,
          )}&token=${encodeURIComponent(manageToken)}`
        : null;

    const approved = decision === "Approved";

    const subject = approved
      ? `Private event approved · ${request.id}`
      : `Private event request update · ${request.id}`;

    const html = approved
      ? `<p>Your private event request <strong>${request.id}</strong> has been approved.</p>
         <p>Reservation: ${reservation?.id}</p>
         <p>Space fee: ₹${request.spaceFee}</p>
         <p>Food estimate: ₹${request.foodEstimate}</p>
         <p>Please contact the restaurant to arrange payment.</p>
         ${manageLink ? `<p><a href="${manageLink}">Manage reservation</a></p>` : ""}`
      : `<p>Your private event request <strong>${request.id}</strong> could not be approved.</p>
         <p>Please contact the restaurant for alternative arrangements.</p>`;

    const emailSent = await sendEmail(
      request.email,
      subject,
      html,
    );

    return ok({
      request,
      reservationId: reservation?.id,
      manageLink,
      emailSent,
    });
  } catch (error) {
    return fail(error, 409);
  }
}