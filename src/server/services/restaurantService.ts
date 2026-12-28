
import { createHash, randomBytes, randomUUID } from "crypto";
import {
  readDatabase,
  updateDatabase,
} from "@/server/repositories/jsonRepository";
import type {
  MenuRecord,
  ReservationRecord,
  ReservationStatus,
  RestaurantSettings,
  SpaceRecord,
  TableRecord,
} from "@/types/domain";
import { clampTablePosition, tablesOverlap } from "@/lib/floorGeometry";

const statuses: ReservationStatus[] = [
  "Pending",
  "Confirmed",
  "Seated",
  "Completed",
  "Cancelled",
];

const hhmm = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const ymd = /^\d{4}-\d{2}-\d{2}$/;

function minutes(value: string) {
  if (!hhmm.test(value)) {
    throw new Error("Invalid time format.");
  }

  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function reservationStart(
  date: string,
  time: string,
  timezone = "Asia/Kolkata"
) {
  if (!ymd.test(date) || !hhmm.test(time)) {
    throw new Error("Invalid reservation date/time.");
  }

  const base = Date.parse(`${date}T${time}:00Z`);

  if (!Number.isFinite(base)) {
    throw new Error("Invalid reservation date/time.");
  }

  let guess = base;

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  for (let i = 0; i < 3; i++) {
    const fields = Object.fromEntries(
      formatter
        .formatToParts(new Date(guess))
        .map((part) => [part.type, part.value])
    );

    const local = Date.UTC(
      +fields.year,
      +fields.month - 1,
      +fields.day,
      +fields.hour,
      +fields.minute
    );

    if (local === base) break;

    guess += base - local;
  }

  const check = Object.fromEntries(
    formatter
      .formatToParts(new Date(guess))
      .map((part) => [part.type, part.value])
  );

  if (
    `${check.year}-${check.month}-${check.day}T${check.hour}:${check.minute}` !==
    `${date}T${time}`
  ) {
    throw new Error(
      "This local time does not exist in the restaurant timezone."
    );
  }

  return guess;
}

function finite(
  value: unknown,
  name: string,
  min = 0,
  max = Number.MAX_SAFE_INTEGER
) {
  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number < min ||
    number > max
  ) {
    throw new Error(`${name} is invalid.`);
  }

  return number;
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function bookingTimesOverlap(
  firstStart: number,
  firstDuration: number,
  secondStart: number,
  secondDuration: number
) {
  return (
    firstStart < secondStart + secondDuration * 60000 &&
    secondStart < firstStart + firstDuration * 60000
  );
}

function getReservationDuration(
  reservation: ReservationRecord,
  settings: RestaurantSettings
) {
  return reservation.durationMinutes &&
    Number.isFinite(reservation.durationMinutes) &&
    reservation.durationMinutes > 0
    ? reservation.durationMinutes
    : settings.reservationDurationMinutes;
}

function getReservationTableIds(
  reservation: ReservationRecord,
  tables: TableRecord[]
) {
  if (reservation.bookingType === "floor") {
    return tables
      .filter((table) => table.spaceId === reservation.spaceId)
      .map((table) => table.id);
  }

  return reservation.tableIds?.length
    ? reservation.tableIds
    : reservation.tableId
      ? [reservation.tableId]
      : [];
}

function activeReservation(reservation: ReservationRecord) {
  return (
    !["Cancelled", "Completed"].includes(reservation.status) &&
    !(
      reservation.paymentStatus === "Pending" &&
      new Date(reservation.paymentExpiresAt || 0).getTime() <
        Date.now()
    ) &&
    reservation.paymentStatus !== "Failed"
  );
}

function blocksTables(reservation: ReservationRecord) {
  return (
    activeReservation(reservation) &&
    !(
      reservation.bookingType === "floor" &&
      reservation.status === "Pending"
    )
  );
}

function hasTableClash(
  reservations: ReservationRecord[],
  tables: TableRecord[],
  settings: RestaurantSettings,
  tableIds: string[],
  start: number,
  duration: number,
  excludeId?: string
) {
  const selected = new Set(tableIds);

  return reservations.some((reservation) => {
    if (
      reservation.id === excludeId ||
      !blocksTables(reservation)
    ) {
      return false;
    }

    const existingStart = reservationStart(
      reservation.date,
      reservation.time,
      settings.timezone
    );

    if (
      !bookingTimesOverlap(
        start,
        duration,
        existingStart,
        getReservationDuration(reservation, settings)
      )
    ) {
      return false;
    }

    return getReservationTableIds(reservation, tables).some(
      (id) => selected.has(id)
    );
  });
}

const tokenHash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const normalizedSpace = (space: any): SpaceRecord => ({
  ...space,
  length: Number(space.length) || 12,
  width: Number(space.width) || 8,
  unit: space.unit === "ft" ? "ft" : "m",
});

const normalizedTable = (table: any): TableRecord => ({
  ...table,
  rotation: Number(table.rotation) || 0,
});

function defaultDurations(base: number) {
  return [
    base,
    base + 30,
    base + 60,
    base + 90,
  ].filter((value) => value <= 1440);
}

const normalizeSettings = (settings: any): RestaurantSettings => {
  const base = Number(
    settings?.reservationDurationMinutes ?? 90
  );

  return {
    ...settings,
    restaurantName: String(
      settings?.restaurantName || "Veloura"
    ),
    restaurantAddress: String(
      settings?.restaurantAddress || ""
    ),
    contactEmail: String(
      settings?.contactEmail || "reservations@example.com"
    ),
    contactPhone: String(
      settings?.contactPhone || "+91 00000 00000"
    ),
    currency: String(settings?.currency || "INR"),
    timezone: String(
      settings?.timezone || "Asia/Kolkata"
    ),
    customerCancellationEnabled:
      settings?.customerCancellationEnabled !== false,
    customerCancellationMinutes: Number.isFinite(
      Number(settings?.customerCancellationMinutes)
    )
      ? Number(settings.customerCancellationMinutes)
      : 120,
    preorderEnabled: Boolean(settings?.preorderEnabled),
    preorderPayment:
      settings?.preorderPayment === "online"
        ? "online"
        : "restaurant",
    paymentRequired: Boolean(settings?.paymentRequired),
    specialDates: Array.isArray(settings?.specialDates)
      ? settings.specialDates
      : [],
    durationOptionsMinutes:
      settings?.durationOptionsMinutes ??
      defaultDurations(base),
    extraTimePercentPer30Minutes:
      settings?.extraTimePercentPer30Minutes ?? 0,
    maxTablesPerReservation:
      settings?.maxTablesPerReservation ?? 6,
  };
};

function validateSettings(settings: RestaurantSettings) {
  finite(settings.bookingInterval, "Booking interval", 1, 720);

  finite(
    settings.reservationDurationMinutes,
    "Reservation duration",
    1,
    1440
  );

  finite(
    settings.minimumNoticeMinutes,
    "Minimum notice",
    0,
    525600
  );

  finite(
    settings.advanceBookingDays,
    "Advance booking days",
    0,
    730
  );

  finite(
    settings.customerCancellationMinutes,
    "Cancellation cutoff",
    0,
    525600
  );

  if (
    !Number.isInteger(settings.bookingInterval) ||
    !Number.isInteger(settings.reservationDurationMinutes)
  ) {
    throw new Error(
      "Booking interval and reservation duration must be whole minutes."
    );
  }

  if (
    typeof settings.is24Hours !== "boolean" ||
    typeof settings.preorderEnabled !== "boolean" ||
    typeof settings.paymentRequired !== "boolean" ||
    typeof settings.customerCancellationEnabled !== "boolean"
  ) {
    throw new Error("Invalid settings values.");
  }

  if (
    !["restaurant", "online"].includes(
      settings.preorderPayment
    )
  ) {
    throw new Error("Invalid preorder payment policy.");
  }

  if (!settings.restaurantName?.trim()) {
    throw new Error("Restaurant name is required.");
  }

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: settings.timezone,
    }).format(new Date());
  } catch {
    throw new Error("Invalid restaurant timezone.");
  }

  if (
    !settings.openingHours ||
    typeof settings.openingHours !== "object"
  ) {
    throw new Error("Opening hours are required.");
  }

  for (const [day, hours] of Object.entries(
    settings.openingHours
  )) {
    if (
      !hours ||
      typeof hours.closed !== "boolean" ||
      !hhmm.test(hours.open) ||
      !hhmm.test(hours.close)
    ) {
      throw new Error(`Invalid opening hours for ${day}.`);
    }
  }

  if (!Array.isArray(settings.specialDates)) {
    throw new Error("Special dates are invalid.");
  }

  const seen = new Set<string>();

  for (const date of settings.specialDates) {
    if (!ymd.test(date.date) || seen.has(date.date)) {
      throw new Error(
        "Special dates must be valid and unique."
      );
    }

    seen.add(date.date);

    if (
      !date.closed &&
      ((date.open && !hhmm.test(date.open)) ||
        (date.close && !hhmm.test(date.close)))
    ) {
      throw new Error("Special opening hours are invalid.");
    }
  }

  const options = settings.durationOptionsMinutes;

  if (
    !Array.isArray(options) ||
    options.length < 1 ||
    options.length > 20 ||
    !options.includes(settings.reservationDurationMinutes) ||
    new Set(options).size !== options.length ||
    options.some(
      (value) =>
        !Number.isInteger(value) ||
        value < settings.reservationDurationMinutes ||
        value > 1440 ||
        (value - settings.reservationDurationMinutes) % 30 !== 0
    )
  ) {
    throw new Error(
      "Duration options must start at the default duration and increase in 30-minute steps."
    );
  }

  finite(
    settings.extraTimePercentPer30Minutes,
    "Extra-time percentage",
    0,
    1000
  );

  if (
    !Number.isInteger(settings.maxTablesPerReservation) ||
    settings.maxTablesPerReservation! < 1 ||
    settings.maxTablesPerReservation! > 20
  ) {
    throw new Error(
      "Maximum tables per reservation must be between 1 and 20."
    );
  }
}

async function snapshot() {
  let db = await readDatabase();

  if (
    db.reservations?.some(
      (reservation) =>
        reservation.paymentStatus === "Pending" &&
        new Date(
          reservation.paymentExpiresAt || 0
        ).getTime() < Date.now()
    )
  ) {
    await updateDatabase((data) => {
      for (const reservation of data.reservations) {
        if (
          reservation.paymentStatus === "Pending" &&
          new Date(
            reservation.paymentExpiresAt || 0
          ).getTime() < Date.now()
        ) {
          reservation.paymentStatus = "Expired";
          reservation.status = "Cancelled";
          reservation.updatedAt = new Date().toISOString();

          reservation.history.push({
            status: "Cancelled",
            at: reservation.updatedAt,
            note:
              "Payment hold expired; payment reconciliation may still be required",
          });
        }
      }
    });

    db = await readDatabase();
  }

  db.spaces = (db.spaces || []).map(normalizedSpace);
  db.tables = (db.tables || []).map(normalizedTable);

  db.reservations = Array.isArray(db.reservations)
    ? db.reservations
    : [];

  db.settings = normalizeSettings(db.settings || {});

  return db;
}

function safeReservation(
  reservation: ReservationRecord,
  settings: RestaurantSettings,
  verified = false
) {
  const start = reservationStart(
    reservation.date,
    reservation.time,
    settings.timezone
  );

  const canCancel =
    settings.customerCancellationEnabled &&
    ["Pending", "Confirmed"].includes(reservation.status) &&
    start - Date.now() >=
      settings.customerCancellationMinutes * 60000;

  return {
    id: reservation.id,
    status: reservation.status,
    date: reservation.date,
    time: reservation.time,
    guests: reservation.guests,
    tableName: reservation.tableName,
    tableNames:
      reservation.tableNames ?? [reservation.tableName],
    tableIds:
      reservation.tableIds ??
      (reservation.tableId ? [reservation.tableId] : []),
    bookingType: reservation.bookingType ?? "tables",
    durationMinutes: getReservationDuration(
      reservation,
      settings
    ),
    baseReservationFee:
      reservation.baseReservationFee ?? reservation.deposit,
    extraTimeFee: reservation.extraTimeFee ?? 0,
    area: reservation.area,
    deposit: reservation.deposit,

    canCancel:
      canCancel &&
      reservation.paymentStatus !== "Pending" &&
      !["Preparing", "Ready", "Served"].includes(
        reservation.preorder?.status || ""
      ),

    paymentStatus:
      reservation.paymentStatus || "NotRequired",
    preorder: reservation.preorder,
    foodTotal: reservation.preorder?.total || 0,
    cancellationCutoffMinutes:
      settings.customerCancellationMinutes,
    verified,
  };
}

function validateBookingWindow(
  date: string,
  time: string,
  duration: number,
  settings: RestaurantSettings
) {
  const start = reservationStart(
    date,
    time,
    settings.timezone
  );

  if (
    start <
    Date.now() + settings.minimumNoticeMinutes * 60000
  ) {
    throw new Error(
      `Reservations require at least ${settings.minimumNoticeMinutes} minutes notice.`
    );
  }

  const localParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: settings.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const fields = Object.fromEntries(
    localParts.map((part) => [part.type, part.value])
  );

  const today = Date.UTC(
    +fields.year,
    +fields.month - 1,
    +fields.day
  );

  const maxDate = new Date(
    today + settings.advanceBookingDays * 86400000
  )
    .toISOString()
    .slice(0, 10);

  if (date > maxDate) {
    throw new Error(
      `Reservations are available up to ${settings.advanceBookingDays} days ahead.`
    );
  }

  if (minutes(time) % settings.bookingInterval !== 0) {
    throw new Error("Choose a valid booking interval.");
  }

  const day = new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("en-US", {
      timeZone: "UTC",
      weekday: "long",
    })
    .toLowerCase();

  const special = settings.specialDates.find(
    (item) => item.date === date
  );

  if (special?.closed) {
    throw new Error(
      "The restaurant is closed on this date."
    );
  }

  const hours =
    special?.open && special.close
      ? {
          closed: false,
          open: special.open,
          close: special.close,
        }
      : settings.openingHours[day];

  if (!settings.is24Hours) {
    const at = minutes(time);

    const todayAllowed = Boolean(
      hours &&
        !hours.closed &&
        at >= minutes(hours.open) &&
        at + duration <=
          (minutes(hours.close) <= minutes(hours.open)
            ? minutes(hours.close) + 1440
            : minutes(hours.close))
    );

    const previousDate = new Date(
      Date.parse(`${date}T12:00:00Z`) - 86400000
    )
      .toISOString()
      .slice(0, 10);

    const previousDay = new Date(
      `${previousDate}T12:00:00Z`
    )
      .toLocaleDateString("en-US", {
        timeZone: "UTC",
        weekday: "long",
      })
      .toLowerCase();

    const previousSpecial = settings.specialDates.find(
      (item) => item.date === previousDate
    );

    const previousHours = previousSpecial?.closed
      ? null
      : previousSpecial?.open && previousSpecial.close
        ? {
            closed: false,
            open: previousSpecial.open,
            close: previousSpecial.close,
          }
        : settings.openingHours[previousDay];

    const previousAllowed = Boolean(
      previousHours &&
        !previousHours.closed &&
        minutes(previousHours.close) <=
          minutes(previousHours.open) &&
        at < minutes(previousHours.close) &&
        at + duration <= minutes(previousHours.close)
    );

    if (!todayAllowed && !previousAllowed) {
      throw new Error(
        "This reservation falls outside opening hours."
      );
    }
  }

  return start;
}

export const restaurantService = {
  snapshot,

  async saveMenu(
    item: Partial<MenuRecord> & { name: string }
  ) {
    return updateDatabase((db) => {
      const name = String(item.name || "").trim();

      if (!name) {
        throw new Error("Menu item name is required.");
      }

      const price = finite(
        item.price,
        "Price",
        0,
        1000000
      );

      const id =
        item.id ??
        Math.max(0, ...db.menu.map((menu) => menu.id)) + 1;

      const existing = db.menu.find(
        (menu) => menu.id === id
      );

      const next: MenuRecord = {
        id,
        name,
        description: String(
          item.description ?? existing?.description ?? ""
        ),
        price,
        category: String(
          item.category ?? existing?.category ?? "Mains"
        ),
        foodType: String(
          item.foodType ?? existing?.foodType ?? "Veg"
        ),
        image: String(
          item.image ?? existing?.image ?? ""
        ),
        available:
          item.available ?? existing?.available ?? true,
      };

      if (existing) {
        Object.assign(existing, next);
      } else {
        db.menu.push(next);
      }

      return next;
    });
  },

  async deleteMenu(id: number) {
    return updateDatabase((db) => {
      if (!db.menu.some((menu) => menu.id === id)) {
        throw new Error("Menu item not found.");
      }

      db.menu = db.menu.filter(
        (menu) => menu.id !== id
      );

      return true;
    });
  },

  async saveSpace(
    item: Partial<SpaceRecord> & {
      name: string;
      initialTableCount?: number;
    }
  ) {
    return updateDatabase((db) => {
      db.spaces ??= [];
      db.tables ??= [];

      const name = String(item.name || "").trim();

      if (!name) {
        throw new Error("Space name is required.");
      }

      if (
        db.spaces.some(
          (space) =>
            space.id !== item.id &&
            space.name.trim().toLowerCase() ===
              name.toLowerCase()
        )
      ) {
        throw new Error(
          "A space with this name already exists."
        );
      }

      const existing = db.spaces.find(
        (space) => space.id === item.id
      );

      if (item.id && !existing) {
        throw new Error("Space not found.");
      }

      const next: SpaceRecord = {
        id: item.id ?? `space-${randomUUID()}`,
        name,
        description: String(
          item.description ?? existing?.description ?? ""
        ),
        active: item.active ?? existing?.active ?? true,
        order: Number(
          item.order ?? existing?.order ?? db.spaces.length
        ),
        length: finite(
          item.length ?? existing?.length ?? 12,
          "Space length",
          1,
          1000
        ),
        width: finite(
          item.width ?? existing?.width ?? 8,
          "Space width",
          1,
          1000
        ),
        unit:
          (item.unit ?? existing?.unit) === "ft"
            ? "ft"
            : "m",
        floorBookingEnabled:
          item.floorBookingEnabled ??
          existing?.floorBookingEnabled ??
          false,
        floorBookingBaseFee: finite(
          item.floorBookingBaseFee ??
            existing?.floorBookingBaseFee ??
            0,
          "Floor fee",
          0,
          10000000
        ),
        floorBookingIncludedMinutes: finite(
          item.floorBookingIncludedMinutes ??
            existing?.floorBookingIncludedMinutes ??
            120,
          "Floor included duration",
          30,
          1440
        ),
        floorBookingExtraHourFee: finite(
          item.floorBookingExtraHourFee ??
            existing?.floorBookingExtraHourFee ??
            0,
          "Floor extra-hour fee",
          0,
          10000000
        ),
      };

      if (existing) {
        const placed = db.tables.filter(
          (table) =>
            table.spaceId === existing.id &&
            table.x != null &&
            table.y != null
        );

        for (const table of placed) {
          const clamped = clampTablePosition(
            table,
            next,
            table.x!,
            table.y!
          );

          if (
            Math.abs(clamped.x - table.x!) > 0.001 ||
            Math.abs(clamped.y - table.y!) > 0.001
          ) {
            throw new Error(
              `The new dimensions leave ${table.name} too close to the edge. Reposition tables before reducing this space.`
            );
          }
        }

        for (let i = 0; i < placed.length; i++) {
          for (let j = i + 1; j < placed.length; j++) {
            if (
              tablesOverlap(placed[i], placed[j], next)
            ) {
              throw new Error(
                `The new dimensions would make ${placed[i].name} and ${placed[j].name} overlap. Reposition tables before reducing this space.`
              );
            }
          }
        }
      }

      if (existing) {
        Object.assign(existing, next);
      } else {
        db.spaces.push(next);
      }

      if (!existing) {
        const count = Math.floor(
          finite(
            item.initialTableCount ?? 0,
            "Initial table count",
            0,
            200
          )
        );

        const existingNames = new Set(
          db.tables
            .filter((table) => table.spaceId === next.id)
            .map((table) => table.name)
        );

        for (let i = 0; i < count; i++) {
          let number = i + 1;

          let tableName = `T${String(number).padStart(
            2,
            "0"
          )}`;

          while (existingNames.has(tableName)) {
            number++;

            tableName = `T${String(number).padStart(
              2,
              "0"
            )}`;
          }

          existingNames.add(tableName);

          db.tables.push({
            id: `t-${randomUUID()}`,
            name: tableName,
            spaceId: next.id,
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
      }

      return next;
    });
  },

  async deleteSpace(id: string) {
    return updateDatabase((db) => {
      const space = db.spaces.find(
        (item) => item.id === id
      );

      if (!space) {
        throw new Error("Space not found.");
      }

      const count = db.tables.filter(
        (table) => table.spaceId === id
      ).length;

      if (count) {
        throw new Error(
          `This space contains ${count} ${
            count === 1 ? "table" : "tables"
          }. Move or delete ${
            count === 1 ? "this table" : "these tables"
          } before deleting the space.`
        );
      }

      if (
        db.reservations.some(
          (reservation) =>
            reservation.spaceId === id &&
            activeReservation(reservation)
        )
      ) {
        throw new Error(
          "This space has active reservations and cannot be deleted."
        );
      }

      db.spaces = db.spaces.filter(
        (item) => item.id !== id
      );

      return {
        id,
        name: space.name,
      };
    });
  },

  async saveTable(
    item: Partial<TableRecord> & { name: string }
  ) {
    return updateDatabase((db) => {
      const existing = item.id
        ? db.tables.find(
            (table) => table.id === item.id
          )
        : undefined;

      if (item.id && !existing) {
        throw new Error("Table not found.");
      }

      const merged = {
        ...existing,
        ...item,
      };

      const name = String(merged.name || "").trim();

      if (!name) {
        throw new Error("Table name is required.");
      }

      const space = db.spaces.find(
        (space) => space.id === merged.spaceId
      );

      if (!space) {
        throw new Error("Choose a valid space.");
      }

      if (
        db.tables.some(
          (table) =>
            table.id !== item.id &&
            table.spaceId === merged.spaceId &&
            table.name.trim().toLowerCase() ===
              name.toLowerCase()
        )
      ) {
        throw new Error(
          "A table with this name already exists in this space."
        );
      }

      let x =
        merged.x == null
          ? null
          : finite(merged.x, "X position", 0, 100);

      let y =
        merged.y == null
          ? null
          : finite(merged.y, "Y position", 0, 100);

      if ((x === null) !== (y === null)) {
        throw new Error(
          "Both table coordinates are required."
        );
      }

      const shape = [
        "round",
        "square",
        "long",
      ].includes(String(merged.shape))
        ? (merged.shape as TableRecord["shape"])
        : "round";

      const capacity = Math.floor(
        finite(
          merged.capacity ?? 2,
          "Capacity",
          1,
          30
        )
      );

      if (x != null && y != null) {
        const clamped = clampTablePosition(
          { capacity, shape },
          space,
          x,
          y
        );

        x = clamped.x;
        y = clamped.y;

        const candidate = {
          capacity,
          shape,
          x,
          y,
        };

        if (
          db.tables.some(
            (table) =>
              table.id !== item.id &&
              table.spaceId === merged.spaceId &&
              tablesOverlap(
                candidate,
                table,
                space
              )
          )
        ) {
          throw new Error(
            "This position overlaps another table or its service clearance."
          );
        }
      }

      const next: TableRecord = {
        id: item.id ?? `t-${randomUUID()}`,
        name,
        spaceId: merged.spaceId!,
        area:
          String(merged.area || "Main Dining").trim() ||
          "Main Dining",
        capacity,
        deposit: finite(
          merged.deposit ?? 0,
          "Reservation fee",
          0,
          1000000
        ),
        shape,
        x,
        y,
        rotation: finite(
          merged.rotation ?? 0,
          "Rotation",
          0,
          359
        ),
        active: merged.active ?? true,
      };

      if (existing) {
        Object.assign(existing, next);
      } else {
        db.tables.push(next);
      }

      return next;
    });
  },

  async deleteTable(id: string) {
    return updateDatabase((db) => {
      if (
        !db.tables.some(
          (table) => table.id === id
        )
      ) {
        throw new Error("Table not found.");
      }

      if (
        db.reservations.some(
          (reservation) =>
            activeReservation(reservation) &&
            getReservationTableIds(
              reservation,
              db.tables
            ).includes(id)
        )
      ) {
        throw new Error(
          "This table has active reservations and cannot be deleted."
        );
      }

      db.tables = db.tables.filter(
        (table) => table.id !== id
      );

      return true;
    });
  },

  async reservedTableIds(
    date: string,
    time: string,
    durationMinutes?: number
  ) {
    if (!ymd.test(date) || !hhmm.test(time)) {
      return [];
    }

    const db = await snapshot();

    const duration =
      durationMinutes ??
      db.settings.reservationDurationMinutes;

    if (
      !Number.isInteger(duration) ||
      !db.settings.durationOptionsMinutes?.includes(
        duration
      )
    ) {
      throw new Error("Invalid reservation duration.");
    }

    const start = reservationStart(
      date,
      time,
      db.settings.timezone
    );

    const reserved = new Set<string>();

    for (const reservation of db.reservations) {
      if (!blocksTables(reservation)) {
        continue;
      }

      const existingStart = reservationStart(
        reservation.date,
        reservation.time,
        db.settings.timezone
      );

      if (
        !bookingTimesOverlap(
          start,
          duration,
          existingStart,
          getReservationDuration(
            reservation,
            db.settings
          )
        )
      ) {
        continue;
      }

      for (const id of getReservationTableIds(
        reservation,
        db.tables
      )) {
        reserved.add(id);
      }
    }

    return [...reserved];
  },

  async createReservation(input: {
    guest: string;
    email: string;
    phone: string;
    date: string;
    time: string;
    guests: number;
    tableId?: string;
    tableIds?: string[];
    durationMinutes?: number;
    bookingType?: "tables" | "floor";
    preorderItems?: {
      menuId: number;
      quantity: number;
    }[];
  }) {
    return updateDatabase((db) => {
      db.settings = normalizeSettings(db.settings);
      validateSettings(db.settings);

      const settings = db.settings;

      const guest = String(
        input.guest || ""
      ).trim();

      const email = String(input.email || "")
        .trim()
        .toLowerCase();

      const phone = String(
        input.phone || ""
      ).trim();

      if (
        guest.length < 2 ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        phone.length < 7
      ) {
        throw new Error(
          "Enter valid guest contact details."
        );
      }

      if (
        !ymd.test(input.date) ||
        !hhmm.test(input.time)
      ) {
        throw new Error(
          "Choose a valid date and time."
        );
      }

      const guests = finite(
        input.guests,
        "Guest count",
        1,
        100
      );

      if (!Number.isInteger(guests)) {
        throw new Error(
          "Guest count must be a whole number."
        );
      }

      // Entire-floor requests need a separate
      // approval and payment workflow.
      if (
        input.bookingType &&
        input.bookingType !== "tables"
      ) {
        throw new Error(
          "Entire-floor booking is not available yet."
        );
      }

      const ids =
        input.tableIds !== undefined
          ? input.tableIds
          : [input.tableId];

      if (
        !Array.isArray(ids) ||
        ids.length < 1 ||
        ids.length >
          settings.maxTablesPerReservation! ||
        ids.some(
          (id) =>
            typeof id !== "string" ||
            !id.trim()
        ) ||
        new Set(ids).size !== ids.length
      ) {
        throw new Error(
          "Choose valid, unique tables within the restaurant's booking limit."
        );
      }

      const tables = ids.map((id) =>
        db.tables.find(
          (table) =>
            table.id === id &&
            table.active &&
            table.x != null &&
            table.y != null
        )
      );

      if (tables.some((table) => !table)) {
        throw new Error(
          "One or more selected tables are unavailable."
        );
      }

      const selectedTables = tables as TableRecord[];

      if (
        selectedTables.some(
          (table) =>
            !db.spaces.some(
              (space) =>
                space.id === table.spaceId &&
                space.active
            )
        )
      ) {
        throw new Error(
          "One or more dining spaces are unavailable."
        );
      }

      const totalCapacity = selectedTables.reduce(
        (sum, table) => sum + table.capacity,
        0
      );

      if (totalCapacity < guests) {
        throw new Error(
          "The selected tables do not have enough seats for your party."
        );
      }

      const duration =
        input.durationMinutes ??
        settings.reservationDurationMinutes;

      if (
        !Number.isInteger(duration) ||
        !settings.durationOptionsMinutes?.includes(
          duration
        )
      ) {
        throw new Error(
          "Choose an available reservation duration."
        );
      }

      const requestStart = validateBookingWindow(
        input.date,
        input.time,
        duration,
        settings
      );

      const duplicate = db.reservations.find(
        (reservation) =>
          reservation.date === input.date &&
          reservation.time === input.time &&
          reservation.email.toLowerCase() === email &&
          reservation.phone === phone &&
          activeReservation(reservation) &&
          Date.now() -
            new Date(
              reservation.createdAt
            ).getTime() <
            2 * 60 * 1000 &&
          getReservationTableIds(
            reservation,
            db.tables
          ).some((id) => ids.includes(id))
      );

      if (duplicate) {
        throw new Error(
          "A matching reservation already exists. Check your email or use Manage Booking."
        );
      }

      if (
        hasTableClash(
          db.reservations,
          db.tables,
          settings,
          ids as string[],
          requestStart,
          duration
        )
      ) {
        throw new Error(
          "One or more selected tables are already reserved during this time window."
        );
      }

      const incoming = Array.isArray(
        input.preorderItems
      )
        ? input.preorderItems
        : [];

      if (incoming.length > 50) {
        throw new Error(
          "Too many preorder items."
        );
      }

      if (
        incoming.length &&
        !settings.preorderEnabled
      ) {
        throw new Error(
          "Preorders are disabled."
        );
      }

      const items = incoming.map((item) => {
        const dish = db.menu.find(
          (menu) =>
            menu.id === Number(item.menuId) &&
            menu.available
        );

        const quantity = Number(item.quantity);

        if (
          !dish ||
          !Number.isInteger(quantity) ||
          quantity < 1 ||
          quantity > 30
        ) {
          throw new Error(
            "Invalid preorder item."
          );
        }

        return {
          menuId: dish.id,
          name: dish.name,
          quantity,
          unitPrice: dish.price,
        };
      });

      if (
        new Set(
          items.map((item) => item.menuId)
        ).size !== items.length
      ) {
        throw new Error(
          "Duplicate preorder items."
        );
      }

      const foodTotal = roundMoney(
        items.reduce(
          (sum, item) =>
            sum +
            item.unitPrice * item.quantity,
          0
        )
      );

      // Each table contributes its own base fee.
      const baseFee = roundMoney(
        selectedTables.reduce(
          (sum, table) =>
            sum + table.deposit,
          0
        )
      );

      const extraBlocks =
        (duration -
          settings.reservationDurationMinutes) /
        30;

      const rate =
        settings.extraTimePercentPer30Minutes! /
        100;

      // Extra-time percentage applies to each table.
      const extraFee = roundMoney(
        selectedTables.reduce(
          (sum, table) =>
            sum +
            roundMoney(
              table.deposit *
                rate *
                extraBlocks
            ),
          0
        )
      );

      const totalFee = roundMoney(
        baseFee + extraFee
      );

      const payNow = roundMoney(
        (settings.paymentRequired
          ? totalFee
          : 0) +
          (settings.preorderEnabled &&
          settings.preorderPayment === "online"
            ? foodTotal
            : 0)
      );

      if (
        payNow > 0 &&
        (!process.env.RAZORPAY_KEY_ID ||
          !process.env.RAZORPAY_KEY_SECRET)
      ) {
        throw new Error(
          "Online payments are not configured. Please contact the restaurant."
        );
      }

      if (
        payNow > 0 &&
        settings.currency !== "INR"
      ) {
        throw new Error(
          "Online checkout supports INR only."
        );
      }

      const nowIso = new Date().toISOString();

      const status: ReservationStatus = "Pending";

      const manageToken = randomBytes(32).toString(
        "base64url"
      );

      const first = selectedTables[0];

      const reservation: ReservationRecord = {
        id: `VEL-${randomBytes(8)
          .toString("hex")
          .toUpperCase()}`,
        guest,
        email,
        phone,
        date: input.date,
        time: input.time,
        guests,

        bookingType: "tables",
        tableId: first.id,
        tableName: selectedTables
          .map((table) => table.name)
          .join(", "),
        tableIds: selectedTables.map(
          (table) => table.id
        ),
        tableNames: selectedTables.map(
          (table) => table.name
        ),

        spaceId: first.spaceId,
        area: selectedTables.every(
          (table) =>
            table.spaceId === first.spaceId
        )
          ? first.area
          : "Multiple dining spaces",

        durationMinutes: duration,
        baseReservationFee: baseFee,
        extraTimeFee: extraFee,
        deposit: totalFee,

        status,
        createdAt: nowIso,
        updatedAt: nowIso,
        manageTokenHash: tokenHash(manageToken),

        paymentStatus:
          payNow > 0
            ? "Pending"
            : "NotRequired",

        paymentAmount: payNow,

        paymentExpiresAt:
          payNow > 0
            ? new Date(
                Date.now() + 10 * 60_000
              ).toISOString()
            : undefined,

        preorder: items.length
          ? {
              items,
              total: foodTotal,
              status: "Received",
            }
          : undefined,

        history: [
          {
            status,
            at: nowIso,
            note:
              payNow > 0
                ? "Awaiting verified payment"
                : "Reservation submitted by customer",
          },
        ],
      };

      db.reservations.unshift(reservation);

      return {
        ...safeReservation(
          reservation,
          settings,
          true
        ),
        manageToken,
        payNow,
      };
    });
  },

  async lookupReservation(
    reference: string,
    email: string
  ) {
    const db = await snapshot();

    const reservation = db.reservations.find(
      (item) =>
        item.id.toUpperCase() ===
          String(reference || "")
            .trim()
            .toUpperCase() &&
        item.email.toLowerCase() ===
          String(email || "")
            .trim()
            .toLowerCase()
    );

    if (!reservation) {
      throw new Error(
        "Reservation not found or details do not match."
      );
    }

    return safeReservation(
      reservation,
      db.settings,
      false
    );
  },

  async reservationByToken(
    reference: string,
    token: string
  ) {
    const db = await snapshot();

    const reservation = db.reservations.find(
      (item) =>
        item.id.toUpperCase() ===
        String(reference || "")
          .trim()
          .toUpperCase()
    );

    if (
      !reservation ||
      !reservation.manageTokenHash ||
      tokenHash(String(token || "")) !==
        reservation.manageTokenHash
    ) {
      throw new Error(
        "This manage-booking link is invalid or no longer available."
      );
    }

    return safeReservation(
      reservation,
      db.settings,
      true
    );
  },

  async cancelReservation(
    reference: string,
    token: string,
    reason?: string
  ) {
    return updateDatabase((db) => {
      db.settings = normalizeSettings(db.settings);

      const reservation = db.reservations.find(
        (item) =>
          item.id.toUpperCase() ===
          String(reference || "")
            .trim()
            .toUpperCase()
      );

      if (
        !reservation ||
        !reservation.manageTokenHash ||
        tokenHash(String(token || "")) !==
          reservation.manageTokenHash
      ) {
        throw new Error(
          "This manage-booking link is invalid."
        );
      }

      if (
        !db.settings.customerCancellationEnabled
      ) {
        throw new Error(
          "Online cancellation is disabled. Please contact the restaurant."
        );
      }

      if (
        !["Pending", "Confirmed"].includes(
          reservation.status
        ) ||
        reservation.paymentStatus === "Pending"
      ) {
        throw new Error(
          "This reservation cannot be cancelled online while payment is pending."
        );
      }

      if (
        ["Preparing", "Ready", "Served"].includes(
          reservation.preorder?.status || ""
        )
      ) {
        throw new Error(
          "Food preparation has started. Please contact the restaurant to discuss cancellation and refund."
        );
      }

      if (
        reservationStart(
          reservation.date,
          reservation.time,
          db.settings.timezone
        ) -
          Date.now() <
        db.settings.customerCancellationMinutes *
          60000
      ) {
        throw new Error(
          "The online cancellation window has closed. Please contact the restaurant."
        );
      }

      reservation.status = "Cancelled";
      reservation.cancelledBy = "customer";

      if (reservation.preorder) {
        reservation.preorder.status = "Cancelled";
      }

      reservation.cancellationReason = String(
        reason || ""
      )
        .trim()
        .slice(0, 300);

      reservation.updatedAt =
        new Date().toISOString();

      reservation.history.push({
        status: "Cancelled",
        at: reservation.updatedAt,
        note: reservation.cancellationReason
          ? `Customer cancellation: ${reservation.cancellationReason}`
          : "Cancelled by customer",
      });

      return safeReservation(
        reservation,
        db.settings,
        true
      );
    });
  },

  async changeReservationStatus(
    id: string,
    status: ReservationStatus
  ) {
    return updateDatabase((db) => {
      db.settings = normalizeSettings(db.settings);

      if (!statuses.includes(status)) {
        throw new Error(
          "Invalid reservation status."
        );
      }

      const reservation = db.reservations.find(
        (item) => item.id === id
      );

      if (!reservation) {
        throw new Error(
          "Reservation not found."
        );
      }

      if (
        reservation.status === "Completed" &&
        status !== "Completed"
      ) {
        throw new Error(
          "Completed reservations cannot be reopened."
        );
      }

      if (
        status === "Completed" &&
        Date.now() <
          reservationStart(
            reservation.date,
            reservation.time,
            db.settings.timezone
          )
      ) {
        throw new Error(
          "Cannot complete a future reservation."
        );
      }

      if (
        !["Cancelled", "Completed"].includes(status)
      ) {
        if (
          reservation.paymentStatus &&
          !["NotRequired", "Paid"].includes(
            reservation.paymentStatus
          )
        ) {
          throw new Error(
            "Payment must be verified before confirmation."
          );
        }

        const selectedIds = getReservationTableIds(
          reservation,
          db.tables
        );

        const tables = selectedIds.map((tableId) =>
          db.tables.find(
            (table) =>
              table.id === tableId &&
              table.active &&
              table.x != null &&
              table.y != null
          )
        );

        if (
          !tables.length ||
          tables.some((table) => !table)
        ) {
          throw new Error(
            "This reservation can no longer be activated for the selected tables."
          );
        }

        const selectedTables = tables as TableRecord[];

        if (
          selectedTables.some(
            (table) =>
              !db.spaces.some(
                (space) =>
                  space.id === table.spaceId &&
                  space.active
              )
          )
        ) {
          throw new Error(
            "A dining space is no longer available."
          );
        }

        if (
          selectedTables.reduce(
            (sum, table) =>
              sum + table.capacity,
            0
          ) < reservation.guests
        ) {
          throw new Error(
            "The selected tables no longer have enough seats."
          );
        }

        // Pending floor requests do not block tables.
        if (
          !(
            reservation.bookingType === "floor" &&
            status === "Pending"
          )
        ) {
          const start = reservationStart(
            reservation.date,
            reservation.time,
            db.settings.timezone
          );

          if (
            hasTableClash(
              db.reservations,
              db.tables,
              db.settings,
              selectedIds,
              start,
              getReservationDuration(
                reservation,
                db.settings
              ),
              reservation.id
            )
          ) {
            throw new Error(
              "Cannot activate this booking because one or more tables are no longer available."
            );
          }
        }
      }

      reservation.status = status;

      if (status === "Cancelled") {
        reservation.cancelledBy = "admin";

        reservation.preorderPreparedBeforeCancellation =
          ["Preparing", "Ready", "Served"].includes(
            reservation.preorder?.status || ""
          );

        if (reservation.preorder) {
          reservation.preorder.status = "Cancelled";
        }
      }

      reservation.updatedAt =
        new Date().toISOString();

      reservation.history.push({
        status,
        at: reservation.updatedAt,
        note:
          status === "Cancelled"
            ? "Cancelled by administrator"
            : undefined,
      });

      return reservation;
    });
  },

  async changePreorderStatus(
    id: string,
    status: string
  ) {
    return updateDatabase((db) => {
      const reservation = db.reservations.find(
        (item) => item.id === id
      );

      if (!reservation?.preorder) {
        throw new Error("No preorder found.");
      }

      if (
        ![
          "Received",
          "Preparing",
          "Ready",
          "Served",
          "Cancelled",
        ].includes(status)
      ) {
        throw new Error(
          "Invalid preorder status."
        );
      }

      if (
        reservation.status === "Cancelled" &&
        status !== "Cancelled"
      ) {
        throw new Error(
          "Cannot reactivate cancelled preorder."
        );
      }

      reservation.preorder.status =
        status as NonNullable<
          ReservationRecord["preorder"]
        >["status"];

      reservation.updatedAt =
        new Date().toISOString();

      return reservation;
    });
  },

  async saveSettings(
    input: Partial<RestaurantSettings>
  ) {
    return updateDatabase((db) => {
      const base = normalizeSettings(db.settings);

      const next = normalizeSettings({
        ...base,
        ...input,

        durationOptionsMinutes:
          input.durationOptionsMinutes ??
          (input.reservationDurationMinutes !== undefined &&
          input.reservationDurationMinutes !==
            base.reservationDurationMinutes
            ? defaultDurations(
                input.reservationDurationMinutes
              )
            : base.durationOptionsMinutes),

        openingHours: input.openingHours
          ? {
              ...base.openingHours,
              ...input.openingHours,
            }
          : base.openingHours,
      });

      validateSettings(next);

      db.settings = next;

      return next;
    });
  },
};
