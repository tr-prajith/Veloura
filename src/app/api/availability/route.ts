
import { NextResponse } from "next/server";
import { restaurantService } from "@/server/services/restaurantService";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const date = url.searchParams.get("date") || "";
    const time = url.searchParams.get("time") || "";
    const durationParam = url.searchParams.get("durationMinutes");

    const durationMinutes =
      durationParam === null
        ? undefined
        : Number(durationParam);

    if (
      durationMinutes !== undefined &&
      (!Number.isInteger(durationMinutes) || durationMinutes <= 0)
    ) {
      throw new Error("Invalid reservation duration.");
    }

    const reservedTableIds =
      await restaurantService.reservedTableIds(
        date,
        time,
        durationMinutes
      );

    return NextResponse.json({
      ok: true,
      data: {
        reservedTableIds,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Availability unavailable",
      },
      { status: 400 }
    );
  }
}
