
"use client";

import { motion } from "framer-motion";
import {
  Check,
  LockKeyhole,
  Sparkles,
} from "lucide-react";

import type { TableRecord } from "@/types/domain";
import TableVisual from "./TableVisual";

type Props = {
  table: TableRecord;
  selected: boolean;
  disabled: boolean;
  reserved: boolean;
  recommended?: boolean;
  onSelect: (table: TableRecord) => void;
};

export default function TableItem({
  table,
  selected,
  disabled,
  reserved,
  recommended = false,
  onSelect,
}: Props) {
  const unavailable =
    disabled || reserved || !table.active;

  return (
    <div
      className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
      style={{
        left: `${table.x}%`,
        top: `${table.y}%`,
      }}
    >
      <motion.button
        type="button"
        disabled={unavailable}
        aria-pressed={selected}
        aria-label={`${table.name}, ${table.capacity} seats, ₹${table.deposit}${
          reserved
            ? ", already booked"
            : unavailable
              ? ", unavailable"
              : selected
                ? ", selected"
                : ", available"
        }`}
        onClick={() => onSelect(table)}
        whileHover={
          unavailable
            ? undefined
            : { scale: 1.045, y: -2 }
        }
        whileTap={
          unavailable
            ? undefined
            : { scale: 0.97 }
        }
        transition={{
          duration: 0.17,
          ease: "easeOut",
        }}
        className={`group relative flex min-w-[114px] flex-col items-center rounded-[20px] border px-2 pb-3 pt-2 text-center shadow-[0_10px_22px_rgba(0,0,0,.18)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold ${
          selected
            ? "z-20 border-gold bg-[#4b3824] text-[#f7dca8] ring-2 ring-gold/50"
            : unavailable
              ? "cursor-not-allowed border-white/5 bg-[#231d19]/75 text-white/30 opacity-55"
              : "border-[#8b6b45]/40 bg-[#28201b] text-white hover:border-gold/90 hover:bg-[#34291f]"
        }`}
      >
        {recommended &&
          !unavailable &&
          !selected && (
            <span className="absolute -right-3 -top-3 z-20 inline-flex items-center gap-1 rounded-full border border-[#f4d09a] bg-gold px-2.5 py-1 text-[9px] font-semibold text-espresso shadow-lg">
              <Sparkles size={10} />
              Best fit
            </span>
          )}

        {selected && (
          <span className="absolute -right-2 -top-2 z-20 grid h-6 w-6 place-items-center rounded-full bg-gold text-espresso shadow-md">
            <Check size={14} strokeWidth={3} />
          </span>
        )}

        {reserved && (
          <span className="absolute -right-2 -top-2 z-20 grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-[#403730] text-white/60">
            <LockKeyhole size={12} />
          </span>
        )}

        <TableVisual table={table} compact />

        <span
          className={`mt-1 text-[10px] font-medium tracking-wide ${
            selected
              ? "text-[#f3d49e]"
              : "text-white/75"
          }`}
        >
          {reserved
            ? "Booked"
            : `${table.capacity} seats · ₹${table.deposit}`}
        </span>

        <span
          className={`mt-1 text-[9px] uppercase tracking-[.14em] ${
            selected
              ? "text-[#f3d49e]"
              : "text-white/35"
          }`}
        >
          {selected
            ? "Selected"
            : reserved
              ? "Unavailable"
              : "Select table"}
        </span>
      </motion.button>
    </div>
  );
}
