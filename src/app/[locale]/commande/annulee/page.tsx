import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { Link } from "@/i18n/navigation";
import { isOrderId } from "@/lib/checkout";
import { canAccessCheckout } from "@/server/checkout-access";
import { abandonCheckout } from "@/server/orders";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payment");
  return { title: t("canceledMetaTitle"), robots: { index: false } };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Retour depuis Stripe sans payer (« ← » sur la page de paiement) : /commande/annulee?commande=…
// La session Stripe est fermée et le stock réservé est rendu tout de suite (sans attendre la fin de la session).
export default function CanceledPage({ searchParams }: Props) {
  const t = useTranslations("payment");
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <div className="flex flex-col items-start gap-5 py-10">
          <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">{t("canceledTitle")}</h1>
          <Suspense fallback={<p className="m-0 h-7 w-80 animate-pulse bg-surface" />}>
            <Status searchParams={searchParams} />
          </Suspense>
          <div className="flex flex-wrap gap-3">
            <Link href="/panier" className="rounded-full bg-signal px-7 py-3.5 text-lg font-bold text-[#002F2F]">
              {t("backToCart")}
            </Link>
            <Link href="/running" className="rounded-full border border-ink px-7 py-3.5 text-lg font-bold text-ink">
              {t("continue")}
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

async function Status({ searchParams }: Props) {
  const { commande } = await searchParams;
  const t = await getTranslations("payment");
  let status = null;
  if (typeof commande === "string" && isOrderId(commande)) {
    try {
      if (await canAccessCheckout(commande)) status = await abandonCheckout(commande);
    } catch (error) {
      unstable_rethrow(error); // erreurs internes de Next.js (rendu dynamique) : à laisser passer
      console.error(`Annulation de la commande ${commande} :`, error);
    }
  }
  return (
    <p className="m-0 max-w-[60ch] text-lg text-muted">
      {status === "PAID" ? t("canceledButPaid") : t("canceledText")}
    </p>
  );
}
