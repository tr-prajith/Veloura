
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  DragEvent,
  FormEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import {
  Armchair,
  Check,
  Grip,
  Minus,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
  X,
  Move,
  Ruler,
  Layers3,
} from "lucide-react";
import type { SpaceRecord, TableRecord } from "@/types/domain";
import TableVisual from "@/components/booking/TableVisual";
import {
  clampTablePosition,
  tablesOverlap,
} from "@/lib/floorGeometry";

type Notice = {
  kind: "ok" | "error";
  title: string;
  text: string;
};

type SpaceForm = {
  name: string;
  length: number;
  width: number;
  unit: SpaceRecord["unit"];
  active: boolean;
  initialTableCount: number;
};

type Placement = {
  table: TableRecord;
  x: number;
  y: number;
};

const defaultSpace = (): SpaceForm => ({
  name: "",
  length: 12,
  width: 8,
  unit: "m",
  active: true,
  initialTableCount: 0,
});

const newTable = (spaceId: string): Partial<TableRecord> => ({
  name: "",
  spaceId,
  area: "Main Dining",
  capacity: 2,
  deposit: undefined,
  shape: "round",
  x: null,
  y: null,
  active: true,
});

const input =
  "mt-2 w-full min-w-0 rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none focus:border-gold";

const darkButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-espresso px-5 py-3 text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40";

function Field({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="text-[11px] font-medium uppercase tracking-[.13em] text-espresso/55">
        {title}
      </span>
      {children}
    </label>
  );
}

export default function Page() {
  const [spaces, setSpaces] = useState<SpaceRecord[]>([]);
  const [tables, setTables] = useState<TableRecord[]>([]);
  const [spaceId, setSpaceId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [edit, setEdit] = useState<Partial<TableRecord> | null>(null);
  const [spaceDialog, setSpaceDialog] =
    useState<"create" | "edit" | null>(null);
  const [spaceForm, setSpaceForm] =
    useState<SpaceForm>(defaultSpace);
  const [deleteSpace, setDeleteSpace] =
    useState<SpaceRecord | null>(null);
  const [deleteTable, setDeleteTable] =
    useState<TableRecord | null>(null);
  const [placement, setPlacement] =
    useState<Placement | null>(null);

  const canvas = useRef<HTMLDivElement>(null);
  const suppressClick = useRef(false);

  const flash = (
    title: string,
    text: string,
    kind: Notice["kind"] = "ok",
  ) => setNotice({ title, text, kind });

  const load = useCallback(async () => {
    const responses = await Promise.all([
      fetch("/api/spaces", { cache: "no-store" }),
      fetch("/api/tables", { cache: "no-store" }),
    ]);

    const bodies = await Promise.all(
      responses.map((r) => r.json()),
    );

    if (!responses[0].ok || !responses[1].ok) {
      throw new Error(
        bodies.find((b) => b.error)?.error ||
          "Could not load floor data.",
      );
    }

    const nextSpaces: SpaceRecord[] = bodies[0].data ?? [];
    setSpaces(nextSpaces);
    setTables(bodies[1].data ?? []);
    setSpaceId((id) =>
      nextSpaces.some((s) => s.id === id)
        ? id
        : nextSpaces[0]?.id ?? "",
    );
  }, []);

  useEffect(() => {
    let alive = true;

    Promise.all([
      fetch("/api/spaces"),
      fetch("/api/tables"),
    ])
      .then(async (responses) => {
        const bodies = await Promise.all(
          responses.map((r) => r.json()),
        );

        if (!responses[0].ok || !responses[1].ok) {
          throw new Error(
            bodies.find((b) => b.error)?.error ||
              "Could not load floor data.",
          );
        }

        if (!alive) return;

        const nextSpaces: SpaceRecord[] =
          bodies[0].data ?? [];

        setSpaces(nextSpaces);
        setTables(bodies[1].data ?? []);
        setSpaceId(nextSpaces[0]?.id ?? "");
      })
      .catch((e) => {
        if (alive) {
          flash(
            "Floor data unavailable",
            e instanceof Error
              ? e.message
              : "Please refresh.",
            "error",
          );
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  const current = spaces.find((s) => s.id === spaceId);

  const currentTables = useMemo(
    () => tables.filter((t) => t.spaceId === spaceId),
    [tables, spaceId],
  );

  const placed = useMemo(
    () =>
      currentTables.filter(
        (t) => t.x != null && t.y != null,
      ),
    [currentTables],
  );

  const unplaced = useMemo(
    () =>
      currentTables.filter(
        (t) => t.x == null || t.y == null,
      ),
    [currentTables],
  );

  const totalSeats = currentTables
    .filter((t) => t.active)
    .reduce((n, t) => n + t.capacity, 0);

  function openCreate() {
    setSpaceForm(defaultSpace());
    setSpaceDialog("create");
  }

  function openEditSpace() {
    if (!current) return;

    setSpaceForm({
      name: current.name,
      length: current.length,
      width: current.width,
      unit: current.unit,
      active: current.active,
      initialTableCount: 0,
    });

    setSpaceDialog("edit");
  }

  async function saveSpace(e: FormEvent) {
    e.preventDefault();

    if (busy || !spaceDialog) return;

    if (
      !spaceForm.name.trim() ||
      !Number.isFinite(spaceForm.length) ||
      spaceForm.length <= 0 ||
      !Number.isFinite(spaceForm.width) ||
      spaceForm.width <= 0
    ) {
      flash(
        "Check space details",
        "Enter a name and positive dimensions.",
        "error",
      );
      return;
    }

    setBusy(true);

    try {
      const editing = spaceDialog === "edit";

      const response = await fetch(
        editing
          ? `/api/spaces/${current?.id}`
          : "/api/spaces",
        {
          method: editing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            editing
              ? {
                  name: spaceForm.name.trim(),
                  length: spaceForm.length,
                  width: spaceForm.width,
                  unit: spaceForm.unit,
                  active: spaceForm.active,
                }
              : {
                  name: spaceForm.name.trim(),
                  length: spaceForm.length,
                  width: spaceForm.width,
                  unit: spaceForm.unit,
                  initialTableCount:
                    spaceForm.initialTableCount,
                },
          ),
        },
      );

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body.error || "Space could not be saved.",
        );
      }

      setSpaceDialog(null);
      await load();

      if (!editing && body.data?.id) {
        setSpaceId(body.data.id);
      }

      flash(
        editing ? "Space updated" : "Space created",
        `${spaceForm.name.trim()} is ready.`,
      );
    } catch (e) {
      flash(
        "Space not saved",
        e instanceof Error
          ? e.message
          : "Please try again.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteSpace() {
    if (!deleteSpace || busy) return;

    setBusy(true);

    try {
      const response = await fetch(
        `/api/spaces/${deleteSpace.id}`,
        { method: "DELETE" },
      );

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body.error || "Space could not be deleted.",
        );
      }

      setDeleteSpace(null);
      await load();

      flash(
        "Space deleted",
        "The empty space was removed.",
      );
    } catch (e) {
      flash(
        "Space not deleted",
        e instanceof Error
          ? e.message
          : "Please try again.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveTable(e: FormEvent) {
    e.preventDefault();

    if (!edit || busy) return;

    if (
      !edit.name?.trim() ||
      !edit.spaceId ||
      !Number.isInteger(edit.capacity) ||
      (edit.capacity ?? 0) < 1 ||
      !Number.isFinite(edit.deposit) ||
      (edit.deposit ?? -1) < 0
    ) {
      flash(
        "Check table details",
        "Enter a name, seat count and a valid reservation fee.",
        "error",
      );
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(
        edit.id
          ? `/api/tables/${edit.id}`
          : "/api/tables",
        {
          method: edit.id ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...edit,
            name: edit.name.trim(),
          }),
        },
      );

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body.error || "Table could not be saved.",
        );
      }

      setEdit(null);
      await load();

      flash(
        "Table saved",
        edit.id
          ? "Table details updated."
          : "New table added to the unplaced tray.",
      );
    } catch (e) {
      flash(
        "Table not saved",
        e instanceof Error
          ? e.message
          : "Please try again.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteTable() {
    if (!deleteTable || busy) return;

    setBusy(true);

    try {
      const response = await fetch(
        `/api/tables/${deleteTable.id}`,
        { method: "DELETE" },
      );

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body.error || "Table could not be deleted.",
        );
      }

      setDeleteTable(null);
      setEdit(null);
      await load();

      flash(
        "Table deleted",
        "The table has been removed.",
      );
    } catch (e) {
      flash(
        "Table not deleted",
        e instanceof Error
          ? e.message
          : "Please try again.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function place(
    table: TableRecord,
    x: number,
    y: number,
  ) {
    const space = spaces.find(
      (s) => s.id === table.spaceId,
    );

    if (
      !space ||
      busy ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return false;
    }

    const point = clampTablePosition(
      table,
      space,
      x,
      y,
    );

    const candidate = {
      ...table,
      x: point.x,
      y: point.y,
    };

    const overlaps = tables.some(
      (other) =>
        other.id !== table.id &&
        other.spaceId === table.spaceId &&
        other.x != null &&
        other.y != null &&
        tablesOverlap(candidate, other, space),
    );

    if (overlaps) {
      flash(
        "Position unavailable",
        "Tables and their service clearance cannot overlap.",
        "error",
      );
      return false;
    }

    setBusy(true);

    try {
      const response = await fetch(
        `/api/tables/${table.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(candidate),
        },
      );

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body.error || "Position was not saved.",
        );
      }

      await load();

      flash(
        "Position saved",
        `${table.name} moved successfully.`,
      );

      return true;
    } catch (e) {
      flash(
        "Position not saved",
        e instanceof Error
          ? e.message
          : "Please try again.",
        "error",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  function pointerDown(
    e: ReactPointerEvent<HTMLButtonElement>,
    table: TableRecord,
  ) {
    if (
      !canvas.current ||
      table.x == null ||
      table.y == null ||
      busy
    ) {
      return;
    }

    if (e.pointerType === "touch") return;

    const element = e.currentTarget;
    const bounds = canvas.current.getBoundingClientRect();
    const original = {
      x: table.x,
      y: table.y,
    };

    let moved = false;

    const move = (event: PointerEvent) => {
      if (
        !moved &&
        Math.hypot(
          event.clientX - e.clientX,
          event.clientY - e.clientY,
        ) < 5
      ) {
        return;
      }

      moved = true;
      if (!current) return;

      const point = clampTablePosition(
        table,
        current,
        ((event.clientX - bounds.left) /
          bounds.width) *
          100,
        ((event.clientY - bounds.top) /
          bounds.height) *
          100,
      );

      element.style.left = `${point.x}%`;
      element.style.top = `${point.y}%`;
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };

    const cancel = () => {
      cleanup();
      element.style.left = `${original.x}%`;
      element.style.top = `${original.y}%`;
    };

    const up = async (event: PointerEvent) => {
      cleanup();

      if (!moved) return;

      suppressClick.current = true;

      const ok = await place(
        table,
        ((event.clientX - bounds.left) /
          bounds.width) *
          100,
        ((event.clientY - bounds.top) /
          bounds.height) *
          100,
      );

      if (!ok) {
        element.style.left = `${original.x}%`;
        element.style.top = `${original.y}%`;
      }
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }

  async function dropUnplaced(
    e: DragEvent<HTMLDivElement>,
  ) {
    e.preventDefault();

    const table = tables.find(
      (t) =>
        t.id === e.dataTransfer.getData("table"),
    );

    if (!table || !canvas.current) return;

    const bounds = canvas.current.getBoundingClientRect();

    await place(
      table,
      ((e.clientX - bounds.left) /
        bounds.width) *
        100,
      ((e.clientY - bounds.top) /
        bounds.height) *
        100,
    );
  }

  function moveDialog(table: TableRecord) {
    setPlacement({
      table,
      x: table.x ?? 50,
      y: table.y ?? 50,
    });
  }

  const ratio = current
    ? Math.max(
        0.7,
        Math.min(
          2.3,
          current.length / Math.max(1, current.width),
        ),
      )
    : 1.5;

  return (
    <div className="min-w-0 pb-12 text-espresso">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[.25em] text-gold">
            Veloura · Floor management
          </p>

          <h1 className="mt-3 max-w-2xl font-serif text-3xl leading-tight sm:text-4xl lg:text-5xl">
            Design the dining experience.
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-espresso/55">
            Create spaces, arrange tables and control
            seating without disturbing the
            guest-facing layout.
          </p>
        </div>

        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-espresso/15 bg-white px-5 py-3 text-xs uppercase tracking-wider sm:flex-none"
          >
            <Layers3 size={15} />
            Add space
          </button>

          <button
            type="button"
            disabled={!current}
            onClick={() =>
              setEdit(newTable(spaceId))
            }
            className={`${darkButton} flex-1 sm:flex-none`}
          >
            <Plus size={16} />
            Add table
          </button>
        </div>
      </header>

      {notice && (
        <div
          role="alert"
          className={`mt-5 flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            notice.kind === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-gold/30 bg-white"
          }`}
        >
          {notice.kind === "error" ? (
            <TriangleAlert
              size={18}
              className="shrink-0"
            />
          ) : (
            <Check
              size={18}
              className="shrink-0 text-gold"
            />
          )}

          <div className="min-w-0 flex-1">
            <b>{notice.title}</b>
            <p className="mt-1 text-espresso/65">
              {notice.text}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <div
        className="mt-7 flex gap-2 overflow-x-auto pb-3"
        aria-label="Choose dining space"
      >
        {spaces.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSpaceId(s.id)}
            aria-pressed={spaceId === s.id}
            className={`shrink-0 rounded-full border px-5 py-3 text-xs transition ${
              spaceId === s.id
                ? "border-espresso bg-espresso text-white"
                : "border-black/10 bg-white text-espresso/65 hover:border-gold"
            }`}
          >
            {s.name}
            {!s.active ? " · Hidden" : ""}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-6 rounded-3xl bg-white p-10 text-sm text-espresso/50">
          Loading floor plans…
        </div>
      ) : !current ? (
        <div className="mt-5 rounded-3xl border border-dashed border-black/15 bg-white p-10 text-center">
          <Layers3 className="mx-auto text-gold" />
          <h2 className="mt-3 font-serif text-3xl">
            Your first dining space
          </h2>
          <p className="mt-2 text-sm text-espresso/55">
            Create a space to start arranging tables.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className={`${darkButton} mt-5`}
          >
            Create space
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_270px]">
            <section className="min-w-0 overflow-hidden rounded-[1.5rem] border border-black/10 bg-[#1c1714] shadow-xl sm:rounded-[2rem]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#211a16] px-5 py-5 sm:px-7">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[.24em] text-gold">
                    Active space
                  </p>
                  <h2 className="mt-1 break-words font-serif text-xl text-white sm:text-2xl">
                    {current.name}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-white/45">
                    <Ruler size={13} />
                    {current.length}
                    {current.unit} × {current.width}
                    {current.unit} · {currentTables.length}
                    {" "}tables · {totalSeats} seats
                  </p>
                </div>

                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={openEditSpace}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs text-white hover:border-gold/50"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (currentTables.length) {
                        flash(
                          "Space contains tables",
                          "Remove or move all tables before deleting this space.",
                          "error",
                        );
                      } else {
                        setDeleteSpace(current);
                      }
                    }}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 text-red-300 hover:bg-white/5"
                    aria-label="Delete space"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="border-b border-white/10 px-5 py-3 text-xs text-white/50 sm:px-7">
                Drag tables on desktop. On mobile,
                use <b className="text-white/75">Move</b>
                {" "}below for precise placement.
                Swipe sideways to explore the floor.
              </div>

              <div className="overflow-x-auto overscroll-x-contain p-3 sm:p-5">
                <div
                  ref={canvas}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) =>
                    void dropUnplaced(e)
                  }
                  className="relative mx-auto min-h-[490px] min-w-[760px] max-w-[1100px] rounded-2xl border border-white/5 bg-[#171310] [background-image:linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] [background-size:32px_32px]"
                  style={{
                    aspectRatio: String(ratio),
                  }}
                >
                  {placed.map((table) => (
                    <button
                      key={table.id}
                      type="button"
                      onPointerDown={(e) =>
                        pointerDown(e, table)
                      }
                      onClick={() => {
                        if (suppressClick.current) {
                          suppressClick.current = false;
                          return;
                        }
                        moveDialog(table);
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 select-none rounded-2xl border border-gold/20 bg-[#241d19]/80 p-2 text-white shadow-lg transition hover:border-gold/70 focus:outline-none focus:ring-2 focus:ring-gold"
                      style={{
                        left: `${table.x}%`,
                        top: `${table.y}%`,
                      }}
                      aria-label={`${table.name}: ${table.capacity} seats. Click to move.`}
                    >
                      <Grip
                        size={12}
                        className="mx-auto text-gold/65"
                      />
                      <TableVisual
                        table={table}
                        compact
                      />
                      <span className="block text-[10px] text-white/60">
                        {table.capacity} seats ·
                        ₹{table.deposit}
                      </span>
                    </button>
                  ))}

                  {!placed.length && (
                    <div className="absolute inset-0 grid place-items-center text-center text-white/40">
                      <div>
                        <Armchair className="mx-auto" />
                        <p className="mt-3 text-sm">
                          Add a table, then choose its position
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <aside className="min-w-0 rounded-[1.5rem] border border-black/10 bg-white p-5 sm:p-6 xl:self-start xl:rounded-[2rem]">
              <p className="text-[10px] uppercase tracking-[.23em] text-gold">
                Unplaced tables
              </p>
              <h3 className="mt-2 font-serif text-2xl">
                Ready to arrange
              </h3>
              <p className="mt-2 text-xs leading-5 text-espresso/50">
                Drag onto the plan on desktop or tap Place.
              </p>

              <div className="mt-5 space-y-3">
                {unplaced.map((table) => (
                  <div
                    key={table.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData(
                        "table",
                        table.id,
                      )
                    }
                    className="rounded-xl border border-black/5 bg-ivory p-3"
                  >
                    <b className="text-sm">
                      {table.name}
                    </b>
                    <p className="mt-1 text-xs text-espresso/45">
                      {table.capacity} seats ·
                      {" "}{table.area}
                    </p>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          moveDialog(table)
                        }
                        className="flex-1 rounded-lg bg-espresso px-3 py-2 text-xs text-white"
                      >
                        Place
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setEdit(table)
                        }
                        className="rounded-lg border border-black/10 p-2"
                        aria-label={`Edit ${table.name}`}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTable(table)
                        }
                        className="rounded-lg border border-black/10 p-2 text-red-700"
                        aria-label={`Delete ${table.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}

                {!unplaced.length && (
                  <p className="rounded-xl border border-dashed border-black/10 p-5 text-center text-xs text-espresso/40">
                    All tables are placed.
                  </p>
                )}
              </div>
            </aside>
          </div>

          <section className="mt-5 rounded-[1.5rem] border border-black/10 bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[.2em] text-gold">
                  Table inventory
                </p>
                <h3 className="mt-1 font-serif text-2xl">
                  Manage {current.name}
                </h3>
              </div>

              <span className="rounded-full bg-ivory px-3 py-2 text-xs text-espresso/50">
                {currentTables.length} tables
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {currentTables.map((table) => (
                <div
                  key={table.id}
                  className="flex min-w-0 items-center gap-3 rounded-2xl border border-black/10 p-3"
                >
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ivory font-serif text-lg">
                    {table.name.slice(0, 3)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-sm">
                      {table.name}
                    </b>
                    <p className="mt-1 text-xs text-espresso/50">
                      {table.capacity} seats ·
                      ₹{table.deposit} ·
                      {" "}{table.active ? "Active" : "Hidden"}
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        moveDialog(table)
                      }
                      aria-label={`Move ${table.name}`}
                      className="rounded-lg p-2 hover:bg-ivory"
                    >
                      <Move size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setEdit(table)
                      }
                      aria-label={`Edit ${table.name}`}
                      className="rounded-lg p-2 hover:bg-ivory"
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                </div>
              ))}

              {!currentTables.length && (
                <p className="text-sm text-espresso/45">
                  No tables yet. Select Add table to begin.
                </p>
              )}
            </div>
          </section>
        </>
      )}

      {spaceDialog && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-3 sm:p-6"
          onMouseDown={() =>
            !busy && setSpaceDialog(null)
          }
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              spaceDialog === "create"
                ? "Add dining space"
                : "Edit dining space"
            }
            onMouseDown={(e) => e.stopPropagation()}
            className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-[1.7rem] bg-ivory p-5 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[.23em] text-gold">
                  Space management
                </p>
                <h2 className="mt-2 font-serif text-3xl">
                  {spaceDialog === "create"
                    ? "Create a dining space"
                    : "Edit dining space"}
                </h2>
                <p className="mt-2 text-sm text-espresso/50">
                  Every space has its own dimensions
                  and floor plan.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSpaceDialog(null)
                }
                disabled={busy}
                aria-label="Close"
              >
                <X />
              </button>
            </div>

            <form
              onSubmit={(e) =>
                void saveSpace(e)
              }
              className="mt-6 space-y-4"
            >
              <Field title="Space name">
                <input
                  required
                  maxLength={80}
                  className={input}
                  value={spaceForm.name}
                  onChange={(e) =>
                    setSpaceForm({
                      ...spaceForm,
                      name: e.target.value,
                    })
                  }
                  placeholder="e.g. Rooftop Dining"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field title="Length">
                  <input
                    required
                    type="number"
                    min={1}
                    max={1000}
                    className={input}
                    value={spaceForm.length}
                    onChange={(e) =>
                      setSpaceForm({
                        ...spaceForm,
                        length: Number(
                          e.target.value,
                        ),
                      })
                    }
                  />
                </Field>

                <Field title="Width">
                  <input
                    required
                    type="number"
                    min={1}
                    max={1000}
                    className={input}
                    value={spaceForm.width}
                    onChange={(e) =>
                      setSpaceForm({
                        ...spaceForm,
                        width: Number(
                          e.target.value,
                        ),
                      })
                    }
                  />
                </Field>
              </div>

              <Field title="Measurement unit">
                <select
                  className={input}
                  value={spaceForm.unit}
                  onChange={(e) =>
                    setSpaceForm({
                      ...spaceForm,
                      unit: e.target.value as
                        SpaceRecord["unit"],
                    })
                  }
                >
                  <option value="m">Metres</option>
                  <option value="ft">Feet</option>
                </select>
              </Field>

              {spaceDialog === "create" ? (
                <Field title="Create empty tables (optional)">
                  <input
                    className={input}
                    type="number"
                    min={0}
                    max={200}
                    value={
                      spaceForm.initialTableCount
                    }
                    onChange={(e) =>
                      setSpaceForm({
                        ...spaceForm,
                        initialTableCount: Math.max(
                          0,
                          Math.min(
                            200,
                            Number(e.target.value) || 0,
                          ),
                        ),
                      })
                    }
                  />
                </Field>
              ) : (
                <label className="flex items-center justify-between rounded-xl border border-black/10 bg-white p-4 text-sm">
                  <span>
                    Visible for customer booking
                  </span>
                  <input
                    type="checkbox"
                    checked={spaceForm.active}
                    onChange={(e) =>
                      setSpaceForm({
                        ...spaceForm,
                        active: e.target.checked,
                      })
                    }
                  />
                </label>
              )}

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setSpaceDialog(null)
                  }
                  className="min-h-11 flex-1 rounded-xl border border-black/10 bg-white px-4 py-3 text-xs"
                >
                  Cancel
                </button>

                <button
                  disabled={
                    busy ||
                    !spaceForm.name.trim()
                  }
                  className={`${darkButton} flex-1`}
                >
                  {busy
                    ? "Saving…"
                    : spaceDialog === "create"
                      ? "Create space"
                      : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {edit && (
        <div
          className="fixed inset-0 z-[80] flex justify-end bg-black/55"
          onMouseDown={() =>
            !busy && setEdit(null)
          }
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Table setup"
            onMouseDown={(e) => e.stopPropagation()}
            className="h-full w-full max-w-md overflow-y-auto bg-ivory p-5 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[.23em] text-gold">
                  Table setup
                </p>
                <h2 className="mt-2 font-serif text-3xl">
                  {edit.id
                    ? "Edit table"
                    : "Add new table"}
                </h2>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setEdit(null)
                }
                aria-label="Close"
              >
                <X />
              </button>
            </div>

            <form
              onSubmit={(e) =>
                void saveTable(e)
              }
              className="mt-7 space-y-5"
            >
              <Field title="Table name / number">
                <input
                  className={input}
                  required
                  value={edit.name ?? ""}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      name: e.target.value,
                    })
                  }
                  placeholder="e.g. T12"
                />
              </Field>

              <Field title="Number of seats">
                <div className="mt-2 flex items-center justify-between rounded-xl border border-black/10 bg-white p-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEdit({
                        ...edit,
                        capacity: Math.max(
                          1,
                          (edit.capacity ?? 2) - 1,
                        ),
                      })
                    }
                    className="p-3"
                    aria-label="Decrease seats"
                  >
                    <Minus size={16} />
                  </button>

                  <b>{edit.capacity ?? 2}</b>

                  <button
                    type="button"
                    onClick={() =>
                      setEdit({
                        ...edit,
                        capacity: Math.min(
                          30,
                          (edit.capacity ?? 2) + 1,
                        ),
                      })
                    }
                    className="p-3"
                    aria-label="Increase seats"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </Field>

              <Field title="Space / floor">
                <select
                  className={input}
                  value={
                    edit.spaceId ?? spaceId
                  }
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      spaceId: e.target.value,
                      x: null,
                      y: null,
                    })
                  }
                >
                  {spaces.map((s) => (
                    <option
                      key={s.id}
                      value={s.id}
                    >
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field title="Area">
                <input
                  className={input}
                  value={edit.area ?? ""}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      area: e.target.value,
                    })
                  }
                  placeholder="e.g. Window Side"
                />
              </Field>

              <Field title="Reservation fee (₹)">
                <input
                  className={input}
                  type="number"
                  min={0}
                  required
                  value={edit.deposit ?? ""}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      deposit:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                  placeholder="Fee per table"
                />
              </Field>

              <Field title="Table shape">
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      "round",
                      "square",
                      "long",
                    ] as const
                  ).map((shape) => (
                    <button
                      type="button"
                      key={shape}
                      onClick={() =>
                        setEdit({
                          ...edit,
                          shape,
                        })
                      }
                      className={`rounded-xl border p-3 text-xs capitalize ${
                        edit.shape === shape
                          ? "border-gold bg-gold/10"
                          : "border-black/10 bg-white"
                      }`}
                    >
                      {shape === "long"
                        ? "Rectangle"
                        : shape}
                    </button>
                  ))}
                </div>
              </Field>

              <label className="flex items-center justify-between rounded-xl bg-white p-4 text-sm">
                <span>
                  Available for booking
                </span>
                <input
                  type="checkbox"
                  checked={
                    edit.active ?? true
                  }
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      active: e.target.checked,
                    })
                  }
                />
              </label>

              <button
                disabled={busy}
                className={`${darkButton} w-full`}
              >
                {busy
                  ? "Saving…"
                  : edit.id
                    ? "Save table"
                    : "Add to unplaced tables"}
              </button>

              {edit.id && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setDeleteTable(
                      edit as TableRecord,
                    );
                    setEdit(null);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
                  <Trash2 size={15} />
                  Delete table
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {placement && (
        <div
          className="fixed inset-0 z-[90] grid place-items-center bg-black/55 p-4"
          onMouseDown={() =>
            !busy && setPlacement(null)
          }
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Position table"
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[1.7rem] bg-ivory p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[.23em] text-gold">
                  Floor positioning
                </p>
                <h2 className="mt-2 font-serif text-3xl">
                  Move {placement.table.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setPlacement(null)
                }
                aria-label="Close"
              >
                <X />
              </button>
            </div>

            <p className="mt-3 text-sm leading-6 text-espresso/55">
              Position in percent from the left and
              top of the floor. The system prevents
              overlaps and keeps tables within the room.
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();

                if (
                  await place(
                    placement.table,
                    placement.x,
                    placement.y,
                  )
                ) {
                  setPlacement(null);
                }
              }}
              className="mt-6 space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <Field title="Left (%)">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    className={input}
                    value={placement.x}
                    onChange={(e) =>
                      setPlacement({
                        ...placement,
                        x: Number(
                          e.target.value,
                        ),
                      })
                    }
                  />
                </Field>

                <Field title="Top (%)">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    className={input}
                    value={placement.y}
                    onChange={(e) =>
                      setPlacement({
                        ...placement,
                        y: Number(
                          e.target.value,
                        ),
                      })
                    }
                  />
                </Field>
              </div>

              <button
                disabled={busy}
                className={`${darkButton} w-full`}
              >
                {busy
                  ? "Saving…"
                  : "Save position"}
              </button>
            </form>
          </div>
        </div>
      )}

      {(deleteSpace || deleteTable) && (
        <div className="fixed inset-0 z-[95] grid place-items-center bg-black/60 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-md rounded-[1.7rem] bg-ivory p-7 shadow-2xl"
          >
            <TriangleAlert
              className="text-red-700"
              size={30}
            />

            <h2 className="mt-4 font-serif text-3xl">
              Delete{" "}
              {deleteSpace?.name ||
                deleteTable?.name}
              ?
            </h2>

            <p className="mt-3 text-sm text-espresso/55">
              This action cannot be undone. The
              server will reject deletion when
              records are protected.
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDeleteSpace(null);
                  setDeleteTable(null);
                }}
                className="min-h-11 flex-1 rounded-xl border border-black/10 bg-white px-4 text-xs"
              >
                Keep
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void (
                    deleteSpace
                      ? confirmDeleteSpace()
                      : confirmDeleteTable()
                  )
                }
                className="min-h-11 flex-1 rounded-xl bg-red-700 px-4 text-xs text-white disabled:opacity-40"
              >
                {busy
                  ? "Deleting…"
                  : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
