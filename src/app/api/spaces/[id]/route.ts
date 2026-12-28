import { updateDatabase } from "@/server/repositories/jsonRepository";
import { requireAdminApi } from "@/server/auth";
import { fail, ok } from "@/server/http";
import type { Database, SpaceRecord } from "@/types/domain";

function number(
  value: unknown,
  label: string,
  min: number,
  max: number,
) {
  const result = Number(value);

  if (
    !Number.isFinite(result) ||
    result < min ||
    result > max
  ) {
    throw new Error(`${label} is invalid.`);
  }

  return result;
}

function hasUpcomingReservation(
  db: Database,
  spaceId: string,
) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: db.settings.timezone || "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  );

  const today =
    `${parts.year}-${parts.month}-${parts.day}`;

  return db.reservations.some(
    (reservation) =>
      reservation.spaceId === spaceId &&
      reservation.date >= today &&
      !["Cancelled", "Completed"].includes(
        reservation.status,
      ) &&
      !["Expired", "Failed"].includes(
        reservation.paymentStatus ?? "",
      ),
  );
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    const input =
      (await req.json()) as Partial<SpaceRecord>;

    const result = await updateDatabase((db) => {
      const space = db.spaces.find(
        (item) => item.id === id,
      );

      if (!space) throw new Error("Space not found.");

      const name = String(
        input.name ?? space.name,
      ).trim();

      if (!name || name.length > 100) {
        throw new Error("Invalid space name.");
      }

      if (
        db.spaces.some(
          (item) =>
            item.id !== id &&
            item.name.toLowerCase() ===
              name.toLowerCase(),
        )
      ) {
        throw new Error(
          "Another space already uses that name.",
        );
      }

      const length = number(
        input.length ?? space.length,
        "Length",
        1,
        1000,
      );

      const width = number(
        input.width ?? space.width,
        "Width",
        1,
        1000,
      );

      const unit = input.unit ?? space.unit;
      const active = input.active ?? space.active;

      if (unit !== "m" && unit !== "ft") {
        throw new Error("Invalid unit.");
      }

      if (typeof active !== "boolean") {
        throw new Error("Invalid active status.");
      }

      if (
        hasUpcomingReservation(db, id) &&
        (!active ||
          length !== space.length ||
          width !== space.width ||
          unit !== space.unit)
      ) {
        throw new Error(
          "Upcoming reservations prevent changing this space's dimensions or availability.",
        );
      }

      const included = number(
        input.floorBookingIncludedMinutes ??
          space.floorBookingIncludedMinutes ??
          120,
        "Included duration",
        60,
        720,
      );

      if (
        !Number.isInteger(included) ||
        included % 30 !== 0
      ) {
        throw new Error(
          "Included duration must use 30-minute increments.",
        );
      }

      const enabled =
        input.floorBookingEnabled ??
        space.floorBookingEnabled ??
        false;

      if (typeof enabled !== "boolean") {
        throw new Error("Invalid booking setting.");
      }

      Object.assign(space, {
        name,
        length,
        width,
        unit,
        active,
        floorBookingEnabled: enabled,
        floorBookingBaseFee: number(
          input.floorBookingBaseFee ??
            space.floorBookingBaseFee ??
            0,
          "Floor fee",
          0,
          10000000,
        ),
        floorBookingIncludedMinutes: included,
        floorBookingExtraHourFee: number(
          input.floorBookingExtraHourFee ??
            space.floorBookingExtraHourFee ??
            0,
          "Extra hour fee",
          0,
          1000000,
        ),
      });

      return space;
    });

    return ok(result);
  } catch (error) {
    return fail(error, 409);
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;

    const result = await updateDatabase((db) => {
      const space = db.spaces.find(
        (item) => item.id === id,
      );

      if (!space) throw new Error("Space not found.");

      if (
        db.tables.some(
          (table) => table.spaceId === id,
        )
      ) {
        throw new Error(
          "Delete or move the tables before deleting this space.",
        );
      }

      if (
        db.reservations.some(
          (reservation) =>
            reservation.spaceId === id,
        ) ||
        db.floorRequests?.some(
          (request) => request.spaceId === id,
        )
      ) {
        throw new Error(
          "This space has booking history. Disable it instead.",
        );
      }

      db.spaces = db.spaces.filter(
        (item) => item.id !== id,
      );

      return { id, name: space.name };
    });

    return ok(result);
  } catch (error) {
    return fail(error, 409);
  }
}