import { floorEventService } from "@/server/services/floorEventService";
import { fail, ok } from "@/server/http";
import { clientKey, rateLimitDistributed } from "@/server/rateLimit";

export async function GET(req: Request) {
  try {
    const limited = await rateLimitDistributed(
      clientKey(req, "floor-event-availability"),
      100,
      10 * 60_000,
    );

    if (!limited.allowed) {
      return Response.json(
        {
          ok: false,
          error: "Please try again shortly.",
        },
        { status: 429 },
      );
    }

    const params = new URL(req.url).searchParams;

    return ok(
      await floorEventService.availability({
        spaceId: params.get("spaceId") ?? "",
        date: params.get("date") ?? "",
        time: params.get("time") ?? "",
        durationMinutes: Number(
          params.get("durationMinutes"),
        ),
        guests: Number(params.get("guests")),
      }),
    );
  } catch (error) {
    return fail(error, 409);
  }
}