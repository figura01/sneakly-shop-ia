import type { Metadata } from "next";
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
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Identité de la boutique pour les moteurs de recherche (nom du site dans les résultats)
const jsonLd = [
  { "@context": "https://schema.org", "@type": "WebSite", name: "Sneakly", url: absoluteUrl("/") },
  { "@context": "https://schema.org", "@type": "OnlineStore", name: "Sneakly", url: absoluteUrl("/"), description: "Sneakers urbaines et chaussures de running" },
];

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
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
