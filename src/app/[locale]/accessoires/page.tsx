import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import AccessoryListing, { AccessoryListingSkeleton } from "@/components/listing/AccessoryListing";
import PromoBar from "@/components/PromoBar";
import { catalogText } from "@/i18n/catalog-text";
import { Link } from "@/i18n/navigation";
import { localeAlternates } from "@/i18n/seo";
import { accessoryHref, emptyAccessoryFilters, isAccessoryIndexable, parseAccessoryFilters } from "@/lib/accessories";

// Typé à la main (voir src/app/running/page.tsx) : PageProps n'est généré qu'au build.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Vêtements, chaussettes, casquettes… Filtres dans l'URL comme /running ; seuls la page complète
// et les pages « un rayon » (?type=chaussettes) sont indexées.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseAccessoryFilters(await searchParams);
  const locale = await getLocale();
  const t = await getTranslations("listing");
  const heading = catalogText(await getTranslations("catalog"), locale).accessoryHeading(f);
  const indexable = isAccessoryIndexable(f);
  return {
    title: `${heading} · Sneakly`,
    description: t("accessoryMetaDescription", { heading }),
    alternates: localeAlternates(accessoryHref(indexable ? f : { ...emptyAccessoryFilters, type: f.type.length === 1 ? f.type : [] }), locale),
    robots: indexable ? undefined : { index: false, follow: true },
  };
}

export default function AccessoriesPage({ searchParams }: Props) {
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
          <span aria-current="page">{t("accessoriesCrumb")}</span>
        </nav>
        <Suspense fallback={<AccessoryListingSkeleton />}>
          <AccessoryListing searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
