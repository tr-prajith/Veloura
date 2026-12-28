import type { SpaceRecord, TableRecord } from "@/types/domain";

const toMetres = (value: number, unit: SpaceRecord["unit"]) =>
  unit === "ft" ? value * 0.3048 : value;

/**
 * Approximate occupied footprint including chairs and a sensible service gap.
 * Returned values are in metres and intentionally conservative rather than CAD-precise.
 */
export function tableFootprint(table: Pick<TableRecord, "capacity" | "shape">) {
  const seats = Math.max(1, Math.min(30, Number(table.capacity) || 1));
  if (table.shape === "long") {
    return {
      widthM: Math.max(2.15, 1.25 + Math.ceil(seats / 2) * 0.46),
      heightM: 1.75,
    };
  }
  if (table.shape === "square") {
    const side = Math.max(1.75, 1.35 + Math.max(0, seats - 4) * 0.08);
    return { widthM: side, heightM: side };
  }
  const diameter = Math.max(1.75, 1.35 + Math.max(0, seats - 4) * 0.09);
  return { widthM: diameter, heightM: diameter };
}

export function tableHalfExtentsPercent(
  table: Pick<TableRecord, "capacity" | "shape">,
  space: Pick<SpaceRecord, "length" | "width" | "unit">,
) {
  const { widthM, heightM } = tableFootprint(table);
  const spaceWidthM = Math.max(0.5, toMetres(space.length, space.unit));
  const spaceHeightM = Math.max(0.5, toMetres(space.width, space.unit));
  return {
    x: Math.min(45, (widthM / spaceWidthM) * 50),
    y: Math.min(45, (heightM / spaceHeightM) * 50),
  };
}

export function clampTablePosition(
  table: Pick<TableRecord, "capacity" | "shape">,
  space: Pick<SpaceRecord, "length" | "width" | "unit">,
  x: number,
  y: number,
) {
  const extents = tableHalfExtentsPercent(table, space);
  return {
    x: Math.max(extents.x, Math.min(100 - extents.x, x)),
    y: Math.max(extents.y, Math.min(100 - extents.y, y)),
  };
}

export function tablesOverlap(
  a: Pick<TableRecord, "capacity" | "shape" | "x" | "y">,
  b: Pick<TableRecord, "capacity" | "shape" | "x" | "y">,
  space: Pick<SpaceRecord, "length" | "width" | "unit">,
) {
  if (a.x == null || a.y == null || b.x == null || b.y == null) return false;
  const ea = tableHalfExtentsPercent(a, space);
  const eb = tableHalfExtentsPercent(b, space);
  return Math.abs(a.x - b.x) < ea.x + eb.x && Math.abs(a.y - b.y) < ea.y + eb.y;
}
