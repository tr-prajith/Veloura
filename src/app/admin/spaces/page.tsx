"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import type {
  SpaceRecord,
  TableRecord,
} from "@/types/domain";

type Draft = {
  id?: string;
  name: string;
  length: number;
  width: number;
  unit: "m" | "ft";
  active: boolean;
  initialTableCount: number;
  floorBookingEnabled: boolean;
  floorBookingBaseFee: number;
  floorBookingIncludedMinutes: number;
  floorBookingExtraHourFee: number;
};

const blank = (): Draft => ({
  name: "",
  length: 12,
  width: 8,
  unit: "m",
  active: true,
  initialTableCount: 0,
  floorBookingEnabled: false,
  floorBookingBaseFee: 0,
  floorBookingIncludedMinutes: 120,
  floorBookingExtraHourFee: 0,
});

const field =
  "mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none focus:border-gold";

const label =
  "block text-xs font-medium uppercase tracking-[.12em] text-espresso/55";

export default function SpacesPage() {
  const [spaces, setSpaces] = useState<SpaceRecord[]>([]);
  const [tables, setTables] = useState<TableRecord[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const [spaceResponse, tableResponse] =
      await Promise.all([
        fetch("/api/spaces", { cache: "no-store" }),
        fetch("/api/tables", { cache: "no-store" }),
      ]);

    const [spaceJson, tableJson] = await Promise.all([
      spaceResponse.json(),
      tableResponse.json(),
    ]);

    if (!spaceResponse.ok || !tableResponse.ok) {
      throw new Error(
        spaceJson.error ||
          tableJson.error ||
          "Could not load spaces.",
      );
    }

    setSpaces(spaceJson.data ?? []);
    setTables(tableJson.data ?? []);
  }

  useEffect(() => {
    void load().catch((error) =>
      setError(error.message),
    );
  }, []);

  function edit(space: SpaceRecord) {
    setError("");
    setDraft({
      id: space.id,
      name: space.name,
      length: space.length,
      width: space.width,
      unit: space.unit,
      active: space.active,
      initialTableCount: 0,
      floorBookingEnabled:
        space.floorBookingEnabled === true,
      floorBookingBaseFee:
        space.floorBookingBaseFee ?? 0,
      floorBookingIncludedMinutes:
        space.floorBookingIncludedMinutes ?? 120,
      floorBookingExtraHourFee:
        space.floorBookingExtraHourFee ?? 0,
    });
  }

  function change<K extends keyof Draft>(
    key: K,
    value: Draft[K],
  ) {
    setDraft((previous) =>
      previous
        ? { ...previous, [key]: value }
        : null,
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || saving) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const url = draft.id
        ? `/api/spaces/${draft.id}`
        : "/api/spaces";

      const response = await fetch(url, {
        method: draft.id ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(draft),
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          json.error || "Could not save space.",
        );
      }

      await load();
      setDraft(null);
      setNotice("Space saved successfully.");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not save space.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[.25em] text-gold">
            Restaurant spaces
          </p>
          <h1 className="mt-2 font-serif text-4xl">
            Spaces & private events
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-espresso/50">
            Manage each dining area and its private-event
            pricing without disturbing the floor planner.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDraft(blank());
            setError("");
          }}
          className="flex items-center gap-2 rounded-xl bg-espresso px-5 py-3 text-sm text-white"
        >
          <Plus size={16} />
          Add space
        </button>
      </div>

      {notice && (
        <p className="mt-6 rounded-xl border border-gold/25 bg-white p-4 text-sm">
          {notice}
        </p>
      )}

      {error && !draft && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {spaces.map((space) => {
          const inSpace = tables.filter(
            (table) => table.spaceId === space.id,
          );

          const placed = inSpace.filter(
            (table) =>
              table.active &&
              table.x != null &&
              table.y != null,
          );

          const capacity = placed.reduce(
            (total, table) =>
              total + table.capacity,
            0,
          );

          return (
            <article
              key={space.id}
              className="overflow-hidden rounded-[1.7rem] border border-black/10 bg-white shadow-sm"
            >
              <div className="flex h-32 items-center justify-center bg-[#1c1714] [background-image:linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] [background-size:24px_24px]">
                <span className="font-serif text-3xl text-[#c99b58]">
                  {space.name}
                </span>
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl">
                    {space.name}
                  </h2>

                  <span className="rounded-full bg-[#f3ede3] px-3 py-1 text-[10px]">
                    {space.active
                      ? "Active"
                      : "Inactive"}
                  </span>
                </div>

                <p className="mt-3 text-sm text-espresso/50">
                  {inSpace.length} tables · {capacity} seats
                </p>

                <p className="mt-1 text-xs text-espresso/50">
                  {space.length} × {space.width} {space.unit}
                </p>

                <p className="mt-4 text-xs text-espresso/60">
                  Private events:{" "}
                  <b>
                    {space.floorBookingEnabled
                      ? "Enabled"
                      : "Disabled"}
                  </b>
                </p>

                <p className="mt-1 text-xs text-espresso/60">
                  Base fee: ₹
                  {space.floorBookingBaseFee ?? 0}
                  {" · "}
                  Included:{" "}
                  {space.floorBookingIncludedMinutes ?? 120}
                  {" min"}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  <button
                    onClick={() => edit(space)}
                    className="flex items-center gap-2 rounded-xl border border-black/10 px-4 py-3 text-xs hover:border-gold"
                  >
                    <Pencil size={14} />
                    Edit space
                  </button>

                  <Link
                    href="/admin/tables"
                    className="flex items-center gap-2 rounded-xl bg-espresso px-4 py-3 text-xs text-white"
                  >
                    Manage floor
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Link
        href="/admin/floor-events"
        className="mt-8 inline-flex items-center gap-2 rounded-xl border border-gold/30 bg-white px-5 py-4 text-sm"
      >
        Review private-event requests
        <ArrowRight size={16} />
      </Link>

      {draft && (
        <div
          className="fixed inset-0 z-[100] flex justify-end bg-black/55"
          onMouseDown={() =>
            !saving && setDraft(null)
          }
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              draft.id ? "Edit space" : "Add space"
            }
            onMouseDown={(event) =>
              event.stopPropagation()
            }
            className="h-full w-full max-w-xl overflow-y-auto bg-[#f3ede3] p-6 shadow-2xl md:p-8"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[.25em] text-gold">
                  Space management
                </p>
                <h2 className="mt-2 font-serif text-3xl">
                  {draft.id
                    ? "Edit space"
                    : "Add a new space"}
                </h2>
              </div>

              <button
                aria-label="Close"
                disabled={saving}
                onClick={() => setDraft(null)}
                className="rounded-full bg-white p-3"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={save}
              className="mt-8 space-y-5"
            >
              <label className={label}>
                Space name
                <input
                  required
                  maxLength={100}
                  className={field}
                  value={draft.name}
                  onChange={(event) =>
                    change(
                      "name",
                      event.target.value,
                    )
                  }
                  placeholder="e.g. Rooftop"
                />
              </label>

              <div className="grid grid-cols-2 gap-4">
                <label className={label}>
                  Length
                  <input
                    required
                    type="number"
                    min={1}
                    max={1000}
                    className={field}
                    value={draft.length}
                    onChange={(event) =>
                      change(
                        "length",
                        Number(event.target.value),
                      )
                    }
                  />
                </label>

                <label className={label}>
                  Width
                  <input
                    required
                    type="number"
                    min={1}
                    max={1000}
                    className={field}
                    value={draft.width}
                    onChange={(event) =>
                      change(
                        "width",
                        Number(event.target.value),
                      )
                    }
                  />
                </label>
              </div>

              <label className={label}>
                Measurement unit
                <select
                  className={field}
                  value={draft.unit}
                  onChange={(event) =>
                    change(
                      "unit",
                      event.target.value as Draft["unit"],
                    )
                  }
                >
                  <option value="m">Metres</option>
                  <option value="ft">Feet</option>
                </select>
              </label>

              {!draft.id && (
                <label className={label}>
                  Create unplaced tables (optional)
                  <input
                    type="number"
                    min={0}
                    max={200}
                    className={field}
                    value={draft.initialTableCount}
                    onChange={(event) =>
                      change(
                        "initialTableCount",
                        Number(event.target.value),
                      )
                    }
                  />
                </label>
              )}

              <label className="flex items-center justify-between rounded-xl bg-white p-4 text-sm">
                Space active
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(event) =>
                    change(
                      "active",
                      event.target.checked,
                    )
                  }
                />
              </label>

              <label className="flex items-center justify-between rounded-xl bg-white p-4 text-sm">
                Allow entire-floor booking
                <input
                  type="checkbox"
                  checked={draft.floorBookingEnabled}
                  onChange={(event) =>
                    change(
                      "floorBookingEnabled",
                      event.target.checked,
                    )
                  }
                />
              </label>

              {draft.floorBookingEnabled && (
                <div className="rounded-2xl border border-black/10 bg-white p-5">
                  <h3 className="font-serif text-xl">
                    Private-event pricing
                  </h3>

                  <p className="mt-2 text-xs leading-5 text-espresso/50">
                    The base fee includes the specified
                    duration. Extra time is charged in
                    30-minute blocks.
                  </p>

                  <div className="mt-5 space-y-4">
                    <label className={label}>
                      Base floor fee (₹)
                      <input
                        type="number"
                        min={0}
                        className={field}
                        value={draft.floorBookingBaseFee}
                        onChange={(event) =>
                          change(
                            "floorBookingBaseFee",
                            Number(event.target.value),
                          )
                        }
                      />
                    </label>

                    <label className={label}>
                      Included duration (minutes)
                      <input
                        type="number"
                        min={60}
                        max={720}
                        step={30}
                        className={field}
                        value={
                          draft.floorBookingIncludedMinutes
                        }
                        onChange={(event) =>
                          change(
                            "floorBookingIncludedMinutes",
                            Number(event.target.value),
                          )
                        }
                      />
                    </label>

                    <label className={label}>
                      Extra hour fee (₹)
                      <input
                        type="number"
                        min={0}
                        className={field}
                        value={
                          draft.floorBookingExtraHourFee
                        }
                        onChange={(event) =>
                          change(
                            "floorBookingExtraHourFee",
                            Number(event.target.value),
                          )
                        }
                      />
                    </label>
                  </div>
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
                >
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setDraft(null)}
                  className="rounded-xl border bg-white px-5 py-3 text-sm"
                >
                  Cancel
                </button>

                <button
                  disabled={saving}
                  className="rounded-xl bg-espresso px-6 py-3 text-sm text-white disabled:opacity-50"
                >
                  {saving
                    ? "Saving…"
                    : draft.id
                      ? "Save changes"
                      : "Create space"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}