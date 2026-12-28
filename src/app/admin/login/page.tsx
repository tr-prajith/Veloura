"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState(false);

  useEffect(() => {
    fetch("/api/auth/setup")
      .then((r) => r.json())
      .then((j) => setSetup(Boolean(j.data?.setupRequired)))
      .catch(() => setError("Unable to verify administrator setup."));
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData(e.currentTarget);
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (json.setupRequired) setSetup(true);
        setError(json.error || "Sign in failed.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-[100dvh] overflow-x-hidden bg-[#171310] text-white">
      <div className="mx-auto grid min-h-[100dvh] max-w-7xl lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative hidden overflow-hidden border-r border-white/10 p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(199,154,82,.18),transparent_35%),radial-gradient(circle_at_85%_80%,rgba(53,66,56,.28),transparent_40%)]" />
          <div className="relative"><p className="font-serif text-2xl tracking-[.22em]">VELOURA</p><p className="mt-2 text-[10px] uppercase tracking-[.32em] text-white/35">Restaurant administration</p></div>
          <div className="relative max-w-xl"><p className="text-xs uppercase tracking-[.3em] text-[#c79a52]">Private workspace</p><h1 className="mt-5 font-serif text-6xl leading-[1.02]">Run every service with quiet confidence.</h1><p className="mt-6 max-w-lg text-sm leading-7 text-white/45">Reservations, dining spaces, tables, menu and operating rules live behind one protected administrator account.</p></div>
          <div className="relative flex items-center gap-3 text-xs text-white/35"><ShieldCheck size={16} className="text-[#c79a52]"/>Signed session · HttpOnly cookie · protected admin APIs</div>
        </section>

        <section className="flex min-h-[100dvh] items-center justify-center px-5 py-8 sm:px-8 lg:py-10">
          <div className="w-full max-w-md">
            <Link href="/" className="mb-8 inline-block font-serif text-xl tracking-[.2em] lg:hidden">VELOURA</Link>
            <div className="rounded-[2rem] border border-white/10 bg-white/[.055] p-7 shadow-[0_30px_100px_rgba(0,0,0,.35)] backdrop-blur sm:p-9">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#c79a52]/30 bg-[#c79a52]/10 text-[#c79a52]"><LockKeyhole size={19}/></div>
              <p className="mt-7 text-[10px] uppercase tracking-[.3em] text-[#c79a52]">Administrator access</p>
              <h2 className="mt-3 font-serif text-4xl">Welcome back.</h2>
              <p className="mt-3 text-sm leading-6 text-white/45">Sign in with the administrator account created during protected first-run setup.</p>

              {setup && <div className="mt-6 rounded-2xl border border-[#c79a52]/25 bg-[#c79a52]/10 p-4 text-sm"><b>First-time setup required.</b><p className="mt-1 text-white/50">Create the restaurant administrator before signing in.</p><Link href="/admin/setup" className="mt-3 inline-flex items-center gap-2 text-xs uppercase tracking-wider text-[#c79a52]">Open secure setup <ArrowRight size={14}/></Link></div>}

              <form onSubmit={submit} className="mt-7 space-y-4">
                <label className="block text-xs text-white/45">Admin email<input name="email" type="email" required autoComplete="username" placeholder="owner@restaurant.com" className="control-dark mt-2 text-white placeholder:text-white/25"/></label>
                <label className="block text-xs text-white/45">Password<input name="password" type="password" required autoComplete="current-password" placeholder="Enter your password" className="control-dark mt-2 text-white placeholder:text-white/25"/></label>
                {error && <p className="rounded-xl border border-red-300/15 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
                <button disabled={busy||setup} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#c79a52] px-5 py-4 text-xs font-semibold uppercase tracking-[.18em] text-[#171310] transition hover:bg-[#d7aa67] disabled:cursor-not-allowed disabled:opacity-40">{busy?"Signing in…":"Sign in"}<ArrowRight size={14}/></button>
              </form>
            </div>
            <p className="mt-5 text-center text-[10px] uppercase tracking-[.22em] text-white/25">Veloura secure administration</p>
          </div>
        </section>
      </div>
    </main>
  );
}
