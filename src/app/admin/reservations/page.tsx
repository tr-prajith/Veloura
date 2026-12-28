
"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/admin/Modal";
import type {
  ReservationRecord,
  ReservationStatus,
} from "@/types/domain";

const statuses: ReservationStatus[] = [
  "Pending",
  "Confirmed",
  "Seated",
  "Completed",
  "Cancelled",
];

export default function Page() {
  const [items, setItems] = useState<ReservationRecord[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [cancelTarget, setCancelTarget] =
    useState<ReservationRecord | null>(null);

  async function load() {
    try {
      const response = await fetch("/api/reservations");
      const json = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          json.error || "Reservations could not be loaded."
        );
      }

      setItems(Array.isArray(json.data) ? json.data : []);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Reservations could not be loaded."
      );
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function applyStatus(
    reservation: ReservationRecord,
    status: ReservationStatus
  ) {
    if (busyId) return;

    setBusyId(reservation.id);
    setError("");

    try {
      const response = await fetch(
        `/api/reservations/${reservation.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );

      const json = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          json.error || "Reservation status could not be updated."
        );
      }

      setNotice(`${reservation.id} updated to ${status}.`);
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Reservation status could not be updated."
      );
    } finally {
      setBusyId("");
      setCancelTarget(null);
    }
  }

  async function changePreorder(
    reservation: ReservationRecord,
    status: string
  ) {
    if (busyId) return;

    setBusyId(reservation.id);
    setError("");

    try {
      const response = await fetch(
        `/api/reservations/${reservation.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preorderStatus: status }),
        }
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(
          json.error || "Preorder update failed"
        );
      }

      setNotice("Preorder status updated.");
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Preorder update failed"
      );
    } finally {
      setBusyId("");
    }
  }

  function requestStatus(
    reservation: ReservationRecord,
    status: ReservationStatus
  ) {
    if (status === reservation.status) return;

    if (status === "Cancelled") {
      setCancelTarget(reservation);
      return;
    }

    void applyStatus(reservation, status);
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[.25em] text-gold">
        Reservation desk
      </p>
      <h1 className="mt-2 font-serif text-4xl">Bookings</h1>

      {(error || notice) && (
        <p
          className={`mt-5 rounded-xl p-4 text-sm ${
            error
              ? "bg-red-50 text-red-700"
              : "border border-gold/20 bg-white text-black/60"
          }`}
        >
          {error || notice}
        </p>
      )}

      <div className="mt-8 space-y-4">
        {!items.length && (
          <div className="rounded-[2rem] border border-dashed border-black/15 p-12 text-center text-black/45">
            No reservations yet. Customer bookings will appear here.
          </div>
        )}

        {items.map((reservation) => (
          <article
            key={reservation.id}
            className="rounded-[1.7rem] border border-black/10 bg-white p-6"
          >
            <div className="grid gap-5 lg:grid-cols-[1fr_1fr_220px] lg:items-center">
              <div>
                <p className="text-xs text-gold">
                  {reservation.id}
                </p>
                <h2 className="mt-1 font-serif text-2xl">
                  {reservation.guest}
                </h2>
                <p className="mt-1 text-xs text-black/45">
                  {reservation.email} · {reservation.phone}
                </p>
              </div>

              <div className="text-sm text-black/60">
                <p>
                  {reservation.date} · {reservation.time} ·{" "}
                  {reservation.guests}{" "}
                  {reservation.guests === 1
                    ? "guest"
                    : "guests"}
                </p>

                <p className="mt-1">
                  {reservation.bookingType === "floor"
                    ? "Entire floor"
                    : "Tables"}
                  :{" "}
                  {reservation.tableNames?.length
                    ? reservation.tableNames.join(", ")
                    : reservation.tableName}
                  {" · "}
                  {reservation.area} · ₹{reservation.deposit}
                </p>

                <p className="mt-1">
                  Duration:{" "}
                  {reservation.durationMinutes ?? 90} minutes
                  {reservation.extraTimeFee
                    ? ` · Extra-time fee ₹${reservation.extraTimeFee}`
                    : ""}
                </p>
              </div>

              <select
                value={reservation.status}
                disabled={busyId === reservation.id}
                onChange={(e) =>
                  requestStatus(
                    reservation,
                    e.target.value as ReservationStatus
                  )
                }
                className="rounded-xl border border-black/10 bg-ivory p-3 text-sm disabled:opacity-50"
              >
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </div>

            {reservation.bookingType === "floor" && (
              <p className="mt-3 rounded-xl bg-[#fff7e7] p-3 text-xs text-espresso">
                {reservation.status === "Pending"
                  ? "Entire-floor approval requested. Confirm only if the floor is free; availability is checked again automatically."
                  : "Entire-floor booking · Payment at restaurant."}
              </p>
            )}

            <div className="mt-3 text-xs text-black/55">
              Payment:{" "}
              <b>
                {reservation.paymentStatus || "NotRequired"}
              </b>
              {reservation.paymentAmount
                ? ` · ₹${reservation.paymentAmount}`
                : ""}
            </div>

            {reservation.preorder && (
              <div className="mt-4 rounded-xl bg-ivory p-4">
                <p className="text-xs uppercase tracking-wider text-gold">
                  Food pre-order · ₹{reservation.preorder.total}
                </p>

                <div className="mt-2 text-sm">
                  {reservation.preorder.items.map((item) => (
                    <p key={item.menuId}>
                      {item.quantity} × {item.name} · ₹
                      {item.unitPrice * item.quantity}
                    </p>
                  ))}
                </div>

                <label className="mt-3 block text-xs">
                  Preorder status
                  <select
                    value={reservation.preorder.status}
                    disabled={Boolean(busyId)}
                    onChange={(e) =>
                      void changePreorder(
                        reservation,
                        e.target.value
                      )
                    }
                    className="control mt-2"
                  >
                    {[
                      "Received",
                      "Preparing",
                      "Ready",
                      "Served",
                      "Cancelled",
                    ].map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {reservation.status === "Cancelled" && (
              <p className="mt-4 text-xs text-black/40">
                Choose Pending or Confirmed to restore.
                Availability is checked before restoration.
              </p>
            )}
          </article>
        ))}
      </div>

      {cancelTarget && (
        <Modal
          title="Cancel reservation?"
          onClose={() =>
            !busyId && setCancelTarget(null)
          }
        >
          <p className="text-sm leading-6 text-black/55">
            Cancel <b>{cancelTarget.id}</b> for{" "}
            <b>{cancelTarget.guest}</b>? The reserved tables
            or floor will be released for other guests.
          </p>

          <div className="mt-6 flex justify-end gap-3">
            <button
              disabled={Boolean(busyId)}
              onClick={() => setCancelTarget(null)}
              className="rounded-xl border px-5 py-3 text-sm"
            >
              Keep reservation
            </button>
            <button
              disabled={Boolean(busyId)}
              onClick={() =>
                void applyStatus(
                  cancelTarget,
                  "Cancelled"
                )
              }
              className="rounded-xl bg-red-700 px-5 py-3 text-sm text-white disabled:opacity-50"
            >
              {busyId ? "Cancelling…" : "Cancel reservation"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
