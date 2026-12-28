"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FloorEventRequest } from "@/types/domain";

type EventRow = FloorEventRequest & {
  reservationStatus?: string;
};

const money = (value: number) =>
  `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

export default function FloorEventsPage() {
  const [items, setItems] = useState<EventRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [notes, setNotes] = useState<
    Record<string, string>
  >({});
  const [links, setLinks] = useState<
    Record<string, string>
  >({});

  async function load() {
    const response = await fetch(
      "/api/floor-events",
      { cache: "no-store" },
    );

    const json = await response.json();

    if (!response.ok) {
      throw new Error(
        json.error || "Could not load event requests.",
      );
    }

    setItems(json.data ?? []);
  }

  useEffect(() => {
    void load().catch((error) =>
      setError(error.message),
    );
  }, []);

  async function decide(
    id: string,
    decision: "Approved" | "Rejected",
  ) {
    if (busy) return;

    if (
      decision === "Approved" &&
      !window.confirm(
        "Approve this event? The entire space will be reserved for its full duration.",
      )
    ) {
      return;
    }

    setBusy(id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/floor-events/${id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            decision,
            adminNote: notes[id] ?? "",
          }),
        },
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          json.error || "Could not process request.",
        );
      }

      if (json.data.manageLink) {
        setLinks((previous) => ({
          ...previous,
          [id]: json.data.manageLink,
        }));
      }

      setNotice(
        `${id} ${decision.toLowerCase()}.` +
          (json.data.emailSent === false
            ? " Email was not sent. Share the secure link with the customer."
            : ""),
      );

      await load();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to process request.",
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="pb-12">
      <p className="text-xs uppercase tracking-[.25em] text-gold">
        Event reservation desk
      </p>

      <h1 className="mt-2 font-serif text-4xl">
        Private-event requests
      </h1>

      <p className="mt-3 max-w-3xl text-sm leading-6 text-espresso/55">
        Pending requests do not block tables. Approval
        checks the entire requested time range again.
      </p>

      <Link
        href="/admin/spaces"
        className="mt-5 inline-block rounded-xl border border-black/10 bg-white px-4 py-3 text-xs"
      >
        Manage spaces & pricing
      </Link>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {notice && (
        <p className="mt-6 rounded-xl border border-gold/20 bg-white p-4 text-sm">
          {notice}
        </p>
      )}

      <div className="mt-8 space-y-5">
        {!items.length && (
          <div className="rounded-2xl bg-white p-10 text-center text-sm text-espresso/50">
            No private-event requests yet.
          </div>
        )}

        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-[1.7rem] border border-black/10 bg-white p-6 md:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-gold">
                  {item.id}
                </p>

                <h2 className="mt-2 font-serif text-2xl">
                  {item.spaceName} · {item.guest}
                </h2>

                <p className="mt-2 text-sm text-espresso/50">
                  {item.email} · {item.phone}
                </p>
              </div>

              <span className="rounded-full bg-[#fff7e9] px-4 py-2 text-xs text-espresso">
                {item.status}
              </span>
            </div>

            <div className="mt-6 grid gap-4 rounded-2xl bg-ivory p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-espresso/45">
                  Date & start
                </p>
                <b className="mt-1 block">
                  {item.date} · {item.time}
                </b>
              </div>

              <div>
                <p className="text-xs text-espresso/45">
                  Duration
                </p>
                <b className="mt-1 block">
                  {item.durationMinutes} minutes
                </b>
              </div>

              <div>
                <p className="text-xs text-espresso/45">
                  Guests
                </p>
                <b className="mt-1 block">
                  {item.guests}
                </b>
              </div>

              <div>
                <p className="text-xs text-espresso/45">
                  Estimate
                </p>
                <b className="mt-1 block">
                  {money(item.totalEstimate)}
                </b>
              </div>
            </div>

            <div className="mt-5 text-sm text-espresso/65">
              <p>
                <b>Food arrangement:</b>{" "}
                {item.foodMode === "restaurant"
                  ? "Order at restaurant"
                  : item.foodMode === "preorder"
                    ? "Pre-order food"
                    : "Bulk catering quotation"}
              </p>

              {item.servingTime && (
                <p className="mt-2">
                  <b>Serving time:</b>{" "}
                  {item.servingTime}
                </p>
              )}

              {item.preorderItems.length > 0 && (
                <div className="mt-3 rounded-xl border border-black/10 p-4">
                  {item.preorderItems.map((food) => (
                    <p key={food.menuId}>
                      {food.quantity} × {food.name}
                      {" — "}
                      {money(
                        food.quantity * food.unitPrice,
                      )}
                    </p>
                  ))}

                  <p className="mt-3 font-medium">
                    Food estimate:{" "}
                    {money(item.foodEstimate)}
                  </p>
                </div>
              )}

              {item.cateringNotes && (
                <p className="mt-3 whitespace-pre-wrap rounded-xl bg-ivory p-4">
                  <b>Requirements:</b>{" "}
                  {item.cateringNotes}
                </p>
              )}
            </div>

            {item.status === "Pending" && (
              <div className="mt-6 space-y-3 border-t border-black/10 pt-5">
                <label className="block text-xs text-espresso/55">
                  Admin note (optional)
                  <textarea
                    maxLength={500}
                    value={notes[item.id] ?? ""}
                    onChange={(event) =>
                      setNotes((previous) => ({
                        ...previous,
                        [item.id]: event.target.value,
                      }))
                    }
                    className="mt-2 min-h-20 w-full rounded-xl border border-black/10 bg-white p-3 text-sm"
                  />
                </label>

                <div className="flex flex-wrap gap-3">
                  <button
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void decide(
                        item.id,
                        "Approved",
                      )
                    }
                    className="rounded-xl bg-espresso px-5 py-3 text-xs text-white disabled:opacity-50"
                  >
                    {busy === item.id
                      ? "Processing…"
                      : "Approve & reserve floor"}
                  </button>

                  <button
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void decide(
                        item.id,
                        "Rejected",
                      )
                    }
                    className="rounded-xl border border-red-200 px-5 py-3 text-xs text-red-700 disabled:opacity-50"
                  >
                    Reject request
                  </button>
                </div>
              </div>
            )}

            {item.reservationId && (
              <p className="mt-5 text-xs text-espresso/50">
                Reservation: {item.reservationId}
                {" · "}
                {item.reservationStatus ?? "Unknown"}
              </p>
            )}

            {links[item.id] && (
              <div className="mt-4 rounded-xl bg-[#fff7e9] p-4 text-sm">
                <p>
                  Secure customer link:
                </p>

                <button
                  onClick={() =>
                    void navigator.clipboard.writeText(
                      links[item.id],
                    )
                  }
                  className="mt-2 rounded-lg bg-espresso px-4 py-2 text-xs text-white"
                >
                  Copy manage-booking link
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}