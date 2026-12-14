import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import OrderTrackingView from "@/components/account/OrderTracking";
import { redirect } from "@/i18n/navigation";
import { isOrderId } from "@/lib/checkout";
import { getSession } from "@/server/auth";
import { getCustomerOrder } from "@/server/orders";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("orderTracking");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function OrderTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <Suspense fallback={<div aria-busy="true" className="h-96 animate-pulse bg-surface" />}>
          <OrderTracking params={params} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function OrderTracking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = await getLocale();
  const t = await getTranslations("orderTracking");
  const prefix = locale === "en" ? "/en" : "";
  const session = await getSession();
  if (!session) return redirect({ href: `/connexion?retour=${prefix}/compte/commandes/${encodeURIComponent(id)}`, locale });
  const order = isOrderId(id) ? await getCustomerOrder(session.user, id) : null;
  if (!order) notFound();
  return (
    <OrderTrackingView
      order={order}
      back={{ href: "/compte", label: t("myOrders") }}
      invoiceHref={`${prefix}/compte/commandes/${order.id}/facture`}
    />
  );
}
