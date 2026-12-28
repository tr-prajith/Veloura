"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  Clock3,
  LayoutDashboard,
  Menu as MenuIcon,
  Settings,
  Table2,
  UtensilsCrossed,
} from "lucide-react";
import { ReactNode, useEffect, useMemo, useState } from "react";
import type { RestaurantSettings } from "@/types/domain";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/reservations", label: "Reservations", icon: CalendarDays },
  { href: "/admin/menu", label: "Menu", icon: MenuIcon },
  { href: "/admin/tables", label: "Floor & Tables", icon: Table2 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function todaysHours(settings: RestaurantSettings | null) {
  if (!settings) return { label: "Loading hours…", open: false };
  if (settings.is24Hours) return { label: "Open 24 hours", open: true };
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const special = settings.specialDates?.find((x) => x.date === date);
  if (special?.closed) return { label: "Closed today", open: false };
  const day = now.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
  const base = settings.openingHours?.[day];
  const hours = special && !special.closed && special.open && special.close
    ? { closed: false, open: special.open, close: special.close }
    : base;
  if (!hours || hours.closed) return { label: "Closed today", open: false };
  const toMinutes = (value: string) => {
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  };
  const current = now.getHours() * 60 + now.getMinutes();
  let start = toMinutes(hours.open);
  let end = toMinutes(hours.close);
  let active = false;
  if (end > start) active = current >= start && current < end;
  else active = current >= start || current < end;
  return { label: `${hours.open} – ${hours.close}`, open: active };
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => setSettings(j.data))
      .catch(() => setSettings(null));
  }, []);

  const today = useMemo(() => todaysHours(settings), [settings]);
  const isActive = (href: string) => href === "/admin" ? pathname === href : pathname.startsWith(href);

  return (
    <div className="min-h-screen bg-[#f3ede3] text-[#171310]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-white/10 bg-[#171310] text-white lg:flex">
        <div className="border-b border-white/10 px-8 py-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c99b58]/50 bg-[#c99b58]/10">
              <UtensilsCrossed size={18} className="text-[#c99b58]" />
            </span>
            <div>
              <p className="font-serif text-xl tracking-[0.18em]">VELOURA</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-white/40">Restaurant admin</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-2 px-4 py-7">
          {links.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm transition-all duration-300 ${
                  active
                    ? "bg-[#c99b58] text-[#171310] shadow-[0_12px_30px_rgba(201,155,88,0.18)]"
                    : "text-white/60 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="m-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <div className="flex items-center gap-2 text-[#c99b58]">
            <Clock3 size={16} />
            <span className="text-xs uppercase tracking-[0.18em]">Today</span>
          </div>
          <p className="mt-3 font-serif text-2xl">{today.label}</p>
          <p className={`mt-1 text-xs ${today.open ? "text-emerald-300/75" : "text-white/40"}`}>
            {today.open ? "Reservations are currently open" : "Reservations are currently closed"}
          </p>
        </div>

        <Link
          href="/"
          className="m-4 mt-0 flex items-center gap-2 px-4 py-3 text-xs uppercase tracking-[0.18em] text-white/40 transition hover:text-white"
        >
          <ChevronLeft size={15} />
          View restaurant
        </Link>
      </aside>

      <div className="lg:pl-72">
        <div className="border-b border-[#171310]/10 bg-[#f3ede3]/95 px-5 py-4 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Link href="/admin" className="shrink-0 font-serif text-lg tracking-[0.15em]">VELOURA</Link>
            <nav className="flex gap-2 overflow-x-auto" aria-label="Admin navigation">
              {links.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-full border p-2.5 transition ${active ? "border-gold bg-gold text-espresso" : "border-[#171310]/10"}`}
                  >
                    <Icon size={16} />
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <main className="mx-auto max-w-[1500px] p-5 md:p-8 xl:p-10">{children}</main>
      </div>
    </div>
  );
}
