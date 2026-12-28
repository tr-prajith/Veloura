
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BookingExperience from "@/components/booking/BookingExperience";

const promises = [
  {
    icon: CalendarDays,
    title: "A place for every occasion",
    text: "Intimate tables and private dining spaces.",
  },
  {
    icon: Clock3,
    title: "Time, on your terms",
    text: "Choose your arrival and preferred duration.",
  },
  {
    icon: UtensilsCrossed,
    title: "Make dinner yours",
    text: "Explore the menu and pre-order when available.",
  },
];

export default function ReservationsPage() {
  return (
    <main className="min-h-screen overflow-x-clip bg-[#F5F0E8] text-[#211A16]">
      <Navbar />

      <section
        className="relative isolate overflow-hidden bg-[#171310] text-white"
        aria-labelledby="reservations-title"
      >
        <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_12%_28%,rgba(187,139,74,.17),transparent_52%)]" />

        <div className="pointer-events-none absolute inset-0 -z-10 opacity-[.035] [background-image:linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:110px_110px]" />

        <div className="mx-auto grid min-h-[600px] max-w-[1440px] items-center gap-12 px-5 pb-16 pt-36 sm:px-9 lg:min-h-[680px] lg:grid-cols-[.92fr_1.08fr] lg:gap-16 lg:px-14 lg:pb-24 lg:pt-40">
          <div className="relative z-10 max-w-[650px]">
            <div className="flex items-center gap-3 text-[10px] font-medium uppercase tracking-[.33em] text-[#D5AB70] sm:text-xs">
              <span className="h-px w-10 bg-[#D5AB70]" />
              The art of gathering
            </div>

            <h1
              id="reservations-title"
              className="mt-7 max-w-[680px] font-serif text-[clamp(3.25rem,7vw,6.5rem)] leading-[.98] tracking-[-.055em]"
            >
              Every table{" "}
              <span className="italic text-[#D9B57E]">
                tells
              </span>{" "}
              a story.
            </h1>

            <p className="mt-7 max-w-[460px] text-sm leading-8 text-white/65 sm:text-base">
              An intimate evening, a celebration with friends,
              or a private gathering entirely your own.
              Your next memorable moment starts here.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-5">
              <a
                href="#book-your-experience"
                className="group inline-flex min-h-14 items-center justify-center gap-4 bg-[#D4A761] px-7 text-[11px] font-semibold uppercase tracking-[.16em] text-[#171310] transition duration-300 hover:bg-[#E9C18A]"
              >
                Explore reservations
                <ArrowDownRight
                  size={18}
                  className="transition group-hover:translate-x-1 group-hover:translate-y-1"
                />
              </a>

              <Link
                href="/menu"
                className="group inline-flex min-h-12 items-center gap-2 border-b border-white/30 text-[11px] uppercase tracking-[.15em] text-white/80 transition hover:border-[#D4A761] hover:text-[#D4A761]"
              >
                View the menu
                <ArrowUpRight
                  size={16}
                  className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </div>

            <div className="mt-11 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/10 pt-6 text-[11px] text-white/50">
              <span className="flex items-center gap-2">
                <Check size={14} className="text-[#D4A761]" />
                Live availability
              </span>

              <span className="flex items-center gap-2">
                <Check size={14} className="text-[#D4A761]" />
                Flexible dining
              </span>

              <span className="flex items-center gap-2">
                <Check size={14} className="text-[#D4A761]" />
                Private events
              </span>
            </div>
          </div>

          <div
            className="relative mx-auto hidden h-[480px] w-full max-w-[650px] lg:block xl:h-[540px]"
            aria-hidden="true"
          >
            <div className="absolute inset-x-[10%] bottom-[2%] top-[1%] overflow-hidden rounded-t-[180px] border border-[#D4A761]/20 bg-[#34251B] shadow-[0_35px_90px_rgba(0,0,0,.4)]">
              <img
                src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1500&q=85"
                alt=""
                className="h-full w-full object-cover brightness-[.78] saturate-[.83]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#171310]/65 via-transparent to-[#171310]/10" />
            </div>

            <div className="absolute -bottom-5 -left-5 h-[180px] w-[165px] overflow-hidden border-[6px] border-[#171310] shadow-2xl xl:h-[210px] xl:w-[195px]">
              <img
                src="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=700&q=85"
                alt=""
                className="h-full w-full object-cover"
              />
            </div>

            <div className="absolute -right-1 top-9 flex h-32 w-32 flex-col items-center justify-center rounded-full border border-[#D4A761]/60 bg-[#1D1713]/90 text-center shadow-2xl backdrop-blur-sm xl:h-36 xl:w-36">
              <Sparkles
                size={19}
                className="text-[#D4A761]"
              />
              <span className="mt-2 font-serif text-xl italic text-[#E8C18B]">
                Veloura
              </span>
              <span className="mt-1 text-[8px] uppercase tracking-[.2em] text-white/60">
                Dining House
              </span>
            </div>

            <span className="absolute -right-4 bottom-4 font-serif text-7xl italic text-[#D4A761]/20">
              V.
            </span>
          </div>
        </div>

        <div className="border-t border-white/10 bg-white/[.035]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 text-[9px] uppercase tracking-[.25em] text-white/45 sm:px-9 lg:px-14">
            <span>Veloura · Modern Dining House</span>
            <span className="hidden sm:inline">
              Thoughtfully reserved, beautifully experienced
            </span>
            <a
              href="#book-your-experience"
              className="text-[#D4A761]"
            >
              Discover ↓
            </a>
          </div>
        </div>
      </section>

      <section className="border-b border-[#211A16]/10 bg-[#EDE5D9]">
        <div className="mx-auto grid max-w-[1440px] gap-0 px-5 py-7 sm:px-9 md:grid-cols-3 lg:px-14">
          {promises.map(
            ({ icon: Icon, title, text }, index) => (
              <div
                key={title}
                className={`flex items-start gap-4 py-4 md:px-7 ${
                  index > 0
                    ? "border-t border-[#211A16]/10 md:border-l md:border-t-0"
                    : ""
                } ${index === 0 ? "md:pl-0" : ""}`}
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#BA955F]/40 text-[#A37B46]">
                  <Icon size={19} strokeWidth={1.5} />
                </span>

                <div>
                  <h2 className="font-serif text-lg">
                    {title}
                  </h2>
                  <p className="mt-1 text-xs leading-6 text-[#211A16]/55">
                    {text}
                  </p>
                </div>
              </div>
            ),
          )}
        </div>
      </section>

      <section
        id="book-your-experience"
        className="relative scroll-mt-5 px-4 pb-20 pt-16 sm:px-7 sm:pt-20 lg:px-10 lg:pb-28"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(ellipse_at_top,rgba(209,177,132,.19),transparent_70%)]" />

        <div className="relative mx-auto max-w-[1280px]">
          <div className="mx-auto mb-10 max-w-[780px] text-center sm:mb-14">
            <div className="flex items-center justify-center gap-3 text-[10px] uppercase tracking-[.3em] text-[#A67A3E]">
              <span className="h-px w-9 bg-[#B98D52]" />
              The reservation experience
              <span className="h-px w-9 bg-[#B98D52]" />
            </div>

            <h2 className="mt-5 font-serif text-4xl leading-[1.08] tracking-[-.04em] sm:text-5xl lg:text-[64px]">
              Your occasion,{" "}
              <span className="italic text-[#9B7145]">
                beautifully
              </span>{" "}
              arranged.
            </h2>

            <p className="mx-auto mt-5 max-w-[580px] text-sm leading-7 text-[#211A16]/55">
              Reserve one or several tables for dining,
              or request an entire space for a private event.
            </p>
          </div>

          <BookingExperience />
        </div>
      </section>

      <section className="bg-[#211A16] px-5 py-10 text-white sm:px-9 lg:px-14">
        <div className="mx-auto grid max-w-[1200px] gap-6 md:grid-cols-3">
          <div className="flex items-center gap-4">
            <Clock3
              size={22}
              className="shrink-0 text-[#D4A761]"
            />
            <p className="text-sm leading-6 text-white/65">
              Availability checked for your selected duration.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <ShieldCheck
              size={22}
              className="shrink-0 text-[#D4A761]"
            />
            <p className="text-sm leading-6 text-white/65">
              Booking details reviewed before confirmation.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <Check
              size={22}
              className="shrink-0 text-[#D4A761]"
            />
            <p className="text-sm leading-6 text-white/65">
              Secure payment when online checkout is required.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
