import Footer from "../../components/Footer";
import Navbar from "../../components/Navbar";
import PageHero from "../../components/PageHero";

const images = [
  "1529692236671-f1f6cf9683ba",
  "1559339352-11d035aa65de",
  "1516211697506-8360dbcfe9a4",
  "1547592180-85f173990554",
  "1569058242253-92a9c755a0ec",
  "1552566626-52f8b828add9",
];

export default function GalleryPage() {
  return (
    <>
      <Navbar />
      <PageHero
        eyebrow="Inside Veloura"
        title="Food, fire, room, ritual."
        image="https://images.unsplash.com/photo-1516211697506-8360dbcfe9a4?auto=format&fit=crop&w=2000&q=88"
      />

      <main className="bg-espresso p-4 md:p-8">
        <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2">
          {images.map((id, index) => (
            <img
              key={id}
              src={`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=88`}
              alt={`Veloura gallery image ${index + 1}`}
              className={`w-full object-cover transition duration-700 hover:scale-[0.985] ${
                index % 3 === 0 ? "h-[650px]" : "h-[440px]"
              }`}
            />
          ))}
        </div>
      </main>

      <Footer />
    </>
  );
}
