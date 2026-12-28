
"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  Users,
  MapPinned,
  UserRound,
  Mail,
  Phone,
  X,
} from "lucide-react";
import TableItem from "./TableItem";
import type {
  MenuRecord,
  RestaurantSettings,
  SpaceRecord,
  TableRecord,
} from "@/types/domain";

type Checkout = {
  orderId: string;
  keyId: string;
  amount: number;
  currency: string;
};

type BookingResult = {
  id: string;
  manageToken: string;
  checkout?: Checkout;
};

type RazorpayPayment = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayConstructor = new (
  options: Record<string, unknown>,
) => { open: () => void };

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const money = (value: number) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const field =
  "mt-2.5 block min-h-[58px] w-full min-w-0 rounded-2xl border border-[#e9dfd2] bg-[#fffcf8] px-4 py-4 text-sm font-medium tracking-[.01em] text-espresso shadow-[0_2px_8px_rgba(33,26,22,.025)] outline-none transition-all duration-200 hover:border-[#cdb796] focus:border-[#b68c56] focus:bg-white focus:ring-[3px] focus:ring-[#b68c56]/10 disabled:cursor-not-allowed disabled:opacity-50";

const label =
  "block min-w-0 text-[11px] font-semibold uppercase tracking-[.17em] text-espresso/65";

const card =
  "min-w-0 rounded-[1.5rem] border border-black/[.07] bg-white p-5 shadow-[0_14px_45px_rgba(30,20,12,.035)] sm:p-7 lg:rounded-[2rem]";

const minuteOf = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
};

const clock = (minute: number) =>
  `${String(Math.floor((minute % 1440) / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

const shiftDate = (date: string, days: number) =>
  new Date(
    Date.parse(`${date}T12:00:00Z`) + days * 86400000,
  )
    .toISOString()
    .slice(0, 10);

function restaurantNow(timezone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );

  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

function openingFor(
  settings: RestaurantSettings,
  date: string,
) {
  const special = settings.specialDates?.find(
    (s) => s.date === date,
  );

  if (special?.closed) return null;

  if (special?.open && special.close) {
    return {
      closed: false,
      open: special.open,
      close: special.close,
    };
  }

  const day = new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("en-US", {
      weekday: "long",
      timeZone: "UTC",
    })
    .toLowerCase();

  return settings.openingHours[day] ?? null;
}

function validTimes(
  settings: RestaurantSettings,
  date: string,
  duration: number,
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(duration) ||
    duration <= 0
  ) {
    return [];
  }

  if (
    settings.specialDates?.some(
      (s) => s.date === date && s.closed,
    )
  ) {
    return [];
  }

  const tz = settings.timezone || "Asia/Kolkata";
  const now = restaurantNow(tz);

  const daysAway =
    (Date.parse(`${date}T12:00:00Z`) -
      Date.parse(`${now.date}T12:00:00Z`)) /
    86400000;

  if (
    daysAway < 0 ||
    daysAway > (settings.advanceBookingDays ?? 60)
  ) {
    return [];
  }

  const step = Math.max(
    1,
    Math.floor(settings.bookingInterval || 30),
  );

  const today = openingFor(settings, date);
  const yesterday = openingFor(
    settings,
    shiftDate(date, -1),
  );

  const out: string[] = [];

  for (let start = 0; start < 1440; start += step) {
    const fits24 =
      settings.is24Hours &&
      (start + duration <= 1440 ||
        !settings.specialDates?.some(
          (s) =>
            s.date === shiftDate(date, 1) &&
            s.closed,
        ));

    const fitsToday = Boolean(
      today &&
        !today.closed &&
        start >= minuteOf(today.open) &&
        start + duration <=
          (minuteOf(today.close) <= minuteOf(today.open)
            ? minuteOf(today.close) + 1440
            : minuteOf(today.close)),
    );

    const fitsYesterday = Boolean(
      yesterday &&
        !yesterday.closed &&
        minuteOf(yesterday.close) <=
          minuteOf(yesterday.open) &&
        start + duration <= minuteOf(yesterday.close),
    );

    if (
      !(
        fits24 ||
        (!settings.is24Hours &&
          (fitsToday || fitsYesterday))
      )
    ) {
      continue;
    }

    const notice = settings.minimumNoticeMinutes ?? 0;

    if (
      daysAway === 0 &&
      start < now.minute + notice
    ) {
      continue;
    }

    if (
      daysAway === 1 &&
      start + 1440 < now.minute + notice
    ) {
      continue;
    }

    out.push(clock(start));
  }

  return out;
}

async function ensureRazorpay() {
  if (window.Razorpay) return;

  await new Promise<void>((resolve, reject) => {
    const existing =
      document.querySelector<HTMLScriptElement>(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
      );

    const script =
      existing ?? document.createElement("script");

    script.addEventListener(
      "load",
      () => resolve(),
      { once: true },
    );

    script.addEventListener(
      "error",
      () =>
        reject(
          new Error("Secure checkout could not load."),
        ),
      { once: true },
    );

    if (!existing) {
      script.src =
        "https://checkout.razorpay.com/v1/checkout.js";
      document.head.appendChild(script);
    }
  });

  if (!window.Razorpay) {
    throw new Error("Secure checkout is unavailable.");
  }
}

export default function TableBookingFlow() {
  const [spaces, setSpaces] = useState<SpaceRecord[]>([]);
  const [tables, setTables] = useState<TableRecord[]>([]);
  const [menu, setMenu] = useState<MenuRecord[]>([]);
  const [settings, setSettings] =
    useState<RestaurantSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [spaceId, setSpaceId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(90);
  const [guests, setGuests] = useState(2);

  const [selectedIds, setSelectedIds] =
    useState<string[]>([]);
  const [reservedIds, setReservedIds] =
    useState<Set<string>>(new Set());
  const [availabilityReady, setAvailabilityReady] =
    useState(false);

  const [availableOnly, setAvailableOnly] =
    useState(false);
  const [showMap, setShowMap] = useState(false);

  const [foodMode, setFoodMode] =
    useState<"restaurant" | "preorder">("restaurant");
  const [quantities, setQuantities] =
    useState<Record<number, number>>({});
  const [foodSearch, setFoodSearch] = useState("");
  const [category, setCategory] = useState("All dishes");
  const [showAllDishes, setShowAllDishes] =
    useState(false);

  const [guest, setGuest] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [paymentPending, setPaymentPending] =
    useState(false);
  const [paymentVerified, setPaymentVerified] =
    useState(false);
  const [result, setResult] =
    useState<BookingResult | null>(null);

  const confirmationRef = useRef<HTMLElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;

    fetch("/api/public", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json();

        if (!r.ok) {
          throw new Error(
            body.error || "Restaurant data unavailable.",
          );
        }

        return body.data;
      })
      .then((data) => {
        if (!active) return;

        const nextSettings: RestaurantSettings =
          data.settings;
        const nextSpaces: SpaceRecord[] =
          data.spaces ?? [];

        setSettings(nextSettings);
        setSpaces(nextSpaces);
        setTables(data.tables ?? []);
        setMenu(data.menu ?? []);

        setSpaceId(
          nextSpaces.find((s) => s.active)?.id ?? "",
        );

        setDate(
          restaurantNow(
            nextSettings.timezone || "Asia/Kolkata",
          ).date,
        );

        setDuration(
          nextSettings.reservationDurationMinutes || 90,
        );
      })
      .catch((e) => {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "Could not load restaurant data.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const durationOptions = useMemo(() => {
    const base =
      settings?.reservationDurationMinutes ?? 90;

    const values =
      settings?.durationOptionsMinutes?.length
        ? settings.durationOptionsMinutes
        : Array.from(
            { length: 7 },
            (_, i) => base + i * 30,
          );

    return [...new Set([base, ...values])]
      .filter(
        (n) =>
          Number.isInteger(n) &&
          n >= base &&
          n <= 720,
      )
      .sort((a, b) => a - b);
  }, [settings]);

  const times = useMemo(
    () =>
      settings
        ? validTimes(settings, date, duration)
        : [],
    [settings, date, duration],
  );

  useEffect(() => {
    if (!times.length) {
      setTime("");
    } else if (!times.includes(time)) {
      setTime(
        times.includes("19:00")
          ? "19:00"
          : times[0],
      );
    }
  }, [times, time]);

  const currentSpace = spaces.find(
    (s) => s.id === spaceId,
  );

  const spaceTables = useMemo(
    () =>
      tables.filter(
        (t) =>
          t.spaceId === spaceId &&
          t.active &&
          t.x != null &&
          t.y != null,
      ),
    [tables, spaceId],
  );

  const maxTables = Math.max(
    1,
    settings?.maxTablesPerReservation ?? 6,
  );

  const selectedTables = spaceTables.filter(
    (t) => selectedIds.includes(t.id),
  );

  const capacity = selectedTables.reduce(
    (sum, t) => sum + t.capacity,
    0,
  );

  const baseFee = selectedTables.reduce(
    (sum, t) => sum + t.deposit,
    0,
  );

  const extraBlocks = Math.max(
    0,
    Math.ceil(
      (duration -
        (settings?.reservationDurationMinutes ?? 90)) /
        30,
    ),
  );

  const extraFee =
    Math.round(
      baseFee *
        extraBlocks *
        (settings?.extraTimePercentPer30Minutes ?? 0),
    ) / 100;

  const tableFee =
    Math.round((baseFee + extraFee) * 100) / 100;

  const selectedUnavailable = selectedTables.some(
    (t) => reservedIds.has(t.id),
  );

  const bestFit = Math.min(
    Infinity,
    ...spaceTables
      .filter(
        (t) =>
          !reservedIds.has(t.id) &&
          t.capacity >= guests,
      )
      .map((t) => t.capacity),
  );

  const categories = useMemo(
    () => [
      "All dishes",
      ...new Set(
        menu
          .filter((m) => m.available)
          .map((m) => m.category || "Other"),
      ),
    ],
    [menu],
  );

  const filteredMenu = useMemo(
    () =>
      menu.filter(
        (m) =>
          m.available &&
          (category === "All dishes" ||
            (m.category || "Other") === category) &&
          `${m.name} ${m.description} ${m.category} ${m.foodType}`
            .toLowerCase()
            .includes(foodSearch.trim().toLowerCase()),
      ),
    [menu, category, foodSearch],
  );

  const visibleMenu = showAllDishes
    ? filteredMenu
    : filteredMenu.slice(0, 12);

  const preorderItems = menu
    .filter(
      (m) =>
        m.available &&
        (quantities[m.id] ?? 0) > 0,
    )
    .map((m) => ({
      menuId: m.id,
      name: m.name,
      price: m.price,
      quantity: quantities[m.id],
    }));

  const foodTotal =
    foodMode === "preorder"
      ? preorderItems.reduce(
          (sum, m) => sum + m.price * m.quantity,
          0,
        )
      : 0;

  const payNow =
    (settings?.paymentRequired ? tableFee : 0) +
    (foodMode === "preorder" &&
    settings?.preorderPayment === "online"
      ? foodTotal
      : 0);

  const remainingSeats = Math.max(
    0,
    guests - capacity,
  );

  const contactValid =
    guest.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      email.trim(),
    ) &&
    phone.replace(/\D/g, "").length >= 7;

  const canSubmit =
    !loading &&
    availabilityReady &&
    !!time &&
    selectedTables.length > 0 &&
    selectedTables.length <= maxTables &&
    !selectedUnavailable &&
    capacity >= guests &&
    guests >= 1 &&
    contactValid &&
    (foodMode !== "preorder" ||
      preorderItems.length > 0);

  useEffect(() => {
    if (!settings || !date || !time) {
      setAvailabilityReady(false);
      setReservedIds(new Set());
      return;
    }

    const controller = new AbortController();
    setAvailabilityReady(false);

    const query = new URLSearchParams({
      date,
      time,
      durationMinutes: String(duration),
    });

    fetch(`/api/availability?${query}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        const body = await r.json();

        if (!r.ok) {
          throw new Error(
            body.error ||
              "Availability could not be checked.",
          );
        }

        return body.data;
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setReservedIds(
            new Set(data.reservedTableIds ?? []),
          );
          setAvailabilityReady(true);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setReservedIds(
            new Set(tables.map((t) => t.id)),
          );
          setError(
            e instanceof Error
              ? e.message
              : "Availability unavailable.",
          );
        }
      });

    return () => controller.abort();
  }, [settings, date, time, duration, tables]);

  function toggle(table: TableRecord) {
    if (
      !availabilityReady ||
      reservedIds.has(table.id)
    ) {
      return;
    }

    setSelectedIds((ids) =>
      ids.includes(table.id)
        ? ids.filter((id) => id !== table.id)
        : ids.length < maxTables
          ? [...ids, table.id]
          : ids,
    );
  }

  function changeQuantity(id: number, amount: number) {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(
        0,
        Math.min(30, (prev[id] ?? 0) + amount),
      ),
    }));
  }

  function setQuantity(id: number, value: number) {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(
        0,
        Math.min(
          30,
          Number.isFinite(value) ? value : 0,
        ),
      ),
    }));
  }

  async function submit() {
    if (!canSubmit || saving || paymentPending) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bookingType: "tables",
          tableId: selectedTables[0].id,
          tableIds: selectedTables.map((t) => t.id),
          date,
          time,
          durationMinutes: duration,
          guests,
          guest: guest.trim(),
          email: email.trim(),
          phone: phone.trim(),
          preorderItems:
            foodMode === "preorder"
              ? preorderItems.map(
                  ({ menuId, quantity }) => ({
                    menuId,
                    quantity,
                  }),
                )
              : [],
        }),
      });

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body.error ||
            "Reservation could not be created.",
        );
      }

      const booking: BookingResult = body.data;
      setResult(booking);

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          confirmationRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        });
      });

      if (!booking.checkout) return;

      setPaymentPending(true);
      await ensureRazorpay();

      if (!window.Razorpay) {
        throw new Error(
          "Secure checkout is unavailable.",
        );
      }

      const checkout = new window.Razorpay({
        key: booking.checkout.keyId,
        amount: booking.checkout.amount,
        currency: booking.checkout.currency,
        order_id: booking.checkout.orderId,
        name: settings?.restaurantName || "Veloura",
        description: `Reservation ${booking.id}`,
        prefill: {
          name: guest,
          email,
          contact: phone,
        },
        handler: async (payment: RazorpayPayment) => {
          try {
            const r = await fetch(
              "/api/payments/verify",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(payment),
              },
            );

            const data = await r.json();

            if (!r.ok) {
              throw new Error(
                data.error ||
                  "Payment verification failed.",
              );
            }

            if (
              data?.data?.paymentStatus === "Paid" &&
              data?.data?.status !== "Cancelled"
            ) {
              setPaymentVerified(true);
              setPaymentPending(false);
              setError("");
            } else {
              setPaymentVerified(false);
              setPaymentPending(false);

              if (
                data?.data?.paymentStatus === "RefundPending"
              ) {
                setError(
                  "Your payment was received after the reservation expired or was cancelled. A refund is pending. Please check Manage Booking for updates.",
                );
              } else if (
                data?.data?.paymentStatus === "Refunded"
              ) {
                setError(
                  "This reservation is cancelled and the payment has been refunded. Please check Manage Booking for details.",
                );
              } else {
                setError(
                  "Payment could not be confirmed for an active reservation. Please check Manage Booking before trying again.",
                );
              }
            }
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "Payment verification failed. Please contact the restaurant with your reference.",
            );
          } finally {
            setPaymentPending(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentPending(false);
            setError(
              "Payment was not completed. Use your manage-booking link to check the reservation.",
            );
          },
        },
      });

      checkout.open();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not complete booking.",
      );
      setPaymentPending(false);
    } finally {
      setSaving(false);
    }
  }

  if (result) {
    return (
      <section
        ref={confirmationRef}
        className="mx-auto max-w-2xl scroll-mt-24 rounded-[2rem] border border-black/10 bg-white p-6 text-espresso sm:p-10"
      >
        {paymentVerified || !result.checkout ? (
          <CheckCircle2
            size={44}
            className="text-gold"
          />
        ) : (
          <Clock3 size={44} className="text-gold" />
        )}

        <p className="mt-6 text-xs uppercase tracking-[.2em] text-gold">
          Veloura · Reservations
        </p>

        <h2 className="mt-2 font-serif text-3xl sm:text-4xl">
          {paymentVerified
            ? "Payment verified"
            : result.checkout
              ? "Payment awaiting completion"
              : "Reservation request received"}
        </h2>

        <p className="mt-4 break-words text-sm leading-7 text-espresso/60">
          Reference: <b>{result.id}</b>.{" "}
          {paymentVerified
            ? "Payment has been verified. Restaurant confirmation may still be required."
            : result.checkout
              ? "The reservation is not secured until payment is verified."
              : "The restaurant will review and confirm your request."}
        </p>

        {!result.checkout && (
          <p className="mt-3 text-sm text-espresso/60">
            No online payment was required for this reservation.
          </p>
        )}

        {paymentPending && (
          <p className="mt-3 text-sm">
            Secure checkout is in progress…
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <Link
          href={`/manage-booking?reference=${encodeURIComponent(
            result.id,
          )}&token=${encodeURIComponent(
            result.manageToken,
          )}`}
          className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-espresso px-6 py-3 text-sm text-white"
        >
          Manage booking
        </Link>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-28 text-espresso [&_button:not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed lg:space-y-8 lg:pb-0">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} className="shrink-0" />
          <p className="flex-1">{error}</p>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className={card}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[.25em] text-gold">
              01 / THE RESERVATION
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl">
              A moment worth making time for.
            </h2>
            <p className="mt-2 text-sm text-espresso/50">
              Choose the details of your visit, then discover
              the tables waiting for you.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full bg-ivory px-4 py-2 text-xs text-espresso/60">
            <CalendarDays size={15} className="text-gold" />
            Live availability
          </div>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className={label}>
            Date
            <input
              type="date"
              className={field}
              value={date}
              min={
                settings
                  ? restaurantNow(
                      settings.timezone || "Asia/Kolkata",
                    ).date
                  : undefined
              }
              max={
                settings
                  ? shiftDate(
                      restaurantNow(
                        settings.timezone || "Asia/Kolkata",
                      ).date,
                      settings.advanceBookingDays ?? 60,
                    )
                  : undefined
              }
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedIds([]);
              }}
            />
          </label>

          <label className={label}>
            Arrival time
            <select
              className={field}
              value={time}
              disabled={!times.length}
              onChange={(e) => {
                setTime(e.target.value);
                setSelectedIds([]);
              }}
            >
              {!times.length && (
                <option value="">No times available</option>
              )}
              {times.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className={label}>
            Guests
            <input
              type="number"
              min={1}
              max={200}
              className={field}
              value={guests}
              onChange={(e) =>
                setGuests(
                  Math.max(
                    1,
                    Math.min(
                      200,
                      Number(e.target.value) || 1,
                    ),
                  ),
                )
              }
            />
          </label>

          <label className={label}>
            Duration
            <select
              className={field}
              value={duration}
              onChange={(e) => {
                setDuration(Number(e.target.value));
                setSelectedIds([]);
              }}
            >
              {durationOptions.map((d) => (
                <option key={d} value={d}>
                  {d} minutes
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          className="mt-6 flex gap-2 overflow-x-auto pb-2"
          aria-label="Dining spaces"
        >
          {spaces
            .filter((s) => s.active)
            .map((s) => (
              <button
                type="button"
                key={s.id}
                aria-pressed={spaceId === s.id}
                onClick={() => {
                  setSpaceId(s.id);
                  setSelectedIds([]);
                }}
                className={`shrink-0 rounded-full border px-5 py-3 text-xs font-semibold tracking-[.035em] transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b68c56] ${
                  spaceId === s.id
                    ? "border-[#b68c56] bg-[#211a16] text-[#e6c697] shadow-[0_6px_16px_rgba(33,26,22,.12)]"
                    : "border-[#e9dfd2] bg-[#fffcf8] text-espresso/65 hover:border-[#b68c56] hover:bg-[#fff8ee] hover:text-espresso"
                }`}
              >
                {s.name}
              </button>
            ))}
        </div>

        {loading && (
          <p className="mt-3 text-sm text-espresso/45">
            Loading restaurant availability…
          </p>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[.25em] text-gold">
              02 / FIND YOUR TABLE
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl">
              {currentSpace?.name || "Dining floor"}
            </h2>
            <p className="mt-2 text-sm text-espresso/55">
              Explore the floor and choose the setting for
              your party of {guests}.
            </p>
          </div>

          <span className="rounded-full bg-ivory px-4 py-2 text-xs text-espresso/60">
            {selectedIds.length} / {maxTables} tables
          </span>
        </div>

        <div
          aria-live="polite"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ivory px-4 py-3 text-xs text-espresso/60"
        >
          <span>
            {!time
              ? "No valid time for this date and duration."
              : !availabilityReady
                ? "Checking the full reservation interval…"
                : `${
                    spaceTables.filter(
                      (t) => !reservedIds.has(t.id),
                    ).length
                  } of ${spaceTables.length} tables available`}
          </span>

          <span className="font-medium text-espresso">
            {capacity} / {guests} seats selected
          </span>
        </div>

        {selectedTables.length > 0 &&
          remainingSeats > 0 && (
            <div
              role="status"
              className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <AlertCircle size={18} className="shrink-0" />
              You need {remainingSeats} more{" "}
              {remainingSeats === 1 ? "seat" : "seats"}.
              Select another available table.
            </div>
          )}

        {selectedUnavailable && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            One of your selected tables is no longer
            available for the requested time.
            Please remove it.
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 lg:hidden">
          <label className="flex items-center gap-2 text-xs text-espresso/60">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) =>
                setAvailableOnly(e.target.checked)
              }
              className="accent-[#c99b58]"
            />
            Available only
          </label>

          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-xs"
          >
            <MapPinned size={15} />
            {showMap ? "Hide floor map" : "View floor map"}
          </button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:hidden">
          {spaceTables
            .filter(
              (t) =>
                !availableOnly ||
                !reservedIds.has(t.id),
            )
            .map((t) => {
              const chosen = selectedIds.includes(t.id);
              const reserved = reservedIds.has(t.id);
              const disabled =
                !availabilityReady ||
                reserved ||
                (!chosen &&
                  selectedIds.length >= maxTables);

              return (
                <button
                  type="button"
                  key={t.id}
                  aria-pressed={chosen}
                  disabled={disabled}
                  onClick={() => toggle(t)}
                  className={`flex min-h-[108px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${
                    chosen
                      ? "border-gold bg-[#fff8eb] ring-1 ring-gold/40"
                      : reserved
                        ? "border-black/5 bg-ivory opacity-55"
                        : "border-black/10 bg-white hover:border-gold/60"
                  } disabled:cursor-not-allowed`}
                >
                  <span
                    className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl font-serif text-lg ${
                      chosen
                        ? "bg-gold text-espresso"
                        : "bg-[#241d19] text-white"
                    }`}
                  >
                    {chosen ? (
                      <Check size={22} />
                    ) : (
                      t.name.slice(0, 3)
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm">
                      {t.name}
                    </b>
                    <span className="mt-1 block text-xs text-espresso/50">
                      {t.capacity} seats · {money(t.deposit)}
                    </span>

                    {t.capacity === bestFit &&
                      !reserved &&
                      !chosen && (
                        <span className="mt-1 block text-[10px] text-[#9b6c29]">
                          Best single-table fit
                        </span>
                      )}
                  </span>

                  <span
                    className={`shrink-0 text-xs ${
                      chosen
                        ? "text-[#95651e]"
                        : "text-espresso/45"
                    }`}
                  >
                    {chosen
                      ? "Selected"
                      : reserved
                        ? "Booked"
                        : "Select"}
                  </span>
                </button>
              );
            })}

          {!spaceTables.length && (
            <p className="py-8 text-sm text-espresso/50">
              No tables are currently placed in this space.
            </p>
          )}
        </div>

        <div
          className={`${
            showMap ? "mt-5 block" : "hidden"
          } overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#171310] lg:mt-6 lg:block lg:rounded-[2rem]`}
        >
          <div className="flex flex-wrap justify-between gap-3 border-b border-white/10 px-5 py-4 text-xs text-white/55 sm:px-7">
            <span className="uppercase tracking-[.2em] text-gold">
              Interactive floor plan
            </span>
            <span>
              Gold · selected / Dim · unavailable
            </span>
          </div>

          <div className="overflow-x-auto p-3 sm:p-5">
            <div
              className="relative mx-auto min-h-[490px] min-w-[760px] max-w-[1100px] rounded-xl bg-[#171310] [background-image:linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] [background-size:32px_32px]"
              style={{
                aspectRatio: String(
                  currentSpace
                    ? Math.max(
                        0.7,
                        Math.min(
                          2.3,
                          currentSpace.length /
                            Math.max(1, currentSpace.width),
                        ),
                      )
                    : 1.5,
                ),
              }}
            >
              {spaceTables.map((t) => (
                <TableItem
                  key={t.id}
                  table={t}
                  selected={selectedIds.includes(t.id)}
                  disabled={
                    !availabilityReady ||
                    (!selectedIds.includes(t.id) &&
                      selectedIds.length >= maxTables)
                  }
                  reserved={reservedIds.has(t.id)}
                  recommended={t.capacity === bestFit}
                  onSelect={toggle}
                />
              ))}

              {!spaceTables.length && (
                <div className="absolute inset-0 grid place-items-center text-sm text-white/40">
                  No tables in this space.
                </div>
              )}
            </div>
          </div>
        </div>

        {selectedTables.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ivory p-4">
            <div className="min-w-0">
              <p className="text-[11px] text-espresso/50">
                Your selection
              </p>
              <p className="mt-1 text-sm font-medium">
                {selectedTables.map((t) => t.name).join(" · ")}
                {" · "}
                {capacity} seats
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs"
            >
              Clear selection
            </button>
          </div>
        )}
      </section>

      {settings?.preorderEnabled && (
        <section className={card}>
          <p className="text-[10px] uppercase tracking-[.25em] text-gold">
            03 / THE DINING EXPERIENCE
          </p>
          <h2 className="mt-2 font-serif text-3xl sm:text-4xl">
            A little more to savour.
          </h2>
          <p className="mt-2 text-sm text-espresso/50">
            Discover our menu when you arrive, or have
            your favourites prepared in advance.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={foodMode === "restaurant"}
              onClick={() => setFoodMode("restaurant")}
              className={`flex min-h-24 items-start gap-4 rounded-2xl border p-4 text-left transition ${
                foodMode === "restaurant"
                  ? "border-gold bg-[#fff9ee] ring-1 ring-gold/20"
                  : "border-black/10 hover:border-gold/50"
              }`}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-espresso text-gold">
                <UtensilsCrossed size={20} />
              </span>
              <span>
                <b className="block text-sm">
                  Explore the menu on arrival
                </b>
                <span className="mt-1 block text-xs leading-5 text-espresso/50">
                  Explore the full menu when you arrive.
                </span>
              </span>
              {foodMode === "restaurant" && (
                <Check
                  size={17}
                  className="ml-auto shrink-0 text-gold"
                />
              )}
            </button>

            <button
              type="button"
              aria-pressed={foodMode === "preorder"}
              onClick={() => setFoodMode("preorder")}
              className={`flex min-h-24 items-start gap-4 rounded-2xl border p-4 text-left transition ${
                foodMode === "preorder"
                  ? "border-gold bg-[#fff9ee] ring-1 ring-gold/20"
                  : "border-black/10 hover:border-gold/50"
              }`}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-espresso text-gold">
                <ShoppingBag size={20} />
              </span>
              <span>
                <b className="block text-sm">
                  Pre-order your favourites
                </b>
                <span className="mt-1 block text-xs leading-5 text-espresso/50">
                  Choose dishes and quantities before your visit.
                </span>
              </span>
              {foodMode === "preorder" && (
                <Check
                  size={17}
                  className="ml-auto shrink-0 text-gold"
                />
              )}
            </button>
          </div>

          {foodMode === "preorder" && (
            <div className="mt-7 border-t border-black/10 pt-7">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[.22em] text-gold">
                    The Veloura menu
                  </p>
                  <h3 className="mt-2 font-serif text-2xl sm:text-3xl">
                    Discover your favourites.
                  </h3>
                </div>
                <p className="text-xs text-espresso/50">
                  {settings.preorderPayment === "online"
                    ? "Food is included in online checkout."
                    : "Food is paid at the restaurant."}
                </p>
              </div>

              <label className="relative mt-5 block">
                <Search
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-espresso/40"
                />
                <input
                  type="search"
                  value={foodSearch}
                  onChange={(e) => {
                    setFoodSearch(e.target.value);
                    setShowAllDishes(false);
                  }}
                  placeholder="Search dishes, ingredients, categories…"
                  className="min-h-[56px] w-full rounded-2xl border border-[#e9dfd2] bg-[#fffcf8] py-4 pl-11 pr-4 text-sm text-espresso outline-none transition-all duration-200 placeholder:text-espresso/35 hover:border-[#cdb796] focus:border-[#b68c56] focus:bg-white focus:ring-[3px] focus:ring-[#b68c56]/10"
                />
              </label>

              <div
                className="mt-4 flex gap-2 overflow-x-auto pb-2"
                aria-label="Menu categories"
              >
                {categories.map((c) => (
                  <button
                    type="button"
                    key={c}
                    aria-pressed={category === c}
                    onClick={() => {
                      setCategory(c);
                      setShowAllDishes(false);
                    }}
                    className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-semibold tracking-[.025em] transition-all duration-200 ${
                      category === c
                        ? "border-[#b68c56] bg-[#211a16] text-[#e6c697]"
                        : "border-[#e9dfd2] bg-[#fffcf8] text-espresso/65 hover:border-[#b68c56] hover:text-espresso"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {visibleMenu.map((dish) => {
                  const count = quantities[dish.id] ?? 0;

                  return (
                    <article
                      key={dish.id}
                      className={`overflow-hidden rounded-[1.3rem] border bg-[#fffdfa] transition ${
                        count
                          ? "border-gold/70 shadow-[0_12px_30px_rgba(180,130,65,.09)]"
                          : "border-black/[.08]"
                      }`}
                    >
                      <div className="flex min-h-[155px] gap-3 p-3 sm:gap-4">
                        <div className="relative h-32 w-28 shrink-0 overflow-hidden rounded-xl bg-[#2b211a] sm:h-36 sm:w-36">
                          {dish.image ? (
                            <img
                              src={dish.image}
                              alt={dish.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#33251b] to-[#6c4b2e] text-gold">
                              <UtensilsCrossed size={30} />
                            </div>
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="text-[10px] uppercase tracking-[.14em] text-[#ad7b3c]">
                            {dish.category ||
                              "Chef's selection"}
                            {dish.foodType
                              ? ` · ${dish.foodType}`
                              : ""}
                          </span>

                          <h4 className="mt-2 font-serif text-lg leading-6 sm:text-xl">
                            {dish.name}
                          </h4>

                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-espresso/50">
                            {dish.description ||
                              "Prepared fresh for your table."}
                          </p>

                          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                            <b className="text-sm">
                              {money(dish.price)}
                            </b>

                            {count ? (
                              <div className="flex items-center gap-2 rounded-xl border border-gold/30 bg-white p-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    changeQuantity(
                                      dish.id,
                                      -1,
                                    )
                                  }
                                  className="grid h-8 w-8 place-items-center rounded-lg bg-ivory"
                                  aria-label={`Remove one ${dish.name}`}
                                >
                                  <Minus size={14} />
                                </button>

                                <input
                                  type="number"
                                  aria-label={`Quantity of ${dish.name}`}
                                  min={0}
                                  max={30}
                                  value={count}
                                  onChange={(e) =>
                                    setQuantity(
                                      dish.id,
                                      Number(
                                        e.target.value,
                                      ),
                                    )
                                  }
                                  className="w-9 bg-transparent text-center text-sm outline-none"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    changeQuantity(
                                      dish.id,
                                      1,
                                    )
                                  }
                                  disabled={count >= 30}
                                  className="grid h-8 w-8 place-items-center rounded-lg bg-espresso text-white disabled:opacity-30"
                                  aria-label={`Add one ${dish.name}`}
                                >
                                  <Plus size={14} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  changeQuantity(
                                    dish.id,
                                    1,
                                  )
                                }
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-espresso px-3 text-xs text-white"
                              >
                                <Plus size={14} />
                                Add
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}

                {!filteredMenu.length && (
                  <p className="col-span-full rounded-2xl bg-ivory p-8 text-center text-sm text-espresso/50">
                    No dishes match this search.
                  </p>
                )}
              </div>

              {!showAllDishes &&
                filteredMenu.length > 12 && (
                  <button
                    type="button"
                    onClick={() =>
                      setShowAllDishes(true)
                    }
                    className="mt-5 w-full rounded-xl border border-black/10 bg-ivory px-4 py-3 text-sm"
                  >
                    Show all {filteredMenu.length} dishes
                  </button>
                )}

              <div className="mt-6 rounded-2xl border border-gold/20 bg-[#faf5eb] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[.2em] text-gold">
                      Your pre-order
                    </p>
                    <h4 className="mt-1 font-serif text-xl">
                      {preorderItems.length
                        ? `${preorderItems.reduce(
                            (n, m) =>
                              n + m.quantity,
                            0,
                          )} dishes selected`
                        : "No dishes selected"}
                    </h4>
                  </div>

                  <b className="font-serif text-2xl">
                    {money(foodTotal)}
                  </b>
                </div>

                {preorderItems.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-gold/20 pt-4">
                    {preorderItems.map((m) => (
                      <div
                        key={m.menuId}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="min-w-0 flex-1">
                          {m.name}{" "}
                          <span className="text-espresso/40">
                            × {m.quantity}
                          </span>
                        </span>
                        <b>
                          {money(
                            m.price * m.quantity,
                          )}
                        </b>
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity(
                              m.menuId,
                              0,
                            )
                          }
                          aria-label={`Remove ${m.name}`}
                          className="p-1 text-espresso/40 hover:text-red-700"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {!preorderItems.length && (
                  <p className="mt-3 text-xs text-espresso/50">
                    Choose at least one dish, or switch
                    to Order at restaurant.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <section
        ref={reviewRef}
        className="grid scroll-mt-5 gap-5 lg:grid-cols-[minmax(0,1fr)_350px]"
      >
        <div className={card}>
          <div className="flex items-center gap-3">
            <span className="h-px w-7 bg-gold" />
            <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#a87942]">
              {settings?.preorderEnabled ? "04" : "03"} / THE FINAL DETAILS
            </p>
          </div>

          <h2 className="mt-5 font-serif text-[clamp(2rem,3vw,2.7rem)] leading-[1.12] tracking-[-.035em] text-espresso">
            The finishing <span className="italic text-[#a87942]">touches.</span>
          </h2>

          <p className="mt-3 max-w-md text-sm leading-7 text-espresso/60">
            Just a few details before your dining experience begins.
          </p>

          <div className="mt-8 space-y-6">
            <label className="block">
              <span className="block text-[11px] font-semibold uppercase tracking-[.17em] text-espresso/65">
                Your name
              </span>

              <span className="group mt-2 flex min-h-[58px] items-center gap-3 rounded-2xl border border-[#e9dfd2] bg-[#fffcf8] px-4 transition-all duration-200 focus-within:border-[#b68c56] focus-within:bg-white focus-within:ring-[3px] focus-within:ring-[#b68c56]/10">
                <UserRound
                  size={18}
                  strokeWidth={1.6}
                  className="shrink-0 text-[#b68c56]"
                  aria-hidden="true"
                />

                <input
                  type="text"
                  autoComplete="name"
                  maxLength={100}
                  value={guest}
                  onChange={(e) => setGuest(e.target.value)}
                  placeholder="Name for the reservation"
                  className="min-w-0 flex-1 bg-transparent py-4 text-sm font-medium tracking-[.01em] text-espresso outline-none placeholder:font-normal placeholder:text-espresso/35"
                />
              </span>
            </label>

            <label className="block">
              <span className="block text-[11px] font-semibold uppercase tracking-[.17em] text-espresso/65">
                Email address
              </span>

              <span className="group mt-2 flex min-h-[58px] items-center gap-3 rounded-2xl border border-[#e9dfd2] bg-[#fffcf8] px-4 transition-all duration-200 focus-within:border-[#b68c56] focus-within:bg-white focus-within:ring-[3px] focus-within:ring-[#b68c56]/10">
                <Mail
                  size={18}
                  strokeWidth={1.6}
                  className="shrink-0 text-[#b68c56]"
                  aria-hidden="true"
                />

                <input
                  type="email"
                  autoComplete="email"
                  maxLength={200}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-w-0 flex-1 bg-transparent py-4 text-sm font-medium tracking-[.01em] text-espresso outline-none placeholder:font-normal placeholder:text-espresso/35"
                />
              </span>
            </label>

            <label className="block">
              <span className="block text-[11px] font-semibold uppercase tracking-[.17em] text-espresso/65">
                Phone number
              </span>

              <span className="group mt-2 flex min-h-[58px] items-center gap-3 rounded-2xl border border-[#e9dfd2] bg-[#fffcf8] px-4 transition-all duration-200 focus-within:border-[#b68c56] focus-within:bg-white focus-within:ring-[3px] focus-within:ring-[#b68c56]/10">
                <Phone
                  size={18}
                  strokeWidth={1.6}
                  className="shrink-0 text-[#b68c56]"
                  aria-hidden="true"
                />

                <input
                  type="tel"
                  autoComplete="tel"
                  maxLength={25}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Your contact number"
                  className="min-w-0 flex-1 bg-transparent py-4 text-sm font-medium tracking-[.01em] text-espresso outline-none placeholder:font-normal placeholder:text-espresso/35"
                />
              </span>
            </label>
          </div>

          <div className="mt-8 flex items-start gap-3 border-t border-[#e9dfd2]/70 pt-5">
            <CheckCircle2
              size={17}
              strokeWidth={1.6}
              className="mt-0.5 shrink-0 text-[#b68c56]"
              aria-hidden="true"
            />
            <p className="text-xs leading-6 text-espresso/50">
              We'll use these details only for your reservation
              confirmation and important booking updates.
            </p>
          </div>
        </div>

        <aside className="min-w-0 self-start rounded-[1.5rem] bg-[#1c1714] p-5 text-white shadow-[0_18px_50px_rgba(25,16,9,.12)] sm:p-7 lg:sticky lg:top-6 lg:rounded-[2rem]">
          <p className="text-[10px] uppercase tracking-[.25em] text-gold">
            Your reservation
          </p>

          <h3 className="mt-3 font-serif text-[clamp(1.9rem,3vw,2.35rem)] leading-tight tracking-[-.035em] text-white">
            Your evening, arranged.
          </h3>

          <div className="mt-5 space-y-3 text-sm text-white/65">
            <p className="flex items-start gap-3">
              <CalendarDays
                size={16}
                className="mt-0.5 shrink-0 text-gold"
              />
              {date || "Select a date"} ·{" "}
              {time || "Choose time"} ·{" "}
              {duration} minutes
            </p>

            <p className="flex items-start gap-3">
              <Users
                size={16}
                className="mt-0.5 shrink-0 text-gold"
              />
              {guests} guests ·{" "}
              {selectedTables
                .map((t) => t.name)
                .join(", ") || "Select tables"}
            </p>
          </div>

          <div className="mt-6 space-y-3 border-y border-white/15 py-5 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-white/55">
                Table fees
              </span>
              <b>{money(baseFee)}</b>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-white/55">
                Extra time
              </span>
              <b>{money(extraFee)}</b>
            </div>

            {foodMode === "preorder" && (
              <div className="flex justify-between gap-3">
                <span className="text-white/55">
                  Food pre-order
                </span>
                <b>{money(foodTotal)}</b>
              </div>
            )}

            <div className="flex justify-between gap-3 border-t border-white/15 pt-4">
              <b>Pay online now</b>
              <b className="text-gold">
                {money(payNow)}
              </b>
            </div>
          </div>

          <p className="mt-4 text-xs leading-5 text-white/50">
            {foodMode === "preorder" &&
            settings?.preorderPayment === "restaurant"
              ? "Food is paid at the restaurant. "
              : ""}
            Availability and final pricing are rechecked
            by the server. Reservation is subject
            to confirmation.
          </p>

          <button
            type="button"
            disabled={
              !canSubmit ||
              saving ||
              paymentPending
            }
            onClick={() => void submit()}
            className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#d8b580] px-5 py-4 text-xs font-bold uppercase tracking-[.12em] text-[#211a16] shadow-[0_10px_24px_rgba(216,181,128,.12)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#e6c697] hover:shadow-[0_14px_28px_rgba(216,181,128,.18)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8b580] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none"
          >
            <CreditCard size={17} />
            {saving
              ? "Processing…"
              : payNow > 0
                ? "Continue to secure checkout"
                : "Submit reservation"}
          </button>

          {!canSubmit && (
            <p
              role="status"
              className="mt-3 text-xs leading-5 text-white/55"
            >
              {!time
                ? "Choose an available date and time."
                : !availabilityReady
                  ? "Waiting for live availability."
                  : !selectedTables.length
                    ? "Select at least one available table."
                    : selectedUnavailable
                      ? "Remove a table that is no longer available."
                      : remainingSeats > 0
                        ? `Select ${remainingSeats} more seats to fit your party.`
                        : foodMode === "preorder" &&
                            !preorderItems.length
                          ? "Add food or select Order at restaurant."
                          : !contactValid
                            ? "Enter a valid name, email and phone number."
                            : "Please review your booking details."}
            </p>
          )}
        </aside>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-gold/20 bg-[#171310] px-4 py-3 text-white shadow-[0_-12px_30px_rgba(0,0,0,.16)] lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-[11px] text-white/55">
            {selectedTables.length} tables · {capacity} seats
          </p>
          <p className="font-serif text-lg text-gold">
            {money(tableFee + foodTotal)}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            reviewRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            })
          }
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-gold px-4 py-3 text-xs font-semibold text-espresso"
        >
          Review booking
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
