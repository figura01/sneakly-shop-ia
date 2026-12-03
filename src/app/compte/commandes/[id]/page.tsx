import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import OrderTrackingView from "@/components/account/OrderTracking";
import { isOrderId } from "@/lib/checkout";
import { getSession } from "@/server/auth";
import { getCustomerOrder } from "@/server/orders";

export const metadata: Metadata = {
  title: "Suivi de commande · Sneakly",
  robots: { index: false },
};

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
  const session = await getSession();
  if (!session) redirect(`/connexion?retour=/compte/commandes/${encodeURIComponent(id)}`);
  const order = isOrderId(id) ? await getCustomerOrder(session.user, id) : null;
  if (!order) notFound();
  return (
    <OrderTrackingView
      order={order}
      back={{ href: "/compte", label: "Mes commandes" }}
      invoiceHref={`/compte/commandes/${order.id}/facture`}
    />
  );
}
