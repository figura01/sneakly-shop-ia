import { Suspense } from "react";
import BestSellers, { BestSellersSkeleton } from "@/components/BestSellers";
import Categories from "@/components/Categories";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Newsletter from "@/components/Newsletter";
import PromoBar from "@/components/PromoBar";
import RunClubBanner from "@/components/RunClubBanner";
import ShoeFinder from "@/components/ShoeFinder";
import TechBlocks from "@/components/TechBlocks";

export default function Home() {
  return (
    <>
      <PromoBar />
      <Header />
      <main>
        <Hero />
        <ShoeFinder />
        <Suspense fallback={<BestSellersSkeleton />}>
          <BestSellers />
        </Suspense>
        <TechBlocks />
        <RunClubBanner />
        <Categories />
        <Newsletter />
      </main>
      <Footer />
    </>
  );
}
