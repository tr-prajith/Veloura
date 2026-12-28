"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock3, MapPin, ShieldCheck, Users } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

type SafeReservation = {
  id: string;
  status: string;
  date: string;
  time: string;
  guests: number;
  tableName: string;
  area: string;
  deposit: number;
  canCancel: boolean;
  cancellationCutoffMinutes: number;
  verified: boolean;
  paymentStatus?:string;
  paymentExpiresAt?: string;
  foodTotal?:number;
  preorder?:{status:string;total:number;items:{name:string;quantity:number;unitPrice:number}[]};
};

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayCheckout = {
  open: () => void;
  on: (
    event: string,
    handler: (response: unknown) => void,
  ) => void;
};

let razorpayScriptPromise: Promise<void> | null = null;

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();

  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise<void>(
      (resolve, reject) => {
        const script = document.createElement("script");
        script.src =
          "https://checkout.razorpay.com/v1/checkout.js";
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () =>
          reject(new Error("Unable to load secure checkout."));
        document.body.appendChild(script);
      },
    ).catch((error) => {
      razorpayScriptPromise = null;
      throw error;
    });
  }

  return razorpayScriptPromise;
}

export default function ManageBookingPage() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [reservation, setReservation] = useState<SafeReservation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reason, setReason] = useState("");
  const [otp, setOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  async function requestOtp() {
    if (!reference || !email || busy) return;
    setBusy(true);setError("");setOtpMessage("");
    try {const r=await fetch("/api/manage-reservation/otp/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference,email})});const j=await r.json();if(!r.ok)throw new Error(j.error);setOtpRequested(true);setOtpMessage(j.message);}
    catch(e){setError(e instanceof Error?e.message:"Verification unavailable");}
    finally{setBusy(false)}
  }
  async function verifyOtp() {
    setBusy(true);setError("");
    try{const r=await fetch("/api/manage-reservation/otp/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference,email,code:otp})});const j=await r.json();if(!r.ok)throw new Error(j.error);setToken(j.data.token);setOtpRequested(false);setOtp("");await lookup({reference,token:j.data.token});window.history.replaceState(null,"",`/manage-booking?reference=${encodeURIComponent(reference)}&token=${encodeURIComponent(j.data.token)}`);}
    catch(e){setError(e instanceof Error?e.message:"Verification failed");}finally{setBusy(false)}
  }

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const ref = query.get("reference") || "";
    const secureToken = query.get("token") || "";
    if (!ref || !secureToken) return;
    setReference(ref);
    setToken(secureToken);
    void lookup({ reference: ref, token: secureToken });
  }, []);

  async function lookup(payload?: { reference: string; token?: string; email?: string }) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/manage-reservation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload ?? { reference, email }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "Reservation could not be found.");
      setReservation(json.data);
    } catch (e) {
      setReservation(null);
      setError(e instanceof Error ? e.message : "Reservation could not be found.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    await lookup();
  }

  async function resumePayment() {
    if (!reservation || !token || busy) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        "/api/manage-reservation/payment",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reference: reservation.id,
            token,
          }),
        },
      );

      const json = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          json.error || "Payment could not be resumed.",
        );
      }

      await loadRazorpay();

      if (!window.Razorpay) {
        throw new Error("Secure checkout is unavailable.");
      }

      const checkout = new window.Razorpay({
        key: json.data.keyId,
        amount: json.data.amount,
        currency: json.data.currency,
        order_id: json.data.orderId,
        name: "Restaurant reservation",
        description: `Reservation ${reservation.id}`,
        retry: { enabled: true },
        handler: async (payment: RazorpayResponse) => {
          try {
            const verification = await fetch(
              "/api/payments/verify",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(payment),
              },
            );

            const result = await verification
              .json()
              .catch(() => ({}));

            if (!verification.ok) {
              throw new Error(
                result.error ||
                  "Payment verification failed.",
              );
            }

            if (
              result.data?.paymentStatus !== "Paid" ||
              result.data?.status === "Cancelled"
            ) {
              throw new Error(
                "Payment did not secure this reservation. Check the latest booking and refund status.",
              );
            }

            await lookup({
              reference: reservation.id,
              token,
            });
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : "Payment verification failed.",
            );
            await lookup({
              reference: reservation.id,
              token,
            });
          }
        },
        modal: {
          ondismiss: () => {
            void lookup({
              reference: reservation.id,
              token,
            });
          },
        },
      });

      checkout.open();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Payment could not be resumed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!reservation || !token || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/manage-reservation/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: reservation.id, token, reason }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "Cancellation could not be completed.");
      setReservation(json.data);
      setConfirmCancel(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cancellation could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <Navbar />
    <div className="h-28 bg-espresso" />
    <main className="min-h-screen bg-ivory px-5 pb-20 pt-16 text-espresso lg:px-10 lg:pt-20">
      <div className="mx-auto max-w-5xl">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[.3em] text-gold">Manage booking</p>
          <h1 className="mt-4 font-serif text-3xl sm:text-4xl lg:text-5xl">Your reservation, without the guesswork.</h1>
          <p className="mt-4 text-sm leading-7 text-black/55">Check the latest restaurant status using your booking reference and email. A secure manage link from the confirmation screen also enables eligible online cancellation.</p>
        </div>

        <div className="mt-10 grid gap-7 lg:grid-cols-[.9fr_1.1fr]">
          <section className="rounded-[2rem] border border-black/10 bg-white p-5 sm:p-7 shadow-sm">
            <div className="flex items-center gap-3 text-gold"><ShieldCheck size={18}/><span className="text-[10px] uppercase tracking-[.25em]">Secure lookup</span></div>
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block text-sm">Booking reference<input value={reference} onChange={(e)=>setReference(e.target.value.toUpperCase())} required placeholder="VEL-XXXXXXXX" className="control mt-2"/></label>
              <label className="block text-sm">Email used for booking<input value={email} onChange={(e)=>setEmail(e.target.value)} type="email" required placeholder="name@example.com" className="control mt-2"/></label>
              <button disabled={busy} className="w-full rounded-xl bg-espresso px-5 py-4 text-xs uppercase tracking-[.18em] text-white disabled:opacity-50">{busy?"Checking…":"Find reservation"}</button>
            </form>
            <div className="mt-5 rounded-xl border border-black/10 bg-ivory p-4">
              <p className="text-sm font-medium">Lost your secure cancellation link?</p>
              <p className="mt-1 text-xs text-black/50">Verify the booking email with a one-time code to restore access.</p>
              <button type="button" onClick={requestOtp} disabled={busy||!reference||!email} className="mt-3 rounded-lg bg-espresso px-4 py-2 text-xs text-white disabled:opacity-40">Email verification code</button>
              {otpMessage&&<p className="mt-3 text-xs text-black/60">{otpMessage}</p>}
              {otpRequested&&<div className="mt-3 flex flex-wrap gap-2"><input aria-label="Six-digit verification code" inputMode="numeric" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g, ""))} placeholder="6-digit code" className="control max-w-[170px]"/><button type="button" disabled={busy||otp.length!==6} onClick={verifyOtp} className="rounded-lg bg-gold px-4 py-2 text-xs text-espresso disabled:opacity-40">Verify</button></div>}
            </div>
            {error && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
            <p className="mt-5 text-xs leading-5 text-black/40">For privacy, lookup failures do not reveal whether a booking reference or email exists. Online cancellation requires the secure manage link issued when the reservation was created.</p>
          </section>

          <section className="rounded-[2rem] bg-espresso p-5 sm:p-7 text-white shadow-2xl">
            {!reservation ? (
              <div className="grid min-h-[220px] place-items-center text-center text-white/45"><div><CalendarDays className="mx-auto"/><p className="mt-4 text-sm">Your live reservation status will appear here.</p></div></div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[10px] uppercase tracking-[.26em] text-gold">{reservation.id}</p><h2 className="mt-2 font-serif text-3xl">Reservation {reservation.status.toLowerCase()}</h2></div><span className={`rounded-full px-3 py-2 text-[10px] uppercase tracking-wider ${reservation.status==="Confirmed"?"bg-emerald-400/15 text-emerald-200":reservation.status==="Cancelled"?"bg-red-400/15 text-red-200":"bg-gold/15 text-gold"}`}>{reservation.status}</span></div>
                <div className="mt-7 grid gap-4 border-y border-white/10 py-6 text-sm sm:grid-cols-2">
                  <Info icon={<CalendarDays size={15}/>} label="Date" value={reservation.date}/>
                  <Info icon={<Clock3 size={15}/>} label="Time" value={reservation.time}/>
                  <Info icon={<Users size={15}/>} label="Guests" value={`${reservation.guests} ${reservation.guests===1?"guest":"guests"}`}/>
                  <Info icon={<MapPin size={15}/>} label="Table" value={`${reservation.tableName} · ${reservation.area}`}/>
                </div>
                {reservation.paymentStatus === "Pending" &&
                  reservation.verified &&
                  token &&
                  reservation.status !== "Cancelled" &&
                  reservation.status !== "Completed" && (
                    <button
                      type="button"
                      onClick={resumePayment}
                      disabled={busy}
                      className="mt-5 w-full cursor-pointer rounded-xl bg-gold px-5 py-4 text-xs font-semibold uppercase tracking-[.16em] text-espresso transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy ? "Please wait…" : "Resume secure payment"}
                    </button>
                  )}
                <div className="mt-5 rounded-xl bg-white/5 p-4 text-xs text-white/70"><p>Payment status: <strong className="text-gold">{reservation.paymentStatus||"Not required"}</strong></p>{reservation.preorder&&<p className="mt-2">Food pre-order: {reservation.preorder.status} · ₹{reservation.preorder.total}</p>}{reservation.paymentStatus==="RefundPending"&&<p className="mt-2 text-amber-200">Refund processing requires payment-provider confirmation. Please contact the restaurant if it remains pending.</p>}</div>
                <p className="mt-5 text-xs leading-5 text-white/45">Reservation fee: ₹{reservation.deposit}. The restaurant controls confirmation. Refresh this page or look up the booking again to see the latest status.</p>
                {reservation.canCancel && reservation.verified && reservation.status !== "Cancelled" && <button onClick={()=>setConfirmCancel(true)} className="mt-6 rounded-xl border border-red-300/25 px-5 py-3 text-xs uppercase tracking-wider text-red-200 transition hover:bg-red-400/10">Cancel reservation</button>}
                {reservation.canCancel && !reservation.verified && <p className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-white/50">To cancel online, open the secure Manage Booking link supplied on your original confirmation screen. If you no longer have it, contact the restaurant.</p>}
                {!reservation.canCancel && reservation.status !== "Cancelled" && <p className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-white/50">Online cancellation is unavailable for this reservation. Please contact the restaurant for assistance.</p>}
                <Link href="/reservations" className="mt-6 inline-block text-xs uppercase tracking-wider text-gold">Make another reservation →</Link>
              </>
            )}
          </section>
        </div>
      </div>

      {confirmCancel && reservation && <div className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-5 backdrop-blur-sm"><div className="w-full max-w-md rounded-[2rem] bg-[#fffaf2] p-7 text-espresso shadow-2xl"><p className="text-[10px] uppercase tracking-[.28em] text-red-700">Cancellation</p><h2 className="mt-2 font-serif text-3xl">Cancel {reservation.id}?</h2><p className="mt-3 text-sm leading-6 text-black/55">This releases the table for other guests. This action should only be used by the person who owns the secure manage link.</p><textarea value={reason} onChange={(e)=>setReason(e.target.value)} maxLength={300} placeholder="Reason (optional)" className="control mt-5 min-h-24 resize-none"/><div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button onClick={()=>setConfirmCancel(false)} disabled={busy} className="rounded-xl border px-5 py-3 text-sm">Keep reservation</button><button onClick={cancel} disabled={busy} className="rounded-xl bg-red-700 px-5 py-3 text-sm text-white disabled:opacity-50">{busy?"Cancelling…":"Confirm cancellation"}</button></div></div></div>}
    </main>
    <Footer />
    </>
  );
}

function Info({icon,label,value}:{icon:React.ReactNode;label:string;value:string}){return <div><span className="flex items-center gap-2 text-white/35">{icon}{label}</span><b className="mt-1 block font-normal text-white/85">{value}</b></div>}
