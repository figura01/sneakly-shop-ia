import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import AccessoryListing, { AccessoryListingSkeleton } from "@/components/listing/AccessoryListing";
import PromoBar from "@/components/PromoBar";
import { accessoryHeading, accessoryHref, emptyAccessoryFilters, isAccessoryIndexable, parseAccessoryFilters } from "@/lib/accessories";

// Typé à la main (voir src/app/running/page.tsx) : PageProps n'est généré qu'au build.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Vêtements, chaussettes, casquettes… Filtres dans l'URL comme /running ; seuls la page complète
// et les pages « un rayon » (?type=chaussettes) sont indexées.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseAccessoryFilters(await searchParams);
  const heading = accessoryHeading(f);
  const indexable = isAccessoryIndexable(f);
  return {
    title: `${heading} · Sneakly`,
    description: `${heading} : t-shirts techniques, shorts, chaussettes et casquettes. Filtrez par taille et prix. Livraison offerte et retours gratuits pour les membres.`,
    alternates: {
      canonical: accessoryHref(indexable ? f : { ...emptyAccessoryFilters, type: f.type.length === 1 ? f.type : [] }),
    },
    robots: indexable ? undefined : { index: false, follow: true },
  };
}

export default function AccessoriesPage({ searchParams }: Props) {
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
          <span aria-current="page">Accessoires</span>
        </nav>
        <Suspense fallback={<AccessoryListingSkeleton />}>
          <AccessoryListing searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
