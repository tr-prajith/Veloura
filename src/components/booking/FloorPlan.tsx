
"use client";

import type { SpaceRecord, TableRecord } from "@/types/domain";
import TableItem from "./TableItem";

export default function FloorPlan({
  tables,
  space,
  selectedIds,
  guests,
  reservedIds,
  onSelect,
}: {
  tables: TableRecord[];
  space?: SpaceRecord;
  selectedIds: Set<string>;
  guests: number;
  reservedIds: Set<string>;
  onSelect: (table: TableRecord) => void;
}) {
  const ratio = space
    ? Math.max(0.55, Math.min(2.2, space.length / space.width))
    : 1.25;

  const eligible = tables.filter(
    (table) =>
      table.active &&
      table.x != null &&
      table.y != null &&
      !reservedIds.has(table.id) &&
      table.capacity >= guests
  );

  const bestCapacity = eligible.length
    ? Math.min(...eligible.map((table) => table.capacity))
    : null;

  return (
    <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[#171310] shadow-2xl">
      <div className="flex flex-wrap justify-between gap-4 border-b border-white/10 px-6 py-5">
        <div>
          <p className="text-[10px] uppercase tracking-[.3em] text-gold">
            Live floor
          </p>
          <p className="mt-1 text-sm text-white/55">
            {space
              ? `${space.name} · ${space.length}${space.unit} × ${space.width}${space.unit}`
              : "Restaurant layout"}
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-[10px] uppercase tracking-wider text-white/45">
          <span>Gold · Selected</span>
          <span>Best fit · Recommended</span>
          <span>Dim · Unavailable</span>
        </div>
      </div>
      <div className="p-4">
        <div
          className="relative mx-auto w-full min-w-[620px] max-w-[980px] bg-[radial-gradient(circle_at_top,rgba(199,154,82,.12),transparent_35%)] [background-image:linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] [background-size:32px_32px]"
          style={{ aspectRatio: String(ratio) }}
        >
          {tables
            .filter((table) => table.x != null && table.y != null)
            .map((table) => (
              <TableItem
                key={table.id}
                table={table}
                selected={selectedIds.has(table.id)}
                disabled={false}
                reserved={reservedIds.has(table.id)}
                recommended={
                  bestCapacity !== null &&
                  table.capacity === bestCapacity
                }
                onSelect={onSelect}
              />
            ))}
        </div>
      </div>
    </div>
  );
}
