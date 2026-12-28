"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { name: "Menu", href: "/menu" },
  { name: "Our Story", href: "/about" },
  { name: "Gallery", href: "/gallery" },
  { name: "Manage Booking", href: "/manage-booking" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [restaurantName,setRestaurantName]=useState("Veloura");
  useEffect(()=>{fetch("/api/public").then(r=>r.ok?r.json():null).then(j=>{if(j?.data?.settings?.restaurantName)setRestaurantName(j.data.settings.restaurantName)}).catch(()=>{})},[]);
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="absolute inset-x-0 top-0 z-50 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-7 lg:px-10">
        <Link
          href="/"
          aria-current={pathname === "/" ? "page" : undefined}
          className={`font-serif text-2xl tracking-[0.22em] transition ${pathname === "/" ? "text-gold" : "hover:text-gold"}`}
        >
          {restaurantName}
        </Link>

        <nav className="hidden items-center gap-9 text-xs uppercase tracking-[0.22em] md:flex" aria-label="Primary navigation">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.name}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`relative py-2 transition after:absolute after:inset-x-0 after:-bottom-1 after:h-px after:origin-left after:bg-gold after:transition-transform ${
                  active
                    ? "text-gold after:scale-x-100"
                    : "after:scale-x-0 hover:text-gold hover:after:scale-x-100"
                }`}
              >
                {link.name}
              </Link>
            );
          })}
          <Link
            href="/reservations"
            aria-current={isActive("/reservations") ? "page" : undefined}
            className={`border px-5 py-3 transition ${
              isActive("/reservations")
                ? "border-gold bg-gold text-espresso"
                : "border-white/40 hover:border-gold hover:bg-gold hover:text-espresso"
            }`}
          >
            Book a table
          </Link>
        </nav>

        <button
          type="button"
          className="rounded-full p-2 transition hover:bg-white/10 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {open && (
        <nav className="mx-5 border border-white/15 bg-espresso/95 p-6 shadow-2xl backdrop-blur md:hidden" aria-label="Mobile navigation">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`block border-b border-white/10 py-4 text-sm uppercase tracking-[0.2em] transition ${active ? "text-gold" : "text-white/80 hover:text-gold"}`}
              >
                {link.name}
              </Link>
            );
          })}
          <Link href="/reservations" onClick={()=>setOpen(false)} className="mt-4 block rounded-xl bg-gold px-5 py-4 text-center text-xs uppercase tracking-wider text-espresso">Book a table</Link>
        </nav>
      )}
    </header>
  );
}
