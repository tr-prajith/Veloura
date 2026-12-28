
"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  LayoutGrid,
  Layers3,
} from "lucide-react";
import TableBookingFlow from "./TableBookingFlow";
import FloorEventBooking from "./FloorEventBooking";

type BookingMode = "tables" | "floor";

const choices = [
  {
    id: "tables" as const,
    number: "01",
    title: "Reserve a table",
    description: "An intimate dinner or a gathering with friends.",
    icon: LayoutGrid,
  },
  {
    id: "floor" as const,
    number: "02",
    title: "Private dining",
    description: "Make an entire space yours for the occasion.",
    icon: Layers3,
  },
];

export default function BookingExperience() {
  const [mode, setMode] = useState<BookingMode>("tables");

  return (
    <section
      aria-label="Choose your reservation experience"
      className="text-espresso"
    >
      <div
        role="tablist"
        aria-label="Reservation type"
        className="grid gap-3 sm:grid-cols-2 sm:gap-4"
      >
        {choices.map(
          ({ id, number, title, description, icon: Icon }) => {
            const selected = mode === id;

            return (
              <button
                key={id}
                id={`reservation-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="reservation-panel"
                onClick={() => setMode(id)}
                className={`group relative flex min-h-[150px] cursor-pointer flex-col justify-between overflow-hidden rounded-[1.4rem] border p-5 text-left transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b68c56] sm:min-h-[175px] sm:p-7 ${
                  selected
                    ? "border-[#b68c56] bg-[#211a16] text-white shadow-[0_18px_45px_rgba(33,26,22,.16)]"
                    : "border-[#211a16]/10 bg-[#fffcf7] text-[#211a16] hover:-translate-y-0.5 hover:border-[#b68c56]/60 hover:shadow-[0_16px_35px_rgba(33,26,22,.07)]"
                }`}
              >
                <div className="flex w-full items-start justify-between gap-4">
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-[.26em] ${
                      selected
                        ? "text-[#d8b580]"
                        : "text-[#9b7449]"
                    }`}
                  >
                    Experience {number}
                  </span>

                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border ${
                      selected
                        ? "border-[#d8b580]/40 text-[#d8b580]"
                        : "border-[#211a16]/10 text-[#9b7449]"
                    }`}
                  >
                    {selected ? (
                      <Check size={18} strokeWidth={1.7} />
                    ) : (
                      <Icon size={18} strokeWidth={1.6} />
                    )}
                  </span>
                </div>

                <div className="mt-6 flex items-end justify-between gap-3">
                  <div>
                    <span className="block font-serif text-[clamp(1.55rem,2.7vw,2.15rem)] leading-tight tracking-[-.035em]">
                      {title}
                    </span>

                    <span
                      className={`mt-2 block max-w-[320px] text-xs leading-6 sm:text-sm ${
                        selected
                          ? "text-white/65"
                          : "text-[#211a16]/55"
                      }`}
                    >
                      {description}
                    </span>
                  </div>

                  <ArrowUpRight
                    size={19}
                    strokeWidth={1.5}
                    className={`mb-1 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                      selected
                        ? "text-[#d8b580]"
                        : "text-[#9b7449]"
                    }`}
                  />
                </div>
              </button>
            );
          }
        )}
      </div>

      <div
        id="reservation-panel"
        role="tabpanel"
        aria-labelledby={`reservation-tab-${mode}`}
        className="mt-7 sm:mt-9"
      >
        {mode === "tables" ? (
          <TableBookingFlow />
        ) : (
          <FloorEventBooking />
        )}
      </div>
    </section>
  );
}
