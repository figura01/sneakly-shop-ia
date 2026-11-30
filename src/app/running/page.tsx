import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import ShoeListing, { BASE, ShoeListingSkeleton } from "@/components/listing/ShoeListing";
import PromoBar from "@/components/PromoBar";
import { emptyFilters, headingFor, hrefFor, isIndexable, parseFilters } from "@/lib/listing";

// Les filtres sont dans l'URL (?terrain=route&taille=42…) : liens partageables, retour arrière naturel,
// et une vraie page indexable par terrain. Les combinaisons plus fines sont en noindex.
export async function generateMetadata({ searchParams }: PageProps<"/running">): Promise<Metadata> {
  const f = parseFilters(await searchParams);
  const heading = headingFor(f);
  const indexable = isIndexable(f);
  return {
    title: `${heading} · Sneakly`,
    description: `${heading} : filtrez par terrain, amorti, pointure et prix. Livraison offerte et retours gratuits pour les membres.`,
    alternates: { canonical: hrefFor(BASE, indexable ? f : { ...emptyFilters, terrain: f.terrain.length === 1 ? f.terrain : [] }) },
    robots: indexable ? undefined : { index: false, follow: true },
  };
}

export default function RunningPage({ searchParams }: PageProps<"/running">) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-20 sm:px-8">
        <nav aria-label="Fil d'Ariane" className="mb-4 text-sm text-muted">
          <Link href="/" className="link-hover text-muted">
            Accueil
          </Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">Running</span>
        </nav>
        <Suspense fallback={<ShoeListingSkeleton />}>
          <ShoeListing searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
