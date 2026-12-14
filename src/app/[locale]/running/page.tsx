import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import PaymentReturn from "@/components/checkout/PaymentReturn";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import ShoeListing, { BASE, ShoeListingSkeleton } from "@/components/listing/ShoeListing";
import PromoBar from "@/components/PromoBar";
import { catalogText } from "@/i18n/catalog-text";
import { Link } from "@/i18n/navigation";
import { localeAlternates } from "@/i18n/seo";
import { emptyFilters, hrefFor, isIndexable, parseFilters } from "@/lib/listing";

// Typé à la main plutôt qu'avec PageProps<"/running"> : ce type global n'est généré qu'au build,
// et la CI vérifie les types avant de builder.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Les filtres sont dans l'URL (?terrain=route&taille=42…) : liens partageables, retour arrière naturel,
// et une vraie page indexable par terrain. Les combinaisons plus fines sont en noindex.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseFilters(await searchParams);
  const locale = await getLocale();
  const t = await getTranslations("listing");
  const heading = catalogText(await getTranslations("catalog"), locale).shoeHeading(f);
  const indexable = isIndexable(f);
  return {
    title: `${heading} · Sneakly`,
    description: t("shoeMetaDescription", { heading }),
    alternates: localeAlternates(hrefFor(BASE, indexable ? f : { ...emptyFilters, terrain: f.terrain.length === 1 ? f.terrain : [] }), locale),
    robots: indexable ? undefined : { index: false, follow: true },
  };
}

export default function RunningPage({ searchParams }: Props) {
  const t = useTranslations("listing");
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-20 sm:px-8">
        <nav aria-label={t("breadcrumb")} className="mb-4 text-sm text-muted">
          <Link href="/" className="link-hover text-muted">
            {t("home")}
          </Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">{t("runningCrumb")}</span>
        </nav>
        <Suspense fallback={<ShoeListingSkeleton />}>
          <ShoeListing searchParams={searchParams} />
        </Suspense>
        {/* Retour de Stripe après paiement (?paiement=cs_…) : modale de confirmation */}
        <Suspense fallback={null}>
          <PaymentReturn searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
