import { floorEventService } from "@/server/services/floorEventService";
import { requireAdminApi } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";
import { sendEmail } from "@/server/email";

export async function GET(req: Request) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    return ok(await floorEventService.list());
  } catch (error) {
    return fail(error, 500);
  }
}

export async function POST(req: Request) {
  try {
    const limited = await rateLimitDistributed(
      clientKey(req, "floor-event-create"),
      10,
      10 * 60_000,
    );

    if (!limited.allowed) {
      return Response.json(
        {
          ok: false,
          error: "Too many requests. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limited.retryAfterSeconds),
          },
        },
      );
    }

    const input = await req.json();
    const result = await floorEventService.request(input);

    if (typeof input.email === "string") {
      await sendEmail(
        input.email,
        `Private event request received · ${result.id}`,
        `<p>Your private-event request <strong>${result.id}</strong> is awaiting restaurant review.</p>
         <p>No payment has been collected.</p>`,
      );
    }

    return ok(result, 201);
  } catch (error) {
    return fail(error, 409);
  }
}