"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Search,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import type {
  FoodMode,
  MenuRecord,
  RestaurantSettings,
  SpaceRecord,
  TableRecord,
} from "@/types/domain";

const money = (value: number) =>
  `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const durationLabel = (minutes: number) =>
  minutes % 60 === 0
    ? `${minutes / 60} hours`
    : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

const input =
  "mt-2.5 block min-h-[58px] w-full min-w-0 rounded-2xl border border-[#e9dfd2] bg-[#fffcf8] px-4 py-4 text-sm font-medium tracking-[.01em] text-espresso shadow-[0_2px_8px_rgba(33,26,22,.025)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-espresso/35 hover:border-[#cdb796] focus:border-[#b68c56] focus:bg-white focus:ring-[3px] focus:ring-[#b68c56]/10 disabled:cursor-not-allowed disabled:opacity-50";

const label =
  "block text-[11px] font-semibold uppercase tracking-[.17em] text-espresso/65";

function todayIn(timezone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  );

  return `${parts.year}-${parts.month}-${parts.day}`;
}

export default function FloorEventBooking() {
  const [spaces, setSpaces] = useState<SpaceRecord[]>([]);
  const [tables, setTables] = useState<TableRecord[]>([]);
  const [menu, setMenu] = useState<MenuRecord[]>([]);
  const [settings, setSettings] =
    useState<RestaurantSettings | null>(null);

  const [spaceId, setSpaceId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [duration, setDuration] = useState(120);
  const [custom, setCustom] = useState(false);
  const [guests, setGuests] = useState(2);

  const [foodMode, setFoodMode] =
    useState<FoodMode>("restaurant");
  const [quantities, setQuantities] =
    useState<Record<number, number>>({});
  const [foodSearch, setFoodSearch] = useState("");
  const [servingTime, setServingTime] = useState("");
  const [cateringNotes, setCateringNotes] = useState("");

  const [guest, setGuest] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [available, setAvailable] =
    useState<boolean | null>(null);
  const [availabilityError, setAvailabilityError] =
    useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [success, setSuccess] = useState<{
    id: string;
    totalEstimate: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/public", { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json();

        if (!response.ok) {
          throw new Error(
            json.error || "Could not load restaurant data.",
          );
        }

        return json.data;
      })
      .then((data) => {
        if (cancelled) return;

        const activeSpaces = (
          data.spaces as SpaceRecord[]
        ).filter(
          (space) =>
            space.active &&
            space.floorBookingEnabled === true,
        );

        setSpaces(activeSpaces);
        setTables(data.tables ?? []);
        setMenu(data.menu ?? []);
        setSettings(data.settings);

        setDate(
          todayIn(
            data.settings?.timezone || "Asia/Kolkata",
          ),
        );

        setSpaceId(activeSpaces[0]?.id ?? "");
        setDuration(
          activeSpaces[0]?.floorBookingIncludedMinutes ??
            120,
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setError(
            error instanceof Error
              ? error.message
              : "Unable to load spaces.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const space = spaces.find(
    (item) => item.id === spaceId,
  );

  const capacity = useMemo(
    () =>
      tables
        .filter(
          (table) =>
            table.spaceId === spaceId &&
            table.active &&
            table.x != null &&
            table.y != null,
        )
        .reduce(
          (total, table) =>
            total + table.capacity,
          0,
        ),
    [tables, spaceId],
  );

  const included =
    space?.floorBookingIncludedMinutes ?? 120;

  const durations = [
    ...new Set([included, 240, 480]),
  ]
    .filter(
      (value) =>
        value >= included && value <= 720,
    )
    .sort((a, b) => a - b);

  const spaceFee = useMemo(() => {
    if (!space) return 0;

    const extraBlocks = Math.ceil(
      Math.max(0, duration - included) / 30,
    );

    return Math.round(
      ((space.floorBookingBaseFee ?? 0) +
        (extraBlocks *
          (space.floorBookingExtraHourFee ?? 0)) /
          2) *
        100,
    ) / 100;
  }, [space, duration, included]);

  const foodItems = useMemo(
    () =>
      menu
        .filter(
          (item) =>
            (quantities[item.id] ?? 0) > 0,
        )
        .map((item) => ({
          menuId: item.id,
          name: item.name,
          quantity: quantities[item.id],
          unitPrice: item.price,
        })),
    [menu, quantities],
  );

  const foodTotal =
    foodMode === "preorder"
      ? foodItems.reduce(
          (total, item) =>
            total +
            item.quantity * item.unitPrice,
          0,
        )
      : 0;

  const filteredMenu = menu
    .filter(
      (item) =>
        item.available &&
        `${item.name} ${item.category}`
          .toLowerCase()
          .includes(foodSearch.toLowerCase()),
    )
    .slice(0, 50);

  useEffect(() => {
    if (
      !space ||
      !date ||
      !time ||
      !duration ||
      !guests
    ) {
      setAvailable(null);
      return;
    }

    const controller = new AbortController();

    setAvailable(null);
    setAvailabilityError("");

    const params = new URLSearchParams({
      spaceId,
      date,
      time,
      durationMinutes: String(duration),
      guests: String(guests),
    });

    fetch(
      `/api/floor-events/availability?${params}`,
      {
        signal: controller.signal,
        cache: "no-store",
      },
    )
      .then(async (response) => {
        const json = await response.json();

        if (!response.ok) {
          throw new Error(
            json.error || "Availability check failed.",
          );
        }

        return json.data;
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setAvailable(Boolean(data.available));
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setAvailable(false);
          setAvailabilityError(
            error instanceof Error
              ? error.message
              : "Availability unavailable.",
          );
        }
      });

    return () => controller.abort();
  }, [spaceId, date, time, duration, guests, space]);

  function selectSpace(next: SpaceRecord) {
    setSpaceId(next.id);
    setDuration(
      next.floorBookingIncludedMinutes ?? 120,
    );
    setCustom(false);
    setAvailable(null);
    setError("");
  }

  async function submit() {
    if (
      saving ||
      !space ||
      available !== true
    ) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        "/api/floor-events",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            spaceId,
            date,
            time,
            durationMinutes: duration,
            guests,
            guest,
            email,
            phone,
            foodMode,
            servingTime,
            cateringNotes,
            preorderItems:
              foodMode === "preorder"
                ? foodItems.map(
                    ({ menuId, quantity }) => ({
                      menuId,
                      quantity,
                    }),
                  )
                : [],
          }),
        },
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          json.error || "Request could not be submitted.",
        );
      }

      setSuccess(json.data);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-[2rem] bg-white p-10 text-center text-espresso/50">
        Loading private-event spaces…
      </div>
    );
  }

  if (success) {
    return (
      <div className="mx-auto max-w-3xl rounded-[2rem] border border-gold/25 bg-white p-8 md:p-12">
        <CheckCircle2
          size={42}
          className="text-gold"
        />

        <p className="mt-6 text-xs uppercase tracking-[.25em] text-gold">
          Request submitted
        </p>

        <h2 className="mt-3 font-serif text-4xl">
          Your private event awaits approval.
        </h2>

        <p className="mt-4 text-sm leading-7 text-espresso/60">
          Reference: <b>{success.id}</b>.
          The restaurant will review the space
          and food requirements. No payment
          has been collected.
        </p>

        <p className="mt-4 text-sm">
          Estimated amount:{" "}
          <b>{money(success.totalEstimate)}</b>
        </p>

        <button
          onClick={() => window.location.reload()}
          className="mt-8 cursor-pointer rounded-xl bg-espresso px-6 py-3 text-sm text-white"
        >
          Make another request
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 [&_button:not(:disabled)]:cursor-pointer [&_button:disabled]:cursor-not-allowed">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <section className="rounded-[2rem] border border-black/[.07] bg-white p-6 shadow-[0_14px_45px_rgba(30,20,12,.035)] md:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#a87942]">
          01 / YOUR PRIVATE SPACE
        </p>

        <h2 className="mt-2 font-serif text-3xl">
          A space to call your own.
        </h2>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {spaces.map((item) => {
            const seats = tables
              .filter(
                (table) =>
                  table.spaceId === item.id &&
                  table.active &&
                  table.x != null &&
                  table.y != null,
              )
              .reduce(
                (total, table) =>
                  total + table.capacity,
                0,
              );

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSpace(item)}
                className={`group rounded-[1.4rem] border p-5 text-left transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b68c56] ${
                  item.id === spaceId
                    ? "border-[#b68c56] bg-[#fff8ed] shadow-[0_12px_28px_rgba(180,130,65,.09)] ring-1 ring-[#b68c56]/20"
                    : "border-[#e9dfd2] bg-[#fffcf8] hover:-translate-y-0.5 hover:border-[#b68c56]/60 hover:shadow-[0_12px_28px_rgba(33,26,22,.06)]"
                }`}
              >
                <p className="font-serif text-[1.65rem] leading-tight tracking-[-.025em] text-espresso">
                  {item.name}
                </p>

                <p className="mt-3 text-xs leading-6 text-espresso/55">
                  {seats} guests · {item.length} ×{" "}
                  {item.width} {item.unit}
                </p>

                <p className="mt-5 text-sm font-semibold tracking-[.015em] text-[#a87942]">
                  From{" "}
                  {money(
                    item.floorBookingBaseFee ?? 0,
                  )}
                </p>
              </button>
            );
          })}

          {!spaces.length && (
            <p className="text-sm text-espresso/50">
              No private-event spaces are configured.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-[2rem] border border-black/[.07] bg-white p-6 shadow-[0_14px_45px_rgba(30,20,12,.035)] md:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#a87942]">
          02 / PLAN YOUR OCCASION
        </p>

        <h2 className="mt-2 font-serif text-3xl">
          Make time for your occasion.
        </h2>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <label className={label}>
            <CalendarDays
              size={14}
              className="mb-2 inline"
            />
            {" "}Date

            <input
              className={input}
              type="date"
              value={date}
              min={
                settings
                  ? todayIn(settings.timezone)
                  : undefined
              }
              onChange={(event) =>
                setDate(event.target.value)
              }
            />
          </label>

          <label className={label}>
            <Clock3
              size={14}
              className="mb-2 inline"
            />
            {" "}Start time

            <input
              className={input}
              type="time"
              step={
                (settings?.bookingInterval ?? 30) *
                60
              }
              value={time}
              onChange={(event) =>
                setTime(event.target.value)
              }
            />
          </label>

          <label className={label}>
            <Users
              size={14}
              className="mb-2 inline"
            />
            {" "}Guests (max {capacity})

            <input
              className={input}
              type="number"
              min={1}
              max={Math.max(1, capacity)}
              value={guests}
              onChange={(event) =>
                setGuests(
                  Number(event.target.value),
                )
              }
            />
          </label>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {durations.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setDuration(value);
                setCustom(false);
              }}
              className={`rounded-2xl border px-4 py-4 text-left transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b68c56] ${
                duration === value && !custom
                  ? "border-[#b68c56] bg-[#fff8ed] shadow-[0_8px_22px_rgba(180,130,65,.08)] ring-1 ring-[#b68c56]/20"
                  : "border-[#e9dfd2] bg-[#fffcf8] hover:border-[#b68c56]/60 hover:bg-[#fff9f0]"
              }`}
            >
              <b className="text-sm">
                {value === included
                  ? "Standard event"
                  : value === 240
                    ? "Half day"
                    : value === 480
                      ? "Full day"
                      : "Extended event"}
              </b>

              <p className="mt-1 text-xs text-espresso/50">
                {durationLabel(value)}
              </p>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setCustom(true)}
            className={`rounded-2xl border px-4 py-4 text-left transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b68c56] ${
              custom
                ? "border-[#b68c56] bg-[#fff8ed] shadow-[0_8px_22px_rgba(180,130,65,.08)] ring-1 ring-[#b68c56]/20"
                : "border-[#e9dfd2] bg-[#fffcf8] hover:border-[#b68c56]/60 hover:bg-[#fff9f0]"
            }`}
          >
            <b className="text-sm">
              Custom duration
            </b>

            <p className="mt-1 text-xs text-espresso/50">
              30-minute increments
            </p>
          </button>
        </div>

        {custom && (
          <label
            className={`${label} mt-4 block max-w-xs`}
          >
            Custom duration (minutes)

            <input
              type="number"
              className={input}
              min={included}
              max={720}
              step={30}
              value={duration}
              onChange={(event) =>
                setDuration(
                  Number(event.target.value),
                )
              }
            />
          </label>
        )}

        <p
          className={`mt-5 rounded-2xl border border-black/[.05] px-4 py-4 text-sm font-medium leading-6 ${
            available === true
              ? "bg-green-50 text-green-800"
              : available === false
                ? "bg-red-50 text-red-700"
                : "bg-ivory text-espresso/60"
          }`}
        >
          {available === true
            ? "Available for your requested time range."
            : available === false
              ? availabilityError ||
                "This space conflicts with another reservation."
              : "Checking full-duration availability…"}
        </p>
      </section>

      <section className="rounded-[2rem] border border-black/[.07] bg-white p-6 shadow-[0_14px_45px_rgba(30,20,12,.035)] md:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#a87942]">
          03 / THE DINING EXPERIENCE
        </p>

        <h2 className="mt-2 font-serif text-3xl">
          An occasion worth savouring.
        </h2>

        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {(
            [
              [
                "restaurant",
                "Explore the menu on arrival",
                "Choose your dishes when you arrive.",
              ],
              [
                "preorder",
                "Pre-order your favourites",
                "Have your chosen dishes prepared in advance.",
              ],
              [
                "catering",
                "Tailored event catering",
                "Plan a menu designed for your gathering.",
              ],
            ] as const
          )
            .filter(
              ([key]) =>
                key !== "preorder" ||
                settings?.preorderEnabled,
            )
            .map(([key, title, subtitle]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFoodMode(key)}
                className={`rounded-[1.4rem] border p-5 text-left transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b68c56] ${
                  foodMode === key
                    ? "border-[#b68c56] bg-[#fff8ed] shadow-[0_8px_22px_rgba(180,130,65,.08)] ring-1 ring-[#b68c56]/20"
                    : "border-[#e9dfd2] bg-[#fffcf8] hover:border-[#b68c56]/60 hover:bg-[#fff9f0]"
                }`}
              >
                <UtensilsCrossed
                  size={19}
                  className="text-gold"
                />

                <b className="mt-3 block text-sm">
                  {title}
                </b>

                <p className="mt-1 text-xs text-espresso/50">
                  {subtitle}
                </p>
              </button>
            ))}
        </div>

        {foodMode === "preorder" && (
          <div className="mt-6 rounded-2xl bg-ivory p-5">
            <label className={label}>
              Find dishes

              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-5 text-espresso/40"
                />

                <input
                  className={`${input} pl-10`}
                  value={foodSearch}
                  onChange={(event) =>
                    setFoodSearch(
                      event.target.value,
                    )
                  }
                  placeholder="Search the menu"
                />
              </div>
            </label>

            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
              {filteredMenu.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white p-3"
                >
                  <div>
                    <b className="text-sm">
                      {item.name}
                    </b>

                    <p className="text-xs text-espresso/50">
                      {money(item.price)} each
                    </p>
                  </div>

                  <input
                    aria-label={`Quantity of ${item.name}`}
                    className="w-24 rounded-xl border border-[#e9dfd2] bg-[#fffcf8] p-2.5 text-center text-sm font-semibold text-espresso outline-none transition-all focus:border-[#b68c56] focus:ring-2 focus:ring-[#b68c56]/10"
                    type="number"
                    min={0}
                    max={500}
                    value={
                      quantities[item.id] ?? 0
                    }
                    onChange={(event) =>
                      setQuantities(
                        (previous) => ({
                          ...previous,
                          [item.id]: Math.max(
                            0,
                            Math.min(
                              500,
                              Number(
                                event.target.value,
                              ),
                            ),
                          ),
                        }),
                      )
                    }
                  />
                </div>
              ))}
            </div>

            <p className="mt-3 text-sm text-espresso/65">
              Food estimate:{" "}
              <b>{money(foodTotal)}</b>
            </p>
          </div>
        )}

        {foodMode === "catering" && (
          <label className={`${label} mt-6 block`}>
            Catering requirements

            <textarea
              className={`${input} min-h-32`}
              maxLength={1000}
              value={cateringNotes}
              onChange={(event) =>
                setCateringNotes(
                  event.target.value,
                )
              }
              placeholder="Example: 60 vegetarian lunches, buffet service, allergies, and special requirements."
            />
          </label>
        )}

        {foodMode !== "restaurant" && (
          <label
            className={`${label} mt-5 block max-w-xs`}
          >
            Preferred serving time

            <input
              className={input}
              type="time"
              value={servingTime}
              onChange={(event) =>
                setServingTime(
                  event.target.value,
                )
              }
            />
          </label>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_330px]">
        <div className="rounded-[2rem] border border-black/[.07] bg-white p-6 shadow-[0_14px_45px_rgba(30,20,12,.035)] md:p-8">
          <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#a87942]">
            04 / THE FINAL DETAILS
          </p>

          <h2 className="mt-2 font-serif text-3xl">
            The finishing touches.
          </h2>

          <div className="mt-6 space-y-4">
            <label className={label}>
              Your name
              <input
                className={input}
                type="text"
                autoComplete="name"
                placeholder="Name for the reservation"
                value={guest}
                maxLength={100}
                onChange={(event) =>
                  setGuest(event.target.value)
                }
              />
            </label>

            <label className={label}>
              Email address
              <input
                className={input}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                maxLength={200}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
              />
            </label>

            <label className={label}>
              Phone number
              <input
                className={input}
                type="tel"
                autoComplete="tel"
                placeholder="Your contact number"
                value={phone}
                maxLength={25}
                onChange={(event) =>
                  setPhone(event.target.value)
                }
              />
            </label>
          </div>
        </div>

        <aside className="self-start rounded-[2rem] bg-espresso p-7 text-white lg:sticky lg:top-6">
          <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-[#a87942]">
            YOUR OCCASION
          </p>

          <h3 className="mt-3 font-serif text-[clamp(1.9rem,3vw,2.35rem)] leading-tight tracking-[-.035em] text-white">
            Your occasion, arranged.
          </h3>

          <p className="mt-5 text-sm text-white/65">
            {space?.name ?? "Select a space"}
            {" · "}
            {date} at {time}
          </p>

          <p className="mt-2 text-sm text-white/65">
            {guests} guests ·{" "}
            {durationLabel(duration)}
          </p>

          <div className="my-5 border-t border-white/15" />

          <div className="flex justify-between text-sm">
            <span className="text-white/60">
              Space fee
            </span>
            <b>{money(spaceFee)}</b>
          </div>

          {foodMode === "preorder" && (
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-white/60">
                Food estimate
              </span>
              <b>{money(foodTotal)}</b>
            </div>
          )}

          <div className="mt-5 flex justify-between border-t border-white/15 pt-5">
            <b>Your estimated total</b>
            <b className="font-serif text-xl text-[#e6c697]">
              {money(spaceFee + foodTotal)}
            </b>
          </div>

          <p className="mt-3 text-xs leading-5 text-white/45">
            Subject to Admin approval. Catering
            requires a separate quotation. No
            online payment is collected here.
          </p>

          <button
            type="button"
            disabled={
              saving ||
              available !== true ||
              !space ||
              guest.trim().length < 2 ||
              !email.includes("@") ||
              phone.trim().length < 7 ||
              (foodMode === "preorder" &&
                foodItems.length === 0) ||
              (foodMode === "catering" &&
                cateringNotes.trim().length < 10)
            }
            onClick={() => void submit()}
            className="mt-6 flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-[#d8b580] px-5 py-4 text-xs font-bold uppercase tracking-[.12em] text-[#211a16] shadow-[0_10px_24px_rgba(216,181,128,.12)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#e6c697] hover:shadow-[0_14px_28px_rgba(216,181,128,.18)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8b580] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none"
          >
            {saving
              ? "Submitting…"
              : "Submit for approval"}
          </button>
        </aside>
      </section>
    </div>
  );
}