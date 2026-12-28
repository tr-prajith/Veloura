"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const footerLinks = [
  { name: "Menu", href: "/menu" },
  { name: "Story", href: "/about" },
  { name: "Gallery", href: "/gallery" },
  { name: "Reservations", href: "/reservations" },
  { name: "Manage Booking", href: "/manage-booking" },
];

export default function Footer() {
  const [details,setDetails]=useState({name:"Veloura",address:"",phone:"",email:""});
  useEffect(()=>{fetch("/api/public").then(r=>r.ok?r.json():null).then(j=>{const s=j?.data?.settings;if(s)setDetails({name:s.restaurantName||"Veloura",address:s.restaurantAddress||"",phone:s.contactPhone||"",email:s.contactEmail||""})}).catch(()=>{})},[]);
  return (
    <footer className="bg-espresso px-6 py-16 text-ivory">
      <div className="mx-auto grid max-w-7xl gap-12 border-b border-white/10 pb-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="font-serif text-3xl tracking-[0.2em]">{details.name}</div>
          <p className="mt-5 max-w-md text-sm leading-7 text-white/55">
            Season-led plates, intimate rooms and the quiet theatre of an open kitchen. A
            modern dining house built around fire, produce and time.
          </p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Explore</p>
          {footerLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="mt-4 block text-sm text-white/65 hover:text-white"
            >
              {link.name}
            </Link>
          ))}
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Visit</p>
          <p className="mt-4 text-sm leading-7 text-white/65">
            {details.address || "Set your restaurant address in Admin Settings"}
            <br />
            {details.phone}
            <br />
            {details.email}
          </p>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 pt-8 text-xs text-white/35 md:flex-row">
        <span>© {new Date().getFullYear()} {details.name}</span>
        <span><Link href="/privacy" className="hover:text-white">Privacy</Link> · <Link href="/terms" className="hover:text-white">Terms & cancellation</Link></span>
        <span>Next.js · Tailwind · TypeScript</span>
      </div>
    </footer>
  );
}
