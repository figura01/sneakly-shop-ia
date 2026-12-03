import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import CloudinaryImage from "@/components/CloudinaryImage";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { formatPrice } from "@/lib/catalog";
import { formatOrderNumber, isOrderId } from "@/lib/checkout";
import { parseTrackingEvents, trackingLabel, trackingProblem } from "@/lib/tracking";
import { getSession } from "@/server/auth";
import { getCustomerOrder, type CustomerOrderDetail } from "@/server/orders";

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

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});
const countryNames = new Intl.DisplayNames(["fr"], { type: "region" });

async function OrderTracking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect(`/connexion?retour=/compte/commandes/${encodeURIComponent(id)}`);
  const order = isOrderId(id) ? await getCustomerOrder(session.user, id) : null;
  if (!order) notFound();

  const paid = order.status === "PAID";
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Link href="/compte" className="link-hover w-fit text-sm font-semibold text-link">
          ← Mes commandes
        </Link>
        <h1 className="m-0 text-[34px] leading-tight font-extrabold tracking-[-0.02em] sm:text-[40px]">
          Commande <span className="whitespace-nowrap">{formatOrderNumber(order.number)}</span>
        </h1>
        <p className="m-0 text-muted">Passée le {dateFormat.format(order.paidAt ?? order.createdAt)}</p>
      </div>

      {paid ? (
        <>
          <Progress order={order} />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
            <Parcel order={order} />
            <Summary order={order} />
          </div>
        </>
      ) : (
        <>
          <p className="m-0 bg-warm p-5 text-lg">
            Paiement en attente : le suivi s&apos;affichera dès que le paiement sera confirmé.
          </p>
          <Summary order={order} />
        </>
      )}
    </div>
  );
}

/** Étapes vues par le client, de la confirmation à la livraison. */
function progressSteps(order: CustomerOrderDetail) {
  const events = parseTrackingEvents(order.trackingEvents);
  const outForDelivery = events.findLast((e) => e.status === "out_for_delivery");
  const delivered = order.fulfillmentStatus === "DELIVERED" || order.trackingStatus === "delivered";
  const current = delivered
    ? 4
    : order.trackingStatus === "out_for_delivery"
      ? 3
      : order.fulfillmentStatus === "SHIPPED"
        ? 2
        : 1;
  const steps = [
    { label: "Commande confirmée", date: order.paidAt },
    { label: "En préparation", date: null },
    { label: "Expédiée", date: order.shippedAt },
    { label: "En cours de livraison", date: outForDelivery ? new Date(outForDelivery.datetime) : null },
    { label: "Livrée", date: order.deliveredAt },
  ];
  return { steps, current };
}

function Progress({ order }: { order: CustomerOrderDetail }) {
  const { steps, current } = progressSteps(order);
  return (
    <section aria-label="Avancement de la commande" className="bg-surface p-5 sm:p-7">
      <p className="m-0 mb-5 text-2xl font-extrabold">
        {current === 4 ? "Votre commande est livrée" : current === 1 ? "Nous préparons votre commande" : steps[current].label}
      </p>
      <ol className="m-0 grid list-none gap-0 p-0 sm:grid-cols-5">
        {steps.map((step, i) => {
          const done = i <= current;
          return (
            <li
              key={step.label}
              aria-current={i === current ? "step" : undefined}
              className="relative flex gap-3 pb-5 last:pb-0 sm:flex-col sm:gap-2 sm:pr-3 sm:pb-0"
            >
              {/* trait reliant à l'étape suivante : vertical sur mobile, horizontal ensuite */}
              {i < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-5 left-[11px] h-full w-0.5 sm:top-[11px] sm:left-6 sm:h-0.5 sm:w-full ${
                    i < current ? "bg-ink" : "bg-line"
                  }`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                  i === current
                    ? "border-ink bg-signal text-[#002F2F]"
                    : done
                      ? "border-ink bg-ink text-bg"
                      : "border-line bg-bg text-muted"
                }`}
              >
                {done && i < current ? "✓" : i + 1}
              </span>
              <span className="flex flex-col">
                <span className={`font-bold ${done ? "" : "text-muted"}`}>{step.label}</span>
                <span className="text-sm text-muted">
                  {step.date ? dateFormat.format(step.date) : i === current ? "En cours" : done ? "" : "À venir"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Le colis : transporteur, numéro, livraison estimée et étapes remontées par le transporteur. */
function Parcel({ order }: { order: CustomerOrderDetail }) {
  const events = parseTrackingEvents(order.trackingEvents);
  const label = trackingLabel(order.trackingStatus);
  const problem = trackingProblem(order.trackingStatus);
  const shipped = order.fulfillmentStatus === "SHIPPED" || order.fulfillmentStatus === "DELIVERED";

  return (
    <section aria-labelledby="parcel-title" className="flex flex-col gap-5 self-start border border-line p-5 sm:p-7">
      <h2 id="parcel-title" className="m-0 text-2xl font-extrabold">
        Suivi du colis
      </h2>

      {!shipped ? (
        <p className="m-0 text-lg">
          Votre commande est en cours de préparation. Vous recevrez un e-mail avec le numéro de suivi dès son expédition.
        </p>
      ) : (
        <>
          <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {label && (
              <div>
                <dt className="text-sm text-muted">Statut</dt>
                <dd className={`m-0 text-lg font-bold ${problem ? "text-[#B42318]" : ""}`}>{label}</dd>
              </div>
            )}
            {order.trackingEstDelivery && order.trackingStatus !== "delivered" && !problem && (
              <div>
                <dt className="text-sm text-muted">Livraison estimée</dt>
                <dd className="m-0 text-lg font-bold first-letter:uppercase">{dayFormat.format(order.trackingEstDelivery)}</dd>
              </div>
            )}
            {order.carrier && (
              <div>
                <dt className="text-sm text-muted">Transporteur</dt>
                <dd className="m-0 font-semibold">{order.carrier}</dd>
              </div>
            )}
            {order.trackingNumber && (
              <div>
                <dt className="text-sm text-muted">Numéro de suivi</dt>
                <dd className="m-0 font-mono font-semibold">{order.trackingNumber}</dd>
              </div>
            )}
          </dl>

          {problem && (
            <p className="m-0 bg-warm p-4">
              Le transporteur signale un incident. Écrivez-nous en indiquant {formatOrderNumber(order.number)} : nous
              faisons le point avec lui.
            </p>
          )}

          {events.length > 0 ? (
            <ol className="m-0 flex list-none flex-col p-0" aria-label="Étapes du colis">
              {events.map((e, i) => (
                <li key={`${e.datetime}-${e.status}-${e.message}`} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < events.length - 1 && (
                    <span aria-hidden="true" className="absolute top-4 left-[5px] h-full w-0.5 bg-line" />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative mt-1.5 size-3 shrink-0 rounded-full ${i === 0 ? "bg-link" : "bg-line"}`}
                  />
                  <div>
                    <p className={`m-0 ${i === 0 ? "font-bold" : "font-semibold"}`}>{e.message || trackingLabel(e.status)}</p>
                    <p className="m-0 text-sm text-muted">
                      {dateTimeFormat.format(new Date(e.datetime))}
                      {e.location ? ` · ${e.location}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="m-0 text-muted">
              Les étapes du transporteur apparaîtront ici dès qu&apos;il aura pris en charge le colis.
            </p>
          )}

          {order.trackingUrl && (
            <a
              href={order.trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="w-fit rounded-full bg-ink px-6 py-3 font-bold text-bg"
            >
              Voir chez le transporteur
            </a>
          )}
          {order.trackingUpdatedAt && (
            <p className="m-0 text-sm text-muted">Dernière mise à jour : {dateTimeFormat.format(order.trackingUpdatedAt)}</p>
          )}
        </>
      )}
    </section>
  );
}

type Address = { name?: string; line1?: string; line2?: string | null; postal_code?: string; city?: string; country?: string };

function addressLines(json: unknown) {
  if (!json || typeof json !== "object" || Array.isArray(json)) return [];
  const a = json as Address;
  return [a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.country ? (countryNames.of(a.country) ?? a.country) : null].filter(
    (l): l is string => Boolean(l && l.trim()),
  );
}

/** Articles, adresse de livraison, total et facture. */
function Summary({ order }: { order: CustomerOrderDetail }) {
  const address = addressLines(order.shippingAddress);
  return (
    <aside aria-label="Récapitulatif" className="flex flex-col gap-6">
      <section aria-labelledby="items-title" className="flex flex-col gap-4">
        <h2 id="items-title" className="m-0 text-xl font-extrabold">
          Articles
        </h2>
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {order.items.map((item) => (
            <li key={item.sku} className="flex gap-4">
              <div className="relative size-20 shrink-0 bg-surface">
                {item.image && <CloudinaryImage src={item.image} alt="" fill sizes="80px" className="object-cover" />}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link href={`/produit/${item.productSlug}`} className="link-hover font-bold">
                  {item.productName}
                </Link>
                <span className="text-sm text-muted">
                  {item.colorwayName} · {item.sizeLabel} · Qté {item.quantity}
                </span>
              </div>
              <span className="font-bold">{formatPrice(item.unitPriceCents * item.quantity, order.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-1 border-t border-line pt-4">
          <div className="flex justify-between text-muted">
            <span>Livraison</span>
            <span>{order.shippingCents === 0 ? "Offerte" : formatPrice(order.shippingCents, order.currency)}</span>
          </div>
          <div className="flex justify-between text-lg font-extrabold">
            <span>Total</span>
            <span>{formatPrice(order.totalCents, order.currency)}</span>
          </div>
        </div>
      </section>

      {address.length > 0 && (
        <section aria-labelledby="address-title" className="flex flex-col gap-2">
          <h2 id="address-title" className="m-0 text-xl font-extrabold">
            Adresse de livraison
          </h2>
          <address className="not-italic">
            {address.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </address>
        </section>
      )}

      {order.status === "PAID" && (
        <a href={`/compte/commandes/${order.id}/facture`} target="_blank" className="link-hover w-fit font-semibold text-link">
          Télécharger la facture (PDF)
        </a>
      )}
    </aside>
  );
}
