import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { getCurrency } from "@/server/currency";
import { getBestSellers } from "@/server/products";
import ProductCarousel from "./ProductCarousel";

// Lu en base à la requête (dans un <Suspense>), puis mis en cache quelques minutes.
// Si la base ne répond pas, la section est masquée plutôt que de faire tomber toute la page.
export default async function BestSellers() {
  let products;
  try {
    products = await getBestSellers({ currency: await getCurrency(), locale: await getLocale() });
  } catch (error) {
    unstable_rethrow(error); // laisse passer les signaux internes de Next.js (prérendu)
    console.error("Meilleures ventes indisponibles :", error);
    return null;
  }
  if (products.length === 0) return null;
  const t = await getTranslations("home");
  return <ProductCarousel title={t("bestSellers")} products={products} href="/running" />;
}

// Affiché pendant le chargement : même gabarit que le carrousel, sans saut de mise en page.
export function BestSellersSkeleton() {
  const t = useTranslations("home");
  return (
    <section aria-busy="true" className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-16 pb-8 sm:px-8">
      <h2 className="m-0 text-[32px] font-bold tracking-[-0.02em]">{t("bestSellers")}</h2>
      <div className="grid auto-cols-[minmax(240px,1fr)] grid-flow-col gap-4 overflow-hidden pb-2 sm:auto-cols-[minmax(260px,1fr)]">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <div className="aspect-square animate-pulse bg-surface" />
            <div className="h-[110px]" />
          </div>
        ))}
      </div>
    </section>
  );
}
