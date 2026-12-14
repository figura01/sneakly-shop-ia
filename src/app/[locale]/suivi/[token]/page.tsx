import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import OrderTrackingView from "@/components/account/OrderTracking";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { verifyOrderTrackingToken } from "@/server/order-links";
import { getTrackedOrder } from "@/server/orders";

// Page de suivi ouverte depuis l'e-mail de commande, sans connexion : le jeton signé tient lieu de clé.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("orderTracking");
  return {
    title: t("metaTitle"),
    robots: { index: false, follow: false },
    // le jeton ne doit pas fuiter vers les sites liés (transporteur, réseaux sociaux…)
    referrer: "no-referrer",
  };
}

export default function PublicOrderTrackingPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <Suspense fallback={<div aria-busy="true" className="h-96 animate-pulse bg-surface" />}>
          <Tracking params={params} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Tracking({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const orderId = verifyOrderTrackingToken(decodeURIComponent(token));
  const order = orderId ? await getTrackedOrder(orderId) : null;
  if (!order) notFound();
  const prefix = (await getLocale()) === "en" ? "/en" : "";
  return <OrderTrackingView order={order} invoiceHref={`${prefix}/suivi/${token}/facture`} />;
}
