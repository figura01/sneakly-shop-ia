import Categories from "@/components/Categories";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Newsletter from "@/components/Newsletter";
import ProductCarousel from "@/components/ProductCarousel";
import PromoBar from "@/components/PromoBar";
import RunClubBanner from "@/components/RunClubBanner";
import ShoeFinder from "@/components/ShoeFinder";
import TechBlocks from "@/components/TechBlocks";
import { bestSellers } from "@/data/catalog";

export default function Home() {
  return (
    <>
      <PromoBar />
      <Header />
      <main>
        <Hero />
        <ShoeFinder />
        <ProductCarousel title="Meilleures ventes running" products={bestSellers} href="/running" />
        <TechBlocks />
        <RunClubBanner />
        <Categories />
        <Newsletter />
      </main>
      <Footer />
    </>
  );
}
