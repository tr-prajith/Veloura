import { createHash, randomBytes } from "crypto";
import {
  readDatabase,
  updateDatabase,
} from "@/server/repositories/jsonRepository";
import type {
  Database,
  FloorEventRequest,
  FoodMode,
  ReservationRecord,
  RestaurantSettings,
  SpaceRecord,
} from "@/types/domain";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const minutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

const money = (value: number) => Math.round(value * 100) / 100;
const clean = (value: unknown, max: number) =>
  String(value ?? "").trim().slice(0, max);

function numeric(
  value: unknown,
  label: string,
  minimum: number,
  maximum: number,
) {
  const number = Number(value);
  if (
    !Number.isFinite(number) ||
    number < minimum ||
    number > maximum
  ) {
    throw new Error(`${label} is invalid.`);
  }
  return number;
}

function validDate(date: string) {
  if (!DATE.test(date)) throw new Error("Invalid date.");

  const parsed = new Date(`${date}T12:00:00Z`);
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid date.");
  }
}

function shiftDate(date: string, days: number) {
  return new Date(
    Date.parse(`${date}T12:00:00Z`) + days * 86400000,
  ).toISOString().slice(0, 10);
}

function localToday(timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(new Date()).map((part) => [
      part.type,
      part.value,
    ]),
  );

  return `${parts.year}-${parts.month}-${parts.day}`;
}

function weekday(date: string) {
  return new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("en-US", {
      timeZone: "UTC",
      weekday: "long",
    })
    .toLowerCase();
}

function instant(
  date: string,
  time: string,
  timezone: string,
): number {
  validDate(date);
  if (!TIME.test(time)) throw new Error("Invalid time.");

  const target = Date.parse(`${date}T${time}:00Z`);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  let guess = target;

  for (let index = 0; index < 4; index++) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(guess)).map((part) => [
        part.type,
        part.value,
      ]),
    );

    const represented = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );

    if (represented === target) break;
    guess += target - represented;
  }

  const finalParts = Object.fromEntries(
    formatter.formatToParts(new Date(guess)).map((part) => [
      part.type,
      part.value,
    ]),
  );

  const representedDateTime =
    `${finalParts.year}-${finalParts.month}-${finalParts.day}` +
    `T${finalParts.hour}:${finalParts.minute}`;

  if (representedDateTime !== `${date}T${time}`) {
    throw new Error("Invalid time in the restaurant timezone.");
  }

  return guess;
}

function withinOpeningHours(
  settings: RestaurantSettings,
  date: string,
  time: string,
  duration: number,
) {
  const special = settings.specialDates?.find(
    (item) => item.date === date,
  );

  if (special?.closed) return false;

  const start = minutes(time);
  const end = start + duration;

  if (settings.is24Hours) {
    if (end <= 1440) return true;

    return !settings.specialDates?.some(
      (item) =>
        item.date === shiftDate(date, 1) && item.closed,
    );
  }

  const hours =
    special?.open && special.close
      ? {
          closed: false,
          open: special.open,
          close: special.close,
        }
      : settings.openingHours[weekday(date)];

  if (
    hours &&
    !hours.closed &&
    TIME.test(hours.open) &&
    TIME.test(hours.close)
  ) {
    const opening = minutes(hours.open);
    const closing = minutes(hours.close);
    const adjustedClosing =
      closing <= opening ? closing + 1440 : closing;

    if (start >= opening && end <= adjustedClosing) {
      return true;
    }
  }

  const previousDate = shiftDate(date, -1);
  const previousSpecial = settings.specialDates?.find(
    (item) => item.date === previousDate,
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

  return Boolean(
    previousHours &&
      !previousHours.closed &&
      TIME.test(previousHours.open) &&
      TIME.test(previousHours.close) &&
      minutes(previousHours.close) <=
        minutes(previousHours.open) &&
      end <= minutes(previousHours.close),
  );
}

function capacity(db: Database, spaceId: string) {
  return db.tables
    .filter(
      (table) =>
        table.spaceId === spaceId &&
        table.active &&
        table.x != null &&
        table.y != null,
    )
    .reduce((total, table) => total + table.capacity, 0);
}

function quote(space: SpaceRecord, duration: number) {
  const included = numeric(
    space.floorBookingIncludedMinutes ?? 120,
    "Included duration",
    60,
    720,
  );

  const base = numeric(
    space.floorBookingBaseFee ?? 0,
    "Floor base fee",
    0,
    10000000,
  );

  const hourly = numeric(
    space.floorBookingExtraHourFee ?? 0,
    "Extra hour fee",
    0,
    1000000,
  );

  if (duration < included) {
    throw new Error(
      `Minimum event duration is ${included} minutes.`,
    );
  }

  const extraBlocks = Math.ceil(
    Math.max(0, duration - included) / 30,
  );

  return money(base + (extraBlocks * hourly) / 2);
}

function activeReservation(reservation: ReservationRecord) {
  if (
    reservation.status === "Cancelled" ||
    reservation.status === "Completed"
  ) {
    return false;
  }

  if (
    reservation.paymentStatus === "Failed" ||
    reservation.paymentStatus === "Expired"
  ) {
    return false;
  }

  if (
    reservation.paymentStatus === "Pending" &&
    reservation.paymentExpiresAt &&
    Date.parse(reservation.paymentExpiresAt) <= Date.now()
  ) {
    return false;
  }

  if (
    reservation.bookingType === "floor" &&
    reservation.status === "Pending"
  ) {
    return false;
  }

  return true;
}

function occupiesSpace(
  db: Database,
  reservation: ReservationRecord,
  spaceId: string,
) {
  if (reservation.bookingType === "floor") {
    return reservation.spaceId === spaceId;
  }

  const ids = reservation.tableIds?.length
    ? reservation.tableIds
    : reservation.tableId
      ? [reservation.tableId]
      : [];

  return (
    ids.some((id) =>
      db.tables.some(
        (table) =>
          table.id === id && table.spaceId === spaceId,
      ),
    ) ||
    (ids.length === 0 && reservation.spaceId === spaceId)
  );
}

function conflicts(
  db: Database,
  spaceId: string,
  start: number,
  duration: number,
) {
  const end = start + duration * 60000;

  return db.reservations.some((reservation) => {
    if (
      !activeReservation(reservation) ||
      !occupiesSpace(db, reservation, spaceId)
    ) {
      return false;
    }

    const otherStart = instant(
      reservation.date,
      reservation.time,
      db.settings.timezone,
    );

    const otherDuration =
      reservation.durationMinutes ??
      db.settings.reservationDurationMinutes;

    const otherEnd =
      otherStart + otherDuration * 60000;

    return start < otherEnd && otherStart < end;
  });
}

function checkRequest(
  db: Database,
  space: SpaceRecord,
  date: string,
  time: string,
  duration: number,
  guests: number,
) {
  if (!space.active || !space.floorBookingEnabled) {
    throw new Error(
      "This space is not available for private events.",
    );
  }

  if (
    !Number.isInteger(duration) ||
    duration < 60 ||
    duration > 720 ||
    duration % 30 !== 0
  ) {
    throw new Error(
      "Duration must be 1–12 hours in 30-minute increments.",
    );
  }

  if (!Number.isInteger(guests) || guests < 1) {
    throw new Error("Invalid guest count.");
  }

  const maximum = capacity(db, space.id);

  if (!maximum || guests > maximum) {
    throw new Error(
      `This space supports up to ${maximum} guests.`,
    );
  }

  const start = instant(date, time, db.settings.timezone);

  if (
    start <
    Date.now() +
      (db.settings.minimumNoticeMinutes ?? 0) * 60000
  ) {
    throw new Error("This event is too soon to reserve.");
  }

  if (
    date >
    shiftDate(
      localToday(db.settings.timezone),
      db.settings.advanceBookingDays,
    )
  ) {
    throw new Error("This date is too far in advance.");
  }

  if (
    minutes(time) %
      Math.max(1, db.settings.bookingInterval) !==
    0
  ) {
    throw new Error("Choose a valid booking time.");
  }

  if (
    !withinOpeningHours(
      db.settings,
      date,
      time,
      duration,
    )
  ) {
    throw new Error(
      "The requested period is outside opening hours.",
    );
  }

  return start;
}

type EventInput = {
  spaceId: string;
  date: string;
  time: string;
  durationMinutes: number;
  guests: number;
  guest: string;
  email: string;
  phone: string;
  foodMode: FoodMode;
  servingTime?: string;
  cateringNotes?: string;
  preorderItems?: {
    menuId: number;
    quantity: number;
  }[];
};

export const floorEventService = {
  async availability(input: {
    spaceId: string;
    date: string;
    time: string;
    durationMinutes: number;
    guests: number;
  }) {
    const db = await readDatabase();
    const space = db.spaces.find(
      (item) => item.id === input.spaceId,
    );

    if (!space) throw new Error("Space not found.");

    const start = checkRequest(
      db,
      space,
      input.date,
      input.time,
      input.durationMinutes,
      input.guests,
    );

    return {
      available: !conflicts(
        db,
        space.id,
        start,
        input.durationMinutes,
      ),
      spaceFee: quote(space, input.durationMinutes),
      capacity: capacity(db, space.id),
    };
  },

  async request(input: EventInput) {
    return updateDatabase((db) => {
      db.floorRequests ??= [];

      const space = db.spaces.find(
        (item) => item.id === input.spaceId,
      );

      if (!space) throw new Error("Space not found.");

      const guest = clean(input.guest, 100);
      const email = clean(input.email, 200).toLowerCase();
      const phone = clean(input.phone, 25);
      const notes = clean(input.cateringNotes, 1000);

      if (
        guest.length < 2 ||
        !EMAIL.test(email) ||
        !/^[+\d\s()-]{7,25}$/.test(phone)
      ) {
        throw new Error("Enter valid contact details.");
      }

      const duration = Number(input.durationMinutes);
      const guests = Number(input.guests);

      const start = checkRequest(
        db,
        space,
        input.date,
        input.time,
        duration,
        guests,
      );

      if (conflicts(db, space.id, start, duration)) {
        throw new Error(
          "This space is occupied during part of your event.",
        );
      }

      if (
        !["restaurant", "preorder", "catering"].includes(
          input.foodMode,
        )
      ) {
        throw new Error("Choose a food arrangement.");
      }

      if (
        input.foodMode === "preorder" &&
        !db.settings.preorderEnabled
      ) {
        throw new Error("Food preorders are disabled.");
      }

      const incoming =
        input.foodMode === "preorder"
          ? input.preorderItems ?? []
          : [];

      if (!Array.isArray(incoming) || incoming.length > 50) {
        throw new Error("Too many food items.");
      }

      const seen = new Set<number>();
      let quantityTotal = 0;

      const items = incoming.map((item) => {
        const menuId = Number(item.menuId);
        const quantity = Number(item.quantity);

        const menu = db.menu.find(
          (entry) =>
            entry.id === menuId && entry.available,
        );

        if (
          !menu ||
          !Number.isInteger(quantity) ||
          quantity < 1 ||
          quantity > 500 ||
          seen.has(menuId)
        ) {
          throw new Error("Invalid or duplicate food item.");
        }

        seen.add(menuId);
        quantityTotal += quantity;

        return {
          menuId,
          name: menu.name,
          quantity,
          unitPrice: menu.price,
        };
      });

      if (quantityTotal > 2000) {
        throw new Error(
          "Contact the restaurant for very large food orders.",
        );
      }

      if (
        input.foodMode === "preorder" &&
        items.length === 0
      ) {
        throw new Error("Select at least one dish.");
      }

      if (
        input.foodMode === "catering" &&
        notes.length < 10
      ) {
        throw new Error(
          "Describe your catering requirements.",
        );
      }

      const servingTime = clean(input.servingTime, 5);

      if (servingTime && !TIME.test(servingTime)) {
        throw new Error("Invalid serving time.");
      }

      const spaceFee = quote(space, duration);
      const foodEstimate = money(
        items.reduce(
          (total, item) =>
            total + item.unitPrice * item.quantity,
          0,
        ),
      );

      const now = new Date().toISOString();

      const request: FloorEventRequest = {
        id: `FLR-${randomBytes(7)
          .toString("hex")
          .toUpperCase()}`,
        status: "Pending",
        spaceId: space.id,
        spaceName: space.name,
        date: input.date,
        time: input.time,
        durationMinutes: duration,
        guests,
        guest,
        email,
        phone,
        foodMode: input.foodMode,
        servingTime,
        cateringNotes: notes,
        preorderItems: items,
        spaceFee,
        foodEstimate,
        totalEstimate: money(spaceFee + foodEstimate),
        createdAt: now,
        updatedAt: now,
      };

      db.floorRequests.unshift(request);

      return {
        id: request.id,
        status: request.status,
        totalEstimate: request.totalEstimate,
      };
    });
  },

  async list() {
    const db = await readDatabase();

    return (db.floorRequests ?? []).map((request) => ({
      ...request,
      reservationStatus: db.reservations.find(
        (reservation) =>
          reservation.id === request.reservationId,
      )?.status,
    }));
  },

  async decide(
    id: string,
    decision: "Approved" | "Rejected",
    adminNote?: string,
  ) {
    if (!["Approved", "Rejected"].includes(decision)) {
      throw new Error("Invalid decision.");
    }

    return updateDatabase((db) => {
      db.floorRequests ??= [];

      const request = db.floorRequests.find(
        (item) => item.id === id,
      );

      if (!request) {
        throw new Error("Event request not found.");
      }

      if (request.status !== "Pending") {
        throw new Error(
          "This request has already been processed.",
        );
      }

      const now = new Date().toISOString();
      const note = clean(adminNote, 500);

      if (decision === "Rejected") {
        request.status = "Rejected";
        request.adminNote = note;
        request.updatedAt = now;

        return {
          request,
          reservation: null as ReservationRecord | null,
          manageToken: null as string | null,
        };
      }

      const space = db.spaces.find(
        (item) => item.id === request.spaceId,
      );

      if (!space) {
        throw new Error("The space no longer exists.");
      }

      const start = checkRequest(
        db,
        space,
        request.date,
        request.time,
        request.durationMinutes,
        request.guests,
      );

      if (
        conflicts(
          db,
          space.id,
          start,
          request.durationMinutes,
        )
      ) {
        throw new Error(
          "Approval blocked: another booking overlaps this event.",
        );
      }

      const tableIds = db.tables
        .filter(
          (table) =>
            table.spaceId === space.id &&
            table.active &&
            table.x != null &&
            table.y != null,
        )
        .map((table) => table.id);

      const token = randomBytes(32).toString("base64url");

      const reservation: ReservationRecord = {
        id: `VEL-${randomBytes(8)
          .toString("hex")
          .toUpperCase()}`,
        guest: request.guest,
        email: request.email,
        phone: request.phone,
        date: request.date,
        time: request.time,
        guests: request.guests,
        tableId: "",
        tableName: space.name,
        tableIds,
        tableNames: [],
        spaceId: space.id,
        area: space.name,
        deposit: request.spaceFee,
        bookingType: "floor",
        durationMinutes: request.durationMinutes,
        baseReservationFee: request.spaceFee,
        extraTimeFee: 0,
        eventDetails: {
          foodMode: request.foodMode,
          servingTime: request.servingTime,
          cateringNotes: request.cateringNotes,
          requestId: request.id,
        },
        status: "Confirmed",
        paymentStatus: "NotRequired",
        paymentAmount: 0,
        createdAt: now,
        updatedAt: now,
        manageTokenHash: createHash("sha256")
          .update(token)
          .digest("hex"),
        preorder: request.preorderItems.length
          ? {
              items: request.preorderItems,
              total: request.foodEstimate,
              status: "Received",
            }
          : undefined,
        history: [
          {
            status: "Confirmed",
            at: now,
            note:
              `Private event approved from ${request.id}; ` +
              "payment to be arranged with restaurant",
          },
        ],
      };

      db.reservations.unshift(reservation);

      request.status = "Approved";
      request.reservationId = reservation.id;
      request.adminNote = note;
      request.updatedAt = now;

      return {
        request,
        reservation,
        manageToken: token,
      };
    });
  },
};