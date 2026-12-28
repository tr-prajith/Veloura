import { randomUUID } from "crypto";
import { restaurantService } from "@/server/services/restaurantService";
import { updateDatabase } from "@/server/repositories/jsonRepository";
import { fail, ok } from "@/server/http";
import { requireAdminApi } from "@/server/auth";
import type { SpaceRecord } from "@/types/domain";

function number(
  value: unknown,
  name: string,
  min: number,
  max: number,
) {
  const result = Number(value);

  if (
    !Number.isFinite(result) ||
    result < min ||
    result > max
  ) {
    throw new Error(`${name} is invalid.`);
  }

  return result;
}

export async function GET(req: Request) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    return ok(
      (await restaurantService.snapshot()).spaces ?? [],
    );
  } catch (error) {
    return fail(error, 500);
  }
}

export async function POST(req: Request) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    const input = await req.json();

    const result = await updateDatabase((db) => {
      const name = String(input.name ?? "").trim();

      if (!name || name.length > 100) {
        throw new Error("Enter a valid space name.");
      }

      if (
        db.spaces.some(
          (space) =>
            space.name.trim().toLowerCase() ===
            name.toLowerCase(),
        )
      ) {
        throw new Error("Space name already exists.");
      }

      const length = number(
        input.length ?? 12,
        "Length",
        1,
        1000,
      );

      const width = number(
        input.width ?? 8,
        "Width",
        1,
        1000,
      );

      const unit = input.unit ?? "m";

      if (unit !== "m" && unit !== "ft") {
        throw new Error("Invalid measurement unit.");
      }

      const included = number(
        input.floorBookingIncludedMinutes ?? 120,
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

      const count = number(
        input.initialTableCount ?? 0,
        "Initial table count",
        0,
        200,
      );

      if (!Number.isInteger(count)) {
        throw new Error(
          "Initial table count must be a whole number.",
        );
      }

      const space: SpaceRecord = {
        id: `space-${randomUUID()}`,
        name,
        description: "",
        active: input.active !== false,
        order: db.spaces.length,
        length,
        width,
        unit,
        floorBookingEnabled:
          input.floorBookingEnabled === true,
        floorBookingBaseFee: number(
          input.floorBookingBaseFee ?? 0,
          "Floor base fee",
          0,
          10000000,
        ),
        floorBookingIncludedMinutes: included,
        floorBookingExtraHourFee: number(
          input.floorBookingExtraHourFee ?? 0,
          "Extra hour fee",
          0,
          1000000,
        ),
      };

      db.spaces.push(space);

      for (let index = 1; index <= count; index++) {
        db.tables.push({
          id: `t-${randomUUID()}`,
          name: `T${String(index).padStart(2, "0")}`,
          spaceId: space.id,
          area: "Main Dining",
          capacity: 4,
          deposit: 0,
          shape: "square",
          x: null,
          y: null,
          rotation: 0,
          active: true,
        });
      }

      return space;
    });

    return ok(result, 201);
  } catch (error) {
    return fail(error, 409);
  }
}