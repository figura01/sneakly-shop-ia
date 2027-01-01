import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import EmbeddedPayment from "@/components/checkout/EmbeddedPayment";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { Link, redirect } from "@/i18n/navigation";
import { isOrderId } from "@/lib/checkout";
import { canAccessCheckout } from "@/server/checkout-access";
import { getPaymentPage, type PaymentPage } from "@/server/orders";
import { getStripePublishableKey } from "@/server/stripe";
import { backToCart } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payment");
  return { title: t("metaTitle"), robots: { index: false } };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Paiement intégré au site : /paiement?commande=… (adresse donnée par « Commander » sur le panier).
// Le formulaire est celui de Stripe (Embedded Checkout), affiché dans la page aux couleurs de Sneakly.
export default function PaymentPageRoute({ searchParams }: Props) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1100px] px-4 pt-8 pb-14 sm:px-8">
        <Suspense fallback={<Loading />}>
          <Payment searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Payment({ searchParams }: Props) {
  const { commande } = await searchParams;
  const orderId = typeof commande === "string" && isOrderId(commande) ? commande : null;
  const locale = await getLocale();
  const t = await getTranslations("payment");

  let page: PaymentPage = { status: "not-found" };
  if (orderId) {
    try {
      // Commande d'un autre navigateur ou d'un autre compte : même réponse que si elle n'existait pas
      if (await canAccessCheckout(orderId)) page = await getPaymentPage(orderId, locale);
    } catch (error) {
      unstable_rethrow(error); // erreurs internes de Next.js (rendu dynamique) : à laisser passer
      console.error(`Page de paiement de la commande ${orderId} :`, error);
      return (
        <Notice title={t("unavailableTitle")}>{t("unavailableText")}</Notice>
      );
    }
  }

  // Déjà payée (ou paiement en cours de validation) : confirmation dans la modale du catalogue
  if (page.status === "complete") redirect({ href: `/running?paiement=${encodeURIComponent(page.sessionId)}`, locale });

  if (page.status !== "open") {
    return (
      <Notice title={page.status === "closed" ? t("expiredTitle") : t("notFoundTitle")}>
        {page.status === "closed" ? t("expiredText") : page.status === "unconfigured" ? t("unconfigured") : t("notFoundText")}
      </Notice>
    );
  }

  const publishableKey = getStripePublishableKey()!; // vérifiée par getPaymentPage
  const expires = page.expiresAt?.toLocaleTimeString(locale === "en" ? "en-GB" : "fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">{t("title")}</h1>
          <p className="mt-2 mb-0 text-muted">
            {t("order", { number: page.orderNumber })}
            {expires ? ` · ${t("reservedUntil", { time: expires })}` : ""}
          </p>
        </div>
        <form action={backToCart.bind(null, orderId!, locale)}>
          <button type="submit" className="cursor-pointer rounded-full border border-ink px-5 py-2.5 font-bold text-ink">
            ← {t("editCart")}
          </button>
        </form>
      </div>
      {page.shippingTo && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 bg-surface p-5">
          <div>
            <p className="m-0 text-sm font-bold tracking-[0.06em] text-link uppercase">{t("shipTo")}</p>
            <p className="m-0 mt-1">{page.shippingTo.join(", ")}</p>
          </div>
          <Link href="/compte/profil?retour=panier" className="link-hover text-sm font-semibold text-link">
            {t("changeAddress")}
          </Link>
        </div>
      )}
      <div className="rounded-sm border border-line bg-white py-6">
        <EmbeddedPayment publishableKey={publishableKey} clientSecret={page.clientSecret} locale={locale} />
      </div>
      <p className="mt-4 mb-0 text-sm text-muted">
        {t("secure")}
      </p>
    </>
  );
}

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-4">
      <div className="h-10 w-56 animate-pulse bg-surface" />
      <div className="h-[640px] animate-pulse bg-surface" />
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTranslations("payment");
  return (
    <div className="flex flex-col items-start gap-5 py-10">
      <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">{title}</h1>
      <p className="m-0 max-w-[60ch] text-lg text-muted">{children}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/panier" className="rounded-full bg-signal px-7 py-3.5 text-lg font-bold text-[#002F2F]">
          {t("backToCart")}
        </Link>
        <Link href="/running" className="rounded-full border border-ink px-7 py-3.5 text-lg font-bold text-ink">
          {t("continue")}
        </Link>
      </div>
    </div>
  );
}
