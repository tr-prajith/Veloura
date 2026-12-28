
"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  RestaurantSettings,
  SpecialDate,
  SpaceRecord,
} from "@/types/domain";

export default function Page() {
  const [settings, setSettings] =
    useState<RestaurantSettings | null>(null);
  const [spaces, setSpaces] = useState<SpaceRecord[]>([]);
  const [floorSaving, setFloorSaving] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/spaces")
      .then(async (response) => {
        const json = await response.json();

        if (!response.ok) {
          throw new Error(
            json.error || "Could not load dining spaces."
          );
        }

        setSpaces(
          Array.isArray(json.data) ? json.data : []
        );
      })
      .catch((e) =>
        setError(
          e instanceof Error
            ? e.message
            : "Could not load dining spaces."
        )
      );

    fetch("/api/settings")
      .then(async (response) => {
        const json = await response
          .json()
          .catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            json.error || "Unable to load settings."
          );
        }

        setSettings(json.data);
      })
      .catch((e) =>
        setError(
          e instanceof Error
            ? e.message
            : "Unable to load settings."
        )
      );
  }, []);

  if (!settings) {
    return (
      <div className="rounded-[2rem] border border-black/10 bg-white p-8">
        <p className="text-sm text-black/55">
          {error || "Loading settings…"}
        </p>
      </div>
    );
  }

  const patchDay = (
    day: string,
    patch: Partial<{
      closed: boolean;
      open: string;
      close: string;
    }>
  ) =>
    setSettings({
      ...settings,
      openingHours: {
        ...settings.openingHours,
        [day]: {
          ...settings.openingHours[day],
          ...patch,
        },
      },
    });

  async function save() {
    if (saving) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(settings),
      });

      const json = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          json.error || "Settings could not be saved."
        );
      }

      setSettings(json.data);
      setNotice("Settings saved successfully.");

      window.setTimeout(() => setNotice(""), 3000);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Settings could not be saved."
      );
    } finally {
      setSaving(false);
    }
  }

  function updateSpace(
    id: string,
    patch: Partial<SpaceRecord>
  ) {
    setSpaces((current) =>
      current.map((space) =>
        space.id === id
          ? { ...space, ...patch }
          : space
      )
    );
  }

  async function saveFloor(space: SpaceRecord) {
    if (floorSaving) return;

    setFloorSaving(space.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/spaces/${encodeURIComponent(space.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(space),
        }
      );

      const json = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          json.error || "Floor settings could not be saved."
        );
      }

      updateSpace(space.id, json.data);
      setNotice(
        `${space.name} floor booking settings saved.`
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Floor settings could not be saved."
      );
    } finally {
      setFloorSaving("");
    }
  }

  function changeBaseDuration(value: number) {
    const extraCount = Math.max(
      0,
      (settings?.durationOptionsMinutes?.length ?? 4) - 1
    );

    const options = Array.from(
      { length: extraCount + 1 },
      (_, index) => value + index * 30
    ).filter((duration) => duration <= 1440);

    setSettings((current) =>
      current
        ? {
            ...current,
            reservationDurationMinutes: value,
            durationOptionsMinutes: options,
          }
        : current
    );
  }

  function changeExtraOptions(count: number) {
    const extra = Math.max(
      0,
      Math.min(19, Math.floor(count))
    );

    setSettings((current) =>
      current
        ? {
            ...current,
            durationOptionsMinutes: Array.from(
              { length: extra + 1 },
              (_, index) =>
                current.reservationDurationMinutes +
                index * 30
            ).filter((duration) => duration <= 1440),
          }
        : current
    );
  }

  function addSpecial() {
    const date: SpecialDate = {
      id: `date-${Date.now()}`,
      date: "",
      closed: true,
      note: "",
    };

    setSettings((current) =>
      current
        ? {
            ...current,
            specialDates: [
              ...(current.specialDates ?? []),
              date,
            ],
          }
        : current
    );
  }

  return (
    <div className="pb-12">
      <p className="text-xs uppercase tracking-[.25em] text-gold">
        Restaurant settings
      </p>

      <h1 className="mt-2 font-serif text-4xl">
        Booking rules & opening hours
      </h1>

      <p className="mt-3 max-w-2xl text-sm leading-6 text-black/50">
        Configure the rules customers actually use when
        choosing dates, times and tables.
      </p>

      {(notice || error) && (
        <div
          className={`fixed right-6 top-24 z-50 max-w-sm rounded-2xl border bg-white px-5 py-4 text-sm shadow-2xl ${
            error
              ? "border-red-200 text-red-700"
              : "border-gold/30"
          }`}
        >
          {error || notice}
        </div>
      )}

      <div className="mt-8 space-y-6">
        <section className="rounded-[2rem] border border-black/10 bg-white p-7">
          <p className="text-[10px] uppercase tracking-[.25em] text-gold">
            Restaurant identity
          </p>
          <h2 className="mt-2 font-serif text-3xl">
            Guest-facing details
          </h2>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="text-sm">
              Restaurant name
              <input
                value={settings.restaurantName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    restaurantName: e.target.value,
                  })
                }
                className="control mt-2"
              />
            </label>

            <label className="text-sm">
              Restaurant address
              <input
                value={settings.restaurantAddress || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    restaurantAddress: e.target.value,
                  })
                }
                className="control mt-2"
              />
            </label>

            <label className="text-sm">
              Timezone
              <input
                value={settings.timezone}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    timezone: e.target.value,
                  })
                }
                className="control mt-2"
                placeholder="Asia/Kolkata"
              />
            </label>

            <label className="text-sm">
              Reservation contact email
              <input
                type="email"
                value={settings.contactEmail}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contactEmail: e.target.value,
                  })
                }
                className="control mt-2"
              />
            </label>

            <label className="text-sm">
              Reservation contact phone
              <input
                value={settings.contactPhone}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    contactPhone: e.target.value,
                  })
                }
                className="control mt-2"
              />
            </label>
          </div>
        </section>

        <section className="rounded-[2rem] border border-black/10 bg-white p-7">
          <label className="flex items-center justify-between border-b pb-5">
            <span>
              <b>Open 24 × 7</b>
              <small className="mt-1 block text-black/45">
                Overrides normal weekly opening hours.
              </small>
            </span>

            <input
              type="checkbox"
              checked={settings.is24Hours}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  is24Hours: e.target.checked,
                })
              }
            />
          </label>

          <div className="mt-6 grid gap-4 md:grid-cols-4">
            <Num
              label="Booking interval"
              value={settings.bookingInterval}
              min={1}
              onChange={(value) =>
                setSettings({
                  ...settings,
                  bookingInterval: value,
                })
              }
            />

            <Num
              label="Reservation duration"
              value={settings.reservationDurationMinutes}
              min={1}
              onChange={changeBaseDuration}
            />

            <Num
              label="Minimum notice"
              value={settings.minimumNoticeMinutes}
              min={0}
              onChange={(value) =>
                setSettings({
                  ...settings,
                  minimumNoticeMinutes: value,
                })
              }
            />

            <Num
              label="Advance booking days"
              value={settings.advanceBookingDays}
              min={0}
              suffix="days"
              onChange={(value) =>
                setSettings({
                  ...settings,
                  advanceBookingDays: value,
                })
              }
            />
          </div>

          <div className="mt-5 grid gap-4 rounded-2xl bg-ivory p-5 md:grid-cols-3">
            <Num
              label="Extra 30-minute choices"
              value={Math.max(
                0,
                (settings.durationOptionsMinutes?.length ??
                  4) - 1
              )}
              min={0}
              suffix="options"
              onChange={changeExtraOptions}
            />

            <Num
              label="Extra fee per 30 minutes"
              value={
                settings.extraTimePercentPer30Minutes ?? 0
              }
              min={0}
              suffix="% of each table fee"
              onChange={(value) =>
                setSettings({
                  ...settings,
                  extraTimePercentPer30Minutes: value,
                })
              }
            />

            <Num
              label="Maximum tables per booking"
              value={
                settings.maxTablesPerReservation ?? 6
              }
              min={1}
              suffix="tables"
              onChange={(value) =>
                setSettings({
                  ...settings,
                  maxTablesPerReservation: value,
                })
              }
            />

            <p className="text-xs text-black/50 md:col-span-3">
              Available durations:{" "}
              {(
                settings.durationOptionsMinutes ?? [
                  settings.reservationDurationMinutes,
                ]
              ).join(", ")}{" "}
              minutes. Extra-time charges are calculated
              separately for every selected table.
            </p>
          </div>

          {!settings.is24Hours && (
            <div className="mt-7 space-y-3">
              {Object.entries(settings.openingHours).map(
                ([day, hours]) => (
                  <div
                    key={day}
                    className="grid gap-3 rounded-xl bg-ivory p-4 md:grid-cols-[1fr_100px_1fr_1fr] md:items-center"
                  >
                    <b className="capitalize">{day}</b>

                    <label className="text-xs">
                      <input
                        type="checkbox"
                        checked={hours.closed}
                        onChange={(e) =>
                          patchDay(day, {
                            closed: e.target.checked,
                          })
                        }
                      />{" "}
                      Closed
                    </label>

                    <input
                      type="time"
                      disabled={hours.closed}
                      value={hours.open}
                      onChange={(e) =>
                        patchDay(day, {
                          open: e.target.value,
                        })
                      }
                      className="control"
                    />

                    <input
                      type="time"
                      disabled={hours.closed}
                      value={hours.close}
                      onChange={(e) =>
                        patchDay(day, {
                          close: e.target.value,
                        })
                      }
                      className="control"
                    />
                  </div>
                )
              )}
            </div>
          )}
        </section>

        <section className="rounded-[2rem] border border-black/10 bg-white p-7">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[.25em] text-gold">
                Exceptions
              </p>
              <h2 className="mt-2 font-serif text-3xl">
                Special dates
              </h2>
              <p className="mt-2 text-sm text-black/45">
                Close a holiday or give one date different
                opening hours.
              </p>
            </div>

            <button
              type="button"
              onClick={addSpecial}
              className="flex gap-2 rounded-xl border px-4 py-3 text-xs transition hover:border-gold hover:text-gold"
            >
              <Plus size={14} /> Add date
            </button>
          </div>

          <div className="mt-6 space-y-3">
            {(settings.specialDates ?? []).map(
              (date, index) => (
                <div
                  key={date.id}
                  className="grid gap-3 rounded-2xl bg-ivory p-4 md:grid-cols-[1fr_110px_1fr_1fr_1.4fr_auto]"
                >
                  <input
                    type="date"
                    value={date.date}
                    onChange={(e) => {
                      const next = [
                        ...settings.specialDates,
                      ];
                      next[index] = {
                        ...date,
                        date: e.target.value,
                      };
                      setSettings({
                        ...settings,
                        specialDates: next,
                      });
                    }}
                    className="control"
                  />

                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={date.closed}
                      onChange={(e) => {
                        const next = [
                          ...settings.specialDates,
                        ];
                        next[index] = {
                          ...date,
                          closed: e.target.checked,
                        };
                        setSettings({
                          ...settings,
                          specialDates: next,
                        });
                      }}
                    />
                    Closed
                  </label>

                  <input
                    type="time"
                    disabled={date.closed}
                    value={date.open ?? "11:00"}
                    onChange={(e) => {
                      const next = [
                        ...settings.specialDates,
                      ];
                      next[index] = {
                        ...date,
                        open: e.target.value,
                      };
                      setSettings({
                        ...settings,
                        specialDates: next,
                      });
                    }}
                    className="control"
                  />

                  <input
                    type="time"
                    disabled={date.closed}
                    value={date.close ?? "23:00"}
                    onChange={(e) => {
                      const next = [
                        ...settings.specialDates,
                      ];
                      next[index] = {
                        ...date,
                        close: e.target.value,
                      };
                      setSettings({
                        ...settings,
                        specialDates: next,
                      });
                    }}
                    className="control"
                  />

                  <input
                    value={date.note ?? ""}
                    onChange={(e) => {
                      const next = [
                        ...settings.specialDates,
                      ];
                      next[index] = {
                        ...date,
                        note: e.target.value,
                      };
                      setSettings({
                        ...settings,
                        specialDates: next,
                      });
                    }}
                    placeholder="Holiday / private event"
                    className="control"
                  />

                  <button
                    type="button"
                    aria-label="Remove special date"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        specialDates:
                          settings.specialDates.filter(
                            (item) =>
                              item.id !== date.id
                          ),
                      })
                    }
                    className="p-3 text-red-700 transition hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )
            )}

            {!settings.specialDates?.length && (
              <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-black/35">
                No special closures configured.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[2rem] border border-black/10 bg-white p-7">
          <p className="text-[10px] uppercase tracking-[.25em] text-gold">
            Private events
          </p>
          <h2 className="mt-2 font-serif text-3xl">
            Entire-floor booking
          </h2>
          <p className="mt-3 text-sm text-black/50">
            Enable floor requests and set the price for each
            dining space. Requests require Admin approval;
            payment is arranged at the restaurant.
          </p>

          <div className="mt-6 space-y-4">
            {spaces.map((space) => (
              <div
                key={space.id}
                className="rounded-2xl border border-black/10 bg-ivory p-5"
              >
                <label className="flex items-center justify-between gap-4">
                  <b>{space.name}</b>
                  <span className="flex items-center gap-2 text-sm">
                    Enable floor booking
                    <input
                      type="checkbox"
                      checked={Boolean(
                        space.floorBookingEnabled
                      )}
                      onChange={(event) =>
                        updateSpace(space.id, {
                          floorBookingEnabled:
                            event.target.checked,
                        })
                      }
                    />
                  </span>
                </label>

                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  <Num
                    label="Base floor fee"
                    value={
                      space.floorBookingBaseFee ?? 0
                    }
                    min={0}
                    suffix="₹"
                    onChange={(value) =>
                      updateSpace(space.id, {
                        floorBookingBaseFee: value,
                      })
                    }
                  />

                  <Num
                    label="Included duration"
                    value={
                      space.floorBookingIncludedMinutes ??
                      120
                    }
                    min={30}
                    suffix="minutes"
                    onChange={(value) =>
                      updateSpace(space.id, {
                        floorBookingIncludedMinutes:
                          value,
                      })
                    }
                  />

                  <Num
                    label="Extra hourly fee"
                    value={
                      space.floorBookingExtraHourFee ?? 0
                    }
                    min={0}
                    suffix="₹ per hour"
                    onChange={(value) =>
                      updateSpace(space.id, {
                        floorBookingExtraHourFee:
                          value,
                      })
                    }
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void saveFloor(space)}
                  disabled={Boolean(floorSaving)}
                  className="mt-5 rounded-xl bg-espresso px-5 py-3 text-xs uppercase tracking-wider text-white disabled:opacity-40"
                >
                  {floorSaving === space.id
                    ? "Saving…"
                    : `Save ${space.name} floor settings`}
                </button>
              </div>
            ))}

            {!spaces.length && (
              <p className="text-sm text-black/45">
                Create a dining space in Floor & Tables
                first.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-[2rem] border border-black/10 bg-white p-7">
          <p className="text-[10px] uppercase tracking-[.25em] text-gold">
            Customer self-service
          </p>
          <h2 className="mt-2 font-serif text-3xl">
            Cancellation policy
          </h2>

          <label className="mt-5 flex items-center justify-between rounded-2xl bg-ivory p-5">
            <span>
              <b>Allow secure online cancellation</b>
              <small className="mt-1 block text-black/45">
                Only customers with the secure
                manage-booking link can cancel.
              </small>
            </span>

            <input
              type="checkbox"
              checked={
                settings.customerCancellationEnabled
              }
              onChange={(e) =>
                setSettings({
                  ...settings,
                  customerCancellationEnabled:
                    e.target.checked,
                })
              }
            />
          </label>

          <div className="mt-4 max-w-xs">
            <Num
              label="Cancellation cutoff"
              value={
                settings.customerCancellationMinutes
              }
              min={0}
              onChange={(value) =>
                setSettings({
                  ...settings,
                  customerCancellationMinutes: value,
                })
              }
            />
          </div>
        </section>

        <section className="rounded-[2rem] border border-black/10 bg-white p-7">
          <p className="text-[10px] uppercase tracking-[.25em] text-gold">
            Optional integrations
          </p>
          <h2 className="mt-2 font-serif text-3xl">
            Payment & food pre-order
          </h2>
          <p className="mt-3 text-sm leading-6 text-black/50">
            Online payments require your restaurant's
            Razorpay test/live credentials. If credentials
            are absent, customers cannot complete paid
            checkout.
          </p>

          <label className="mt-5 flex items-center justify-between rounded-xl bg-ivory p-4">
            <span className="text-sm">
              Require online reservation fee (per table)
            </span>
            <input
              type="checkbox"
              checked={settings.paymentRequired}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  paymentRequired: e.target.checked,
                })
              }
            />
          </label>

          <label className="mt-3 flex items-center justify-between rounded-xl bg-ivory p-4">
            <span className="text-sm">
              Allow food pre-orders
            </span>
            <input
              type="checkbox"
              checked={settings.preorderEnabled}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  preorderEnabled: e.target.checked,
                })
              }
            />
          </label>

          {settings.preorderEnabled && (
            <label className="mt-3 block text-sm">
              Food payment method
              <select
                value={settings.preorderPayment}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    preorderPayment: e.target
                      .value as RestaurantSettings["preorderPayment"],
                  })
                }
                className="control mt-2"
              >
                <option value="restaurant">
                  Pay for food at restaurant
                </option>
                <option value="online">
                  Pay for food online during booking
                </option>
              </select>
            </label>
          )}
        </section>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-xl bg-espresso px-8 py-4 text-xs uppercase tracking-wider text-white transition hover:bg-black disabled:cursor-wait disabled:opacity-50"
        >
          {saving
            ? "Saving…"
            : "Save all settings"}
        </button>
      </div>
    </div>
  );
}

function Num({
  label,
  value,
  min,
  suffix = "minutes",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="text-sm">
      {label}{" "}
      <span className="text-black/35">
        ({suffix})
      </span>
      <input
        type="number"
        min={min}
        step="1"
        value={value}
        onChange={(e) =>
          onChange(Number(e.target.value))
        }
        className="control mt-2"
      />
    </label>
  );
}
