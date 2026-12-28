"use client";

import { motion } from "framer-motion";
import { ArrowRight, Clock, MapPin, Star } from "lucide-react";
import MenuShowcase from "./MenuShowcase";

const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.7 },
};

const experienceItems = [
  {
    number: "01",
    title: "Quiet luxury",
    text: "A warm, editorial visual language with generous spacing.",
  },
  {
    number: "02",
    title: "Responsive",
    text: "Designed to feel intentional from mobile through desktop.",
  },
  {
    number: "03",
    title: "Easy to edit",
    text: "Simple components and fixed data with no unnecessary architecture.",
  },
];

export default function Home() {
  return (
    <main>
      <section
        id="home"
        className="relative flex min-h-screen items-end overflow-hidden bg-espresso text-ivory"
      >
        <div
          className="absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(circle at 78% 25%, #6b5332 0, transparent 30%), radial-gradient(circle at 20% 80%, #354238 0, transparent 34%)",
          }}
        />
        <div className="absolute right-[8%] top-[18%] h-72 w-72 rounded-full border border-gold/30 md:h-[430px] md:w-[430px]" />

        <div className="relative mx-auto w-full max-w-7xl px-6 pb-20 pt-36 md:pb-28">
          <motion.p
            {...reveal}
            className="mb-5 text-xs uppercase tracking-[0.45em] text-gold"
          >
            Seasonal • Intimate • Modern
          </motion.p>

          <motion.h1
            {...reveal}
            className="max-w-4xl font-serif text-6xl leading-[0.95] md:text-8xl"
          >
            An evening worth <span className="italic text-gold">remembering.</span>
          </motion.h1>

          <motion.div
            {...reveal}
            className="mt-8 flex flex-wrap items-center gap-5"
          >
            <a
              href="#menu"
              className="group flex items-center gap-3 rounded-full bg-gold px-6 py-3 font-medium text-espresso"
            >
              Explore menu
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </a>
            <span className="text-sm text-ivory/60">
              Fine dining, without the stiffness.
            </span>
          </motion.div>
        </div>
      </section>

      <section id="story" className="bg-ivory py-24">
        <motion.div
          {...reveal}
          className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-2 md:items-center"
        >
          <div>
            <p className="mb-4 text-xs uppercase tracking-[0.4em] text-olive">
              Our story
            </p>
            <h2 className="font-serif text-5xl leading-tight">
              Ingredients with a past. Plates with a point of view.
            </h2>
          </div>

          <div className="space-y-5 text-lg leading-8 text-espresso/65">
            <p>
              Veloura is a fictional premium restaurant concept created as a
              ready-to-customize Next.js template. The visual system balances
              warmth, restraint and subtle motion.
            </p>
            <div className="flex gap-8 pt-3">
              <span className="flex items-center gap-2">
                <Star className="h-4 w-4 text-gold" />
                Seasonal menu
              </span>
              <span className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-gold" />
                Dinner daily
              </span>
            </div>
          </div>
        </motion.div>
      </section>

      <MenuShowcase />

      <section id="experience" className="bg-ivory py-24">
        <motion.div {...reveal} className="mx-auto max-w-7xl px-6">
          <div className="rounded-[2rem] bg-espresso p-8 text-ivory md:p-14">
            <p className="text-xs uppercase tracking-[0.4em] text-gold">
              The experience
            </p>

            <div className="mt-8 grid gap-10 md:grid-cols-3">
              {experienceItems.map((item) => (
                <div key={item.number}>
                  <span className="text-gold">{item.number}</span>
                  <h3 className="mt-5 font-serif text-2xl">{item.title}</h3>
                  <p className="mt-3 leading-7 text-ivory/55">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </section>

      <section id="contact" className="bg-gold py-24">
        <motion.div
          {...reveal}
          className="mx-auto max-w-5xl px-6 text-center"
        >
          <MapPin className="mx-auto mb-6" />
          <p className="text-xs uppercase tracking-[0.4em]">Reservations</p>
          <h2 className="mt-5 font-serif text-5xl md:text-7xl">
            Your table is waiting.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-espresso/65">
            Demo reservation section. Connect your preferred booking service or
            backend when customizing the template.
          </p>
          <button className="mt-8 rounded-full bg-espresso px-7 py-3 text-ivory transition hover:-translate-y-1">
            Book an evening
          </button>
        </motion.div>
      </section>
    </main>
  );
}
