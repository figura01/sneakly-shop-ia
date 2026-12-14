import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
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
import { getPathname } from "@/i18n/navigation";
import { localeAlternates } from "@/i18n/seo";
import { absoluteUrl } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: localeAlternates("/", await getLocale()) };
}

export default async function Home() {
  const locale = await getLocale();
  const t = await getTranslations("meta");
  const url = absoluteUrl(getPathname({ href: "/", locale }));
  // Identité de la boutique pour les moteurs de recherche (nom du site dans les résultats)
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "WebSite", name: "Sneakly", url, inLanguage: locale },
    { "@context": "https://schema.org", "@type": "OnlineStore", name: "Sneakly", url, description: t("storeDescription") },
  ];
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
