import type { Metadata } from "next";
import { trackingLabel } from "@/lib/tracking";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import SignOutButton from "@/components/account/SignOutButton";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { formatPrice } from "@/lib/catalog";
import { formatOrderNumber } from "@/lib/checkout";
import { getSession, isAdmin } from "@/server/auth";
import { listCustomerOrders, type CustomerOrder } from "@/server/orders";

/** Suivi d'expédition vu par le client. */
const fulfillmentLabels = {
  UNFULFILLED: "En préparation",
  PREPARING: "En préparation",
  SHIPPED: "Expédiée",
  DELIVERED: "Livrée",
} as const;

export const metadata: Metadata = {
  title: "Mon compte · Sneakly",
  robots: { index: false },
};

export default function ComptePage() {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <Suspense fallback={<div aria-busy="true" className="h-72 animate-pulse bg-surface" />}>
          <Account />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Account() {
  const session = await getSession();
  // Cookie expiré ou session révoquée (le proxy ne vérifie que la présence du cookie)
  if (!session) redirect("/connexion?retour=/compte");
  const { user } = session;
  const orders = await listCustomerOrders(user);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm font-bold tracking-[0.08em] text-link uppercase">Mon compte</p>
          <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">Bonjour {firstName(user.name)}</h1>
          <p className="m-0 text-lg text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/compte/profil" className="rounded-full border border-ink px-6 py-3 font-bold text-ink">
            Mon profil et mes adresses
          </Link>
          {isAdmin(user) && (
            <Link href="/admin" className="rounded-full bg-ink px-6 py-3 font-bold text-bg">
              Administration
            </Link>
          )}
          <SignOutButton />
        </div>
      </div>

      <section aria-labelledby="orders-title" className="flex flex-col gap-5">
        <h2 id="orders-title" className="m-0 text-2xl font-extrabold">
          Mes commandes
        </h2>
        {orders.length === 0 ? (
          <div className="flex flex-col items-start gap-4 bg-surface p-6">
            <p className="m-0 text-lg">Vous n&apos;avez pas encore passé de commande.</p>
            <Link href="/running" className="rounded-full bg-signal px-6 py-3 font-bold text-[#002F2F]">
              Découvrir les chaussures
            </Link>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const statusLabel = { PAID: "Payée", PENDING: "En attente de paiement", CANCELED: "Annulée" } as const;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

function OrderRow({ order }: { order: CustomerOrder }) {
  const count = order.items.reduce((sum, i) => sum + i.quantity, 0);
  return (
    <li className="flex flex-col gap-3 border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="m-0 text-lg font-bold">
          <Link href={`/compte/commandes/${order.id}`} className="link-hover">
            Commande {formatOrderNumber(order.number)}
          </Link>
          <span
            className={`ml-3 inline-block rounded-full px-3 py-0.5 align-middle text-sm font-semibold ${
              order.status === "PAID" ? "bg-surface text-ink" : "bg-warm text-ink"
            }`}
          >
            {statusLabel[order.status]}
          </span>
        </p>
        <p className="m-0 text-sm text-muted">
          {dateFormat.format(order.paidAt ?? order.createdAt)} · {count} article{count > 1 ? "s" : ""} :{" "}
          {order.items.map((i) => i.productName).join(", ")}
        </p>
      </div>
      <div className="flex flex-col gap-1 sm:items-end">
        <p className="m-0 text-xl font-extrabold">{formatPrice(order.totalCents, order.currency)}</p>
        {order.status === "PAID" && (
          <>
            <p className="m-0 text-sm text-muted">
              {fulfillmentLabels[order.fulfillmentStatus]}
              {order.trackingNumber && ` · ${[order.carrier, order.trackingNumber].filter(Boolean).join(" ")}`}
            </p>
            {order.trackingStatus && <p className="m-0 text-sm font-semibold">Colis : {trackingLabel(order.trackingStatus)}</p>}
            <Link href={`/compte/commandes/${order.id}`} className="link-hover text-sm font-semibold text-link">
              Suivre ma commande
            </Link>
            <a href={`/compte/commandes/${order.id}/facture`} target="_blank" className="link-hover text-sm font-semibold text-link">
              Télécharger la facture (PDF)
            </a>
          </>
        )}
      </div>
    </li>
  );
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "";
}
