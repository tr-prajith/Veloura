import Footer from "../../components/Footer";
import Navbar from "../../components/Navbar";
import PageHero from "../../components/PageHero";

const stats = [
  { value: "28", label: "Seats" },
  { value: "14", label: "Growers" },
  { value: "8", label: "Years" },
];

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <PageHero
        eyebrow="Our story"
        title="Rooted here. Looking forward."
        image="https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=2000&q=88"
      />

      <main className="bg-ivory px-6 py-24 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-16 lg:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-gold">Since 2018</p>
            <h2 className="mt-5 font-serif text-5xl lg:text-7xl">
              A dining room built around <i>curiosity.</i>
            </h2>
          </div>

          <div className="space-y-6 text-base leading-8 text-black/60">
            <p>
              Veloura began as twelve seats beside a tiny open kitchen. The idea was never
              to chase novelty. It was to make food that felt clear, generous and connected
              to its place.
            </p>
            <p>
              Today, that same kitchen philosophy guides every service: buy thoughtfully,
              waste less, cook with fire, and let the ingredient remain recognizable.
            </p>

            <div className="grid grid-cols-3 gap-4 pt-8 text-center">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <b className="font-serif text-4xl text-espresso">{stat.value}</b>
                  <p className="mt-2 text-xs uppercase tracking-widest">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
