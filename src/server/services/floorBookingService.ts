
import { randomBytes, createHash } from "crypto";
import { updateDatabase } from "@/server/repositories/jsonRepository";
import type {
  ReservationRecord,
  ReservationStatus,
  RestaurantSettings,
  SpaceRecord,
  TableRecord,
} from "@/types/domain";

const hhmm = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const ymd = /^\d{4}-\d{2}-\d{2}$/;

const validStatuses: ReservationStatus[] = [
  "Pending",
  "Confirmed",
  "Seated",
  "Completed",
  "Cancelled",
];

function minutes(time: string) {
  if (!hhmm.test(time)) {
    throw new Error("Invalid reservation time.");
  }

  const [hours, mins] = time.split(":").map(Number);
  return hours * 60 + mins;
}

function startTime(date: string, time: string, timezone: string) {
  if (!ymd.test(date) || !hhmm.test(time)) {
    throw new Error("Invalid reservation date or time.");
  }

  const base = Date.parse(`${date}T${time}:00Z`);

  if (
    !Number.isFinite(base) ||
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid reservation date.");
  }

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  let guess = base;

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
      "This time does not exist in the restaurant timezone."
    );
  }

  return guess;
}

function overlaps(
  a: number,
  aDuration: number,
  b: number,
  bDuration: number
) {
  return (
    a < b + bDuration * 60000 &&
    b < a + aDuration * 60000
  );
}

function active(reservation: ReservationRecord) {
  return (
    !["Cancelled", "Completed"].includes(reservation.status) &&
    reservation.paymentStatus !== "Failed" &&
    !(
      reservation.paymentStatus === "Pending" &&
      new Date(reservation.paymentExpiresAt || 0).getTime() <
        Date.now()
    )
  );
}

function blocksTables(reservation: ReservationRecord) {
  return (
    active(reservation) &&
    !(
      reservation.bookingType === "floor" &&
      reservation.status === "Pending"
    )
  );
}

function reservedIds(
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

function floorClash(
  reservations: ReservationRecord[],
  tables: TableRecord[],
  settings: RestaurantSettings,
  spaceId: string,
  date: string,
  time: string,
  duration: number,
  exceptId?: string
) {
  const ids = new Set(
    tables
      .filter((table) => table.spaceId === spaceId)
      .map((table) => table.id)
  );

  const start = startTime(date, time, settings.timezone);

  return reservations.some((reservation) => {
    if (
      reservation.id === exceptId ||
      !blocksTables(reservation)
    ) {
      return false;
    }

    const existing = startTime(
      reservation.date,
      reservation.time,
      settings.timezone
    );

    if (
      !overlaps(
        start,
        duration,
        existing,
        reservation.durationMinutes ||
          settings.reservationDurationMinutes
      )
    ) {
      return false;
    }

    return reservedIds(reservation, tables).some((id) =>
      ids.has(id)
    );
  });
}

function bookingFee(space: SpaceRecord, duration: number) {
  const included = Number(
    space.floorBookingIncludedMinutes ?? 120
  );
  const base = Number(space.floorBookingBaseFee ?? 0);
  const hourly = Number(space.floorBookingExtraHourFee ?? 0);

  if (
    ![included, base, hourly].every(Number.isFinite) ||
    included < 30 ||
    included > 1440 ||
    base < 0 ||
    base > 10000000 ||
    hourly < 0 ||
    hourly > 10000000 ||
    !Number.isInteger(included)
  ) {
    throw new Error("Invalid floor pricing configuration.");
  }

  if (
    !Number.isInteger(duration) ||
    duration < included ||
    duration > 1440 ||
    (duration - included) % 60 !== 0
  ) {
    throw new Error(
      "Choose an available floor booking duration."
    );
  }

  const extra =
    Math.round(
      ((duration - included) / 60) * hourly * 100
    ) / 100;

  return {
    base,
    extra,
    total: Math.round((base + extra) * 100) / 100,
  };
}

function validateWindow(
  date: string,
  time: string,
  duration: number,
  settings: RestaurantSettings
) {
  const start = startTime(date, time, settings.timezone);

  if (
    start <
    Date.now() + settings.minimumNoticeMinutes * 60000
  ) {
    throw new Error(
      `Reservations require at least ${settings.minimumNoticeMinutes} minutes notice.`
    );
  }

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: settings.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value])
  );

  const today = Date.UTC(
    +parts.year,
    +parts.month - 1,
    +parts.day
  );

  const maxDate = new Date(
    today + settings.advanceBookingDays * 86400000
  )
    .toISOString()
    .slice(0, 10);

  if (date > maxDate) {
    throw new Error("Date exceeds the advance booking limit.");
  }

  if (minutes(time) % settings.bookingInterval !== 0) {
    throw new Error("Choose a valid booking interval.");
  }

  const special = settings.specialDates?.find(
    (item) => item.date === date
  );

  if (special?.closed) {
    throw new Error("The restaurant is closed on this date.");
  }

  if (settings.is24Hours) return;

  const weekday = (key: string) =>
    new Date(`${key}T12:00:00Z`)
      .toLocaleDateString("en-US", {
        timeZone: "UTC",
        weekday: "long",
      })
      .toLowerCase();

  const hours =
    special?.open && special.close
      ? {
          closed: false,
          open: special.open,
          close: special.close,
        }
      : settings.openingHours[weekday(date)];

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

  const previousSpecial = settings.specialDates?.find(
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
      : settings.openingHours[weekday(previousDate)];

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
      "The floor booking falls outside opening hours."
    );
  }
}

export const floorBookingService = {
  async request(input: {
    guest: string;
    email: string;
    phone: string;
    date: string;
    time: string;
    guests: number;
    spaceId: string;
    durationMinutes: number;
  }) {
    return updateDatabase((db) => {
      const settings = db.settings;

      const guest = String(input.guest || "").trim();
      const email = String(input.email || "")
        .trim()
        .toLowerCase();
      const phone = String(input.phone || "").trim();

      if (
        guest.length < 2 ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        phone.length < 7
      ) {
        throw new Error("Enter valid guest contact details.");
      }

      const guests = Number(input.guests);

      if (
        !Number.isInteger(guests) ||
        guests < 1 ||
        guests > 1000
      ) {
        throw new Error("Invalid guest count.");
      }

      const space = db.spaces.find(
        (item) =>
          item.id === input.spaceId &&
          item.active &&
          item.floorBookingEnabled
      );

      if (!space) {
        throw new Error(
          "Entire-floor booking is not enabled for this space."
        );
      }

      const capacity = db.tables
        .filter(
          (table) =>
            table.spaceId === space.id &&
            table.active &&
            table.x != null &&
            table.y != null
        )
        .reduce((sum, table) => sum + table.capacity, 0);

      if (!capacity || guests > capacity) {
        throw new Error(
          `This floor supports up to ${capacity} guests.`
        );
      }

      const duration = Number(input.durationMinutes);
      const fee = bookingFee(space, duration);

      validateWindow(
        input.date,
        input.time,
        duration,
        settings
      );

      const duplicate = db.reservations.some(
        (reservation) =>
          reservation.bookingType === "floor" &&
          reservation.spaceId === space.id &&
          reservation.date === input.date &&
          reservation.time === input.time &&
          reservation.email.toLowerCase() === email &&
          reservation.phone === phone &&
          active(reservation) &&
          Date.now() -
            new Date(reservation.createdAt).getTime() <
            120000
      );

      if (duplicate) {
        throw new Error(
          "A matching floor request already exists."
        );
      }

      const now = new Date().toISOString();
      const manageToken = randomBytes(32).toString(
        "base64url"
      );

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
        bookingType: "floor",
        tableId: "",
        tableName: space.name,
        tableIds: [],
        tableNames: [],
        spaceId: space.id,
        area: space.name,
        durationMinutes: duration,
        baseReservationFee: fee.base,
        extraTimeFee: fee.extra,
        deposit: fee.total,
        status: "Pending",
        createdAt: now,
        updatedAt: now,
        manageTokenHash: createHash("sha256")
          .update(manageToken)
          .digest("hex"),
        paymentStatus: "NotRequired",
        paymentAmount: 0,
        history: [
          {
            status: "Pending",
            at: now,
            note:
              "Entire-floor approval requested; payment due at restaurant",
          },
        ],
      };

      db.reservations.unshift(reservation);

      return {
        id: reservation.id,
        manageToken,
        status: reservation.status,
        deposit: reservation.deposit,
        bookingType: "floor",
        paymentAtRestaurant: true,
      };
    });
  },

  async changeStatus(id: string, status: ReservationStatus) {
    return updateDatabase((db) => {
      if (!validStatuses.includes(status)) {
        throw new Error("Invalid reservation status.");
      }

      const reservation = db.reservations.find(
        (item) =>
          item.id === id &&
          item.bookingType === "floor"
      );

      if (!reservation) {
        throw new Error("Floor request not found.");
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
          startTime(
            reservation.date,
            reservation.time,
            db.settings.timezone
          )
      ) {
        throw new Error(
          "Cannot complete a future reservation."
        );
      }

      if (["Confirmed", "Seated"].includes(status)) {
        const space = db.spaces.find(
          (item) =>
            item.id === reservation.spaceId &&
            item.active &&
            item.floorBookingEnabled
        );

        if (!space) {
          throw new Error(
            "This floor is no longer available."
          );
        }

        const capacity = db.tables
          .filter(
            (table) =>
              table.spaceId === space.id &&
              table.active &&
              table.x != null &&
              table.y != null
          )
          .reduce(
            (sum, table) => sum + table.capacity,
            0
          );

        if (capacity < reservation.guests) {
          throw new Error(
            "This floor no longer has enough capacity."
          );
        }

        if (
          floorClash(
            db.reservations,
            db.tables,
            db.settings,
            reservation.spaceId,
            reservation.date,
            reservation.time,
            reservation.durationMinutes ||
              db.settings.reservationDurationMinutes,
            reservation.id
          )
        ) {
          throw new Error(
            "Cannot approve: one or more tables on this floor are already booked."
          );
        }
      }

      reservation.status = status;
      reservation.updatedAt = new Date().toISOString();

      if (status === "Cancelled") {
        reservation.cancelledBy = "admin";
      }

      reservation.history.push({
        status,
        at: reservation.updatedAt,
        note:
          status === "Confirmed"
            ? "Entire-floor request approved by administrator"
            : status === "Cancelled"
              ? "Entire-floor request declined or cancelled by administrator"
              : undefined,
      });

      return reservation;
    });
  },
};
