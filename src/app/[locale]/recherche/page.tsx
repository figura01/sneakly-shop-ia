import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import SearchResults, { SearchResultsSkeleton } from "@/components/search/SearchResults";
import { parseSearchParams } from "@/lib/search";

// Typé à la main (voir src/app/running/page.tsx) : PageProps n'est généré qu'au build.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Pages de résultats : jamais indexées (contenu dupliqué des pages liste), mais les liens sont suivis.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = parseSearchParams(await searchParams);
  const t = await getTranslations("search");
  return {
    title: q ? t("metaTitleQuery", { q }) : t("metaTitle"),
    robots: { index: false, follow: true },
  };
}

export default function SearchPage({ searchParams }: Props) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-20 sm:px-8">
        <Suspense fallback={<SearchResultsSkeleton />}>
          <SearchResults searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
