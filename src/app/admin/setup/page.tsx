"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";

export default function Setup() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [configured, setConfigured] = useState(true);

  useEffect(() => {
    fetch("/api/auth/setup")
      .then((r) => r.json())
      .then((j) => {
        const required = Boolean(j.data?.setupRequired);
        setAllowed(required);
        setConfigured(Boolean(j.data?.setupKeyConfigured));
        if (!required) router.replace("/admin/login");
      })
      .catch(() => setError("Unable to check secure setup status."));
  }, [router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !configured) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") || "");
    const confirm = String(form.get("confirm") || "");
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setupKey: form.get("setupKey"), name: form.get("name"), email: form.get("email"), password }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) return setError(json.error || "Setup failed.");
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setError("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  if (allowed === null) return <main className="grid min-h-[100dvh] place-items-center bg-[#171310] text-sm text-white/50">Checking protected setup…</main>;

  return (
    <main className="min-h-[100dvh] overflow-x-hidden bg-[#171310] text-white">
      <div className="mx-auto grid min-h-[100dvh] max-w-7xl lg:grid-cols-[.9fr_1.1fr]">
        <section className="relative hidden overflow-hidden border-r border-white/10 p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(199,154,82,.2),transparent_35%),radial-gradient(circle_at_80%_85%,rgba(53,66,56,.3),transparent_42%)]"/>
          <div className="relative"><p className="font-serif text-2xl tracking-[.22em]">VELOURA</p><p className="mt-2 text-[10px] uppercase tracking-[.32em] text-white/35">Protected installation</p></div>
          <div className="relative max-w-lg"><p className="text-xs uppercase tracking-[.3em] text-[#c79a52]">One-time owner setup</p><h1 className="mt-5 font-serif text-6xl leading-[1.02]">Create the only account that can open the restaurant.</h1><p className="mt-6 text-sm leading-7 text-white/45">The private setup key proves you control the deployment. Once the first administrator is created, this setup locks automatically.</p></div>
          <div className="relative flex items-center gap-3 text-xs text-white/35"><ShieldCheck size={16} className="text-[#c79a52]"/>Password protected with scrypt · setup key never stored in the browser</div>
        </section>

        <section className="flex min-h-[100dvh] items-center justify-center px-5 py-6 sm:px-8 lg:py-8">
          <div className="w-full max-w-lg">
            <Link href="/" className="mb-6 inline-block font-serif text-xl tracking-[.2em] lg:hidden">VELOURA</Link>
            <div className="rounded-[2rem] border border-white/10 bg-white/[.055] p-7 shadow-[0_30px_100px_rgba(0,0,0,.35)] backdrop-blur sm:p-8">
              <div className="flex items-center justify-between gap-4"><div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#c79a52]/30 bg-[#c79a52]/10 text-[#c79a52]"><KeyRound size={18}/></div><span className="rounded-full border border-white/10 px-3 py-2 text-[9px] uppercase tracking-[.2em] text-white/35">Runs once</span></div>
              <p className="mt-6 text-[10px] uppercase tracking-[.3em] text-[#c79a52]">Protected first-run setup</p>
              <h2 className="mt-3 font-serif text-4xl">Create administrator.</h2>
              <p className="mt-3 text-sm leading-6 text-white/45">Use the private setup key from <code className="text-white/70">.env.local</code>, then choose the owner's sign-in credentials.</p>

              {!configured && <div className="mt-5 rounded-2xl border border-red-300/15 bg-red-400/10 p-4 text-sm text-red-200"><b>Setup is not ready.</b><p className="mt-1 text-red-100/65">Add <code>ADMIN_SETUP_KEY</code> to <code>.env.local</code> in the same folder as <code>package.json</code>, then restart the server.</p></div>}

              <form onSubmit={submit} className="mt-6 grid gap-3 sm:grid-cols-2">
                <label className="sm:col-span-2 text-xs text-white/45">Private setup key<input name="setupKey" type="password" required autoComplete="off" placeholder="Private installation key" className="control-dark mt-2 text-white placeholder:text-white/25"/></label>
                <label className="text-xs text-white/45">Administrator name<input name="name" required placeholder="Restaurant owner" className="control-dark mt-2 text-white placeholder:text-white/25"/></label>
                <label className="text-xs text-white/45">Admin email<input name="email" type="email" required autoComplete="username" placeholder="owner@restaurant.com" className="control-dark mt-2 text-white placeholder:text-white/25"/></label>
                <label className="text-xs text-white/45">Password<input name="password" type="password" minLength={10} required autoComplete="new-password" placeholder="10+ characters" className="control-dark mt-2 text-white placeholder:text-white/25"/></label>
                <label className="text-xs text-white/45">Confirm password<input name="confirm" type="password" minLength={10} required autoComplete="new-password" placeholder="Repeat password" className="control-dark mt-2 text-white placeholder:text-white/25"/></label>
                {error && <p className="sm:col-span-2 rounded-xl border border-red-300/15 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
                <button disabled={busy||!configured} className="sm:col-span-2 mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#c79a52] px-5 py-4 text-xs font-semibold uppercase tracking-[.18em] text-[#171310] transition hover:bg-[#d7aa67] disabled:cursor-not-allowed disabled:opacity-40">{busy?"Creating…":"Create administrator"}<ArrowRight size={14}/></button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
