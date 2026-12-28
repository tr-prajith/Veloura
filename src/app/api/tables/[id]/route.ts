import { updateDatabase } from "@/server/repositories/jsonRepository";
import {
  clampTablePosition,
  tablesOverlap,
} from "@/lib/floorGeometry";
import { requireAdminApi } from "@/server/auth";
import { fail, ok } from "@/server/http";
import type { TableRecord } from "@/types/domain";

function numeric(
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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const unauthorized = await requireAdminApi(req);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await params;
    const input =
      (await req.json()) as Partial<TableRecord>;

    const result = await updateDatabase((db) => {
      const table = db.tables.find(
        (item) => item.id === id,
      );

      if (!table) throw new Error("Table not found.");

      const spaceId =
        input.spaceId ?? table.spaceId;

      const space = db.spaces.find(
        (item) => item.id === spaceId,
      );

      if (!space) {
        throw new Error("Choose a valid space.");
      }

      const name = String(
        input.name ?? table.name,
      ).trim();

      if (!name || name.length > 100) {
        throw new Error("Invalid table name.");
      }

      if (
        db.tables.some(
          (item) =>
            item.id !== id &&
            item.spaceId === spaceId &&
            item.name.toLowerCase() ===
              name.toLowerCase(),
        )
      ) {
        throw new Error(
          "Another table has that name in this space.",
        );
      }

      const capacity = numeric(
        input.capacity ?? table.capacity,
        "Capacity",
        1,
        30,
      );

      if (!Number.isInteger(capacity)) {
        throw new Error(
          "Capacity must be a whole number.",
        );
      }

      const shape =
        input.shape ?? table.shape;

      if (
        !["round", "square", "long"].includes(
          shape,
        )
      ) {
        throw new Error("Invalid table shape.");
      }

      const active =
        input.active ?? table.active;

      if (typeof active !== "boolean") {
        throw new Error("Invalid active status.");
      }

      let x =
        input.x === undefined
          ? table.x
          : input.x;

      let y =
        input.y === undefined
          ? table.y
          : input.y;

      if ((x == null) !== (y == null)) {
        throw new Error(
          "Both table coordinates must be provided.",
        );
      }

      if (x != null && y != null) {
        x = numeric(x, "X position", 0, 100);
        y = numeric(y, "Y position", 0, 100);

        const position = clampTablePosition(
          { capacity, shape },
          space,
          x,
          y,
        );

        x = position.x;
        y = position.y;
      }

      const dateParts = Object.fromEntries(
        new Intl.DateTimeFormat("en-GB", {
          timeZone:
            db.settings.timezone || "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
          .formatToParts(new Date())
          .map((part) => [
            part.type,
            part.value,
          ]),
      );

      const today =
        `${dateParts.year}-${dateParts.month}-${dateParts.day}`;

      const protectedBooking =
        db.reservations.some((reservation) => {
          if (
            reservation.date < today ||
            ["Cancelled", "Completed"].includes(
              reservation.status,
            ) ||
            ["Expired", "Failed"].includes(
              reservation.paymentStatus ?? "",
            )
          ) {
            return false;
          }

          if (
            reservation.bookingType === "floor"
          ) {
            return (
              reservation.spaceId ===
              table.spaceId
            );
          }

          return (
            reservation.tableId === table.id ||
            reservation.tableIds?.includes(
              table.id,
            )
          );
        });

      if (
        protectedBooking &&
        (spaceId !== table.spaceId ||
          !active ||
          x == null ||
          y == null ||
          capacity < table.capacity ||
          shape !== table.shape)
      ) {
        throw new Error(
          "Upcoming reservations prevent moving, disabling, unplacing, or reducing this table.",
        );
      }

      const candidate: TableRecord = {
        ...table,
        name,
        spaceId,
        capacity,
        shape,
        active,
        x,
        y,
        area:
          String(
            input.area ?? table.area,
          ).trim() || "Main Dining",
        deposit: numeric(
          input.deposit ?? table.deposit,
          "Reservation fee",
          0,
          1000000,
        ),
        rotation: numeric(
          input.rotation ?? table.rotation,
          "Rotation",
          0,
          359,
        ),
      };

      if (
        db.tables.some(
          (other) =>
            other.id !== id &&
            other.spaceId === spaceId &&
            tablesOverlap(
              candidate,
              other,
              space,
            ),
        )
      ) {
        throw new Error(
          "This table overlaps another table.",
        );
      }

      Object.assign(table, candidate);
      return table;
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
      const table = db.tables.find(
        (item) => item.id === id,
      );

      if (!table) {
        throw new Error("Table not found.");
      }

      const blocked = db.reservations.some(
        (reservation) =>
          !["Cancelled", "Completed"].includes(
            reservation.status,
          ) &&
          (reservation.tableId === id ||
            reservation.tableIds?.includes(id) ||
            (reservation.bookingType === "floor" &&
              reservation.spaceId ===
                table.spaceId)),
      );

      if (blocked) {
        throw new Error(
          "This table is needed by an active reservation.",
        );
      }

      db.tables = db.tables.filter(
        (item) => item.id !== id,
      );

      return true;
    });

    return ok(result);
  } catch (error) {
    return fail(error, 409);
  }
}