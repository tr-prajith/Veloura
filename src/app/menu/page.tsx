import Footer from "../../components/Footer";
import MenuShowcase from "../../components/MenuShowcase";
import Navbar from "../../components/Navbar";
import PageHero from "../../components/PageHero";

export default function MenuPage() {
  return (
    <>
      <Navbar />
      <PageHero
        eyebrow="Seasonal menu"
        title="Dinner, led by the market."
        image="https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=2000&q=88"
      />
      <MenuShowcase />
      <Footer />
    </>
  );
}
