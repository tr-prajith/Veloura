"use client";

import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChefHat,
  Flame,
  Leaf,
  Quote,
} from "lucide-react";
import MenuShowcase from "../MenuShowcase";
import Reveal from "../Reveal";

const images = {
  hero: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=2000&q=88",
  plate:
    "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1400&q=88",
  chef: "https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=1200&q=88",
  room: "https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1400&q=88",
};

const features = [
  {
    Icon: Flame,
    title: "Live fire",
    description: "Wood, charcoal and patience shape the kitchen.",
  },
  {
    Icon: Leaf,
    title: "Season-led",
    description: "Small farms and growers decide what comes next.",
  },
  {
    Icon: ChefHat,
    title: "Open kitchen",
    description: "See the craft, hear the fire, stay for the rhythm.",
  },
];

export default function HomeSections() {
  return (
    <main>
      <section className="grain relative min-h-[100svh] overflow-hidden bg-espresso text-white">
        <div
          className="absolute inset-0 bg-cover bg-center transition duration-[2s] hover:scale-[1.015]"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(10,8,7,.84), rgba(10,8,7,.18)), url(${images.hero})`,
          }}
        />

        <div className="relative mx-auto flex min-h-[100svh] max-w-7xl items-end px-6 pb-20 pt-36 lg:px-10 lg:pb-24">
          <div className="max-w-4xl">
            <p className="mb-5 text-xs uppercase tracking-[0.38em] text-gold">
              Modern dining · fire & season
            </p>
            <h1 className="font-serif text-6xl leading-[0.92] sm:text-7xl lg:text-[108px]">
              A quiet kind
              <br />
              <i className="font-normal">of remarkable.</i>
            </h1>

            <div className="mt-9 flex flex-wrap items-center gap-6">
              <Link
                href="/reservations"
                className="group flex items-center gap-4 bg-gold px-6 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-espresso"
              >
                Reserve your table
                <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-1 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/menu"
                className="border-b border-white/50 pb-2 text-xs uppercase tracking-[0.2em]"
              >
                Explore the menu
              </Link>
            </div>
          </div>

          <div className="absolute bottom-10 right-10 hidden text-right lg:block">
            <p className="text-xs uppercase tracking-[0.25em] text-white/45">Tonight</p>
            <p className="mt-2 font-serif text-xl">Dinner · 5:30 — 11:30</p>
          </div>
        </div>
      </section>

      <section className="overflow-hidden bg-ivory py-24 lg:py-36">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <Reveal className="grid items-center gap-14 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs uppercase tracking-[0.3em] text-gold">The philosophy</p>
              <h2 className="mt-5 font-serif text-5xl leading-[1.03] lg:text-7xl">
                Produce first.
                <br />
                Fire second.
                <br />
                <i>Nothing extra.</i>
              </h2>
              <p className="mt-7 max-w-md text-sm leading-7 text-black/60">
                Our menu moves with the market and the weather. Familiar ingredients are
                treated with restraint, cooked over flame, and served without unnecessary
                theatre.
              </p>
              <Link
                href="/about"
                className="mt-8 inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em]"
              >
                Our story
                <ArrowDownRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="relative lg:col-span-7">
              <img
                src={images.plate}
                alt="Seasonal plated dish"
                className="h-[560px] w-full object-cover"
              />
              <div className="absolute -bottom-8 -left-8 hidden h-40 w-40 items-center justify-center rounded-full bg-olive text-center text-xs uppercase leading-5 tracking-[0.2em] text-white lg:flex">
                Seasonal
                <br />
                Kitchen
                <br />
                MMXXVI
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <MenuShowcase />

      <section className="bg-ivory py-24 lg:py-36">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="grid gap-5 md:grid-cols-3">
            {features.map(({ Icon, title, description }) => (
              <Reveal
                key={title}
                className="border border-black/10 p-8 transition duration-500 hover:-translate-y-2 hover:bg-white hover:shadow-2xl"
              >
                <Icon className="h-7 w-7 text-gold" />
                <h3 className="mt-16 font-serif text-3xl">{title}</h3>
                <p className="mt-4 text-sm leading-7 text-black/55">{description}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section
        className="relative min-h-[720px] bg-cover bg-fixed bg-center text-white"
        style={{
          backgroundImage: `linear-gradient(rgba(15,12,10,.45), rgba(15,12,10,.75)), url(${images.room})`,
        }}
      >
        <div className="mx-auto flex min-h-[720px] max-w-7xl items-end px-6 pb-20 lg:px-10">
          <Reveal className="max-w-3xl">
            <Quote className="mb-7 h-9 w-9 text-gold" />
            <p className="font-serif text-4xl leading-tight md:text-6xl">
              “A room that slows the evening down — and food that knows exactly when to
              speak.”
            </p>
            <p className="mt-6 text-xs uppercase tracking-[0.25em] text-white/55">
              The Table Journal · Editor&apos;s note
            </p>
          </Reveal>
        </div>
      </section>

      <section className="bg-espresso py-24 text-white lg:py-32">
        <div className="mx-auto grid max-w-7xl gap-14 px-6 lg:grid-cols-2 lg:px-10">
          <Reveal>
            <img
              src={images.chef}
              alt="Chef in kitchen"
              className="h-[620px] w-full object-cover grayscale transition duration-700 hover:grayscale-0"
            />
          </Reveal>

          <Reveal className="flex flex-col justify-center">
            <p className="text-xs uppercase tracking-[0.3em] text-gold">Chef Mara Vell</p>
            <h2 className="mt-5 font-serif text-5xl leading-tight lg:text-7xl">
              Cooking that remembers <i>where it came from.</i>
            </h2>
            <p className="mt-7 max-w-lg text-sm leading-7 text-white/55">
              Veloura is built on a simple idea: exceptional ingredients need confidence,
              not complication. Our kitchen works closely with growers, fishers and makers
              to build a menu that changes naturally.
            </p>
            <Link
              href="/about"
              className="mt-9 inline-flex w-fit border-b border-gold pb-2 text-xs uppercase tracking-[0.2em]"
            >
              Meet the team
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="bg-gold px-6 py-20 text-espresso">
        <Reveal className="mx-auto flex max-w-7xl flex-col justify-between gap-8 md:flex-row md:items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.3em]">Your table is waiting</p>
            <h2 className="mt-3 font-serif text-5xl md:text-6xl">Make an evening of it.</h2>
          </div>
          <Link
            href="/reservations"
            className="group flex w-fit items-center gap-4 border border-espresso px-7 py-4 text-xs font-semibold uppercase tracking-[0.2em] transition hover:bg-espresso hover:text-white"
          >
            Reserve now
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Reveal>
      </section>
    </main>
  );
}
