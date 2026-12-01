import Link from "next/link";
import { formatPrice } from "@/lib/catalog";
import type { OrderSummary } from "@/server/orders";
import CloudinaryImage from "../CloudinaryImage";

type Address = { name?: string | null; line1?: string | null; line2?: string | null; postal_code?: string | null; city?: string | null; country?: string | null };

// Récapitulatif d'une commande : articles, totaux et adresse de livraison.
export default function OrderRecap({ order }: { order: OrderSummary }) {
  const address = (order.shippingAddress ?? null) as Address | null;
  const country = address?.country ? new Intl.DisplayNames(["fr"], { type: "region" }).of(address.country) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <ul className="m-0 list-none border-t border-line p-0 pt-5">
        {order.items.map((item) => (
          <li key={item.sku} className="flex gap-4 border-b border-line py-4 first:pt-0">
            <Link
              href={`/produit/${item.productSlug}`}
              tabIndex={-1}
              aria-hidden="true"
              className="relative aspect-square w-24 shrink-0 overflow-hidden bg-surface"
            >
              {item.image && <CloudinaryImage src={item.image} alt="" fill sizes="96px" className="object-cover" />}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/produit/${item.productSlug}`} className="link-hover text-lg leading-tight font-bold text-ink">
                  {item.productName}
                </Link>
                <span className="shrink-0 font-bold">{formatPrice(item.unitPriceCents * item.quantity, order.currency)}</span>
              </div>
              <p className="m-0 text-sm text-muted">{item.colorwayName}</p>
              <p className="m-0 text-sm text-muted">
                {item.sizeLabel} · Quantité {item.quantity}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <aside className="flex flex-col gap-4 self-start bg-surface p-6">
        <dl className="m-0 flex flex-col gap-2">
          <div className="flex justify-between">
            <dt>Sous-total</dt>
            <dd className="m-0 font-semibold">{formatPrice(order.subtotalCents, order.currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Livraison</dt>
            <dd className="m-0 font-semibold">{order.shippingCents === 0 ? "Offerte" : formatPrice(order.shippingCents, order.currency)}</dd>
          </div>
          <div className="mt-2 flex justify-between border-t border-border pt-3 text-xl font-extrabold">
            <dt>Total</dt>
            <dd className="m-0">{formatPrice(order.totalCents, order.currency)}</dd>
          </div>
        </dl>
        <p className="m-0 text-sm text-muted">TVA incluse.</p>
        {address?.line1 && (
          <div className="border-t border-border pt-4 text-sm">
            <h2 className="mt-0 mb-2 text-base font-bold">Livraison à</h2>
            <address className="leading-relaxed not-italic">
              {address.name}
              <br />
              {address.line1}
              {address.line2 && (
                <>
                  <br />
                  {address.line2}
                </>
              )}
              <br />
              {address.postal_code} {address.city}
              {country && (
                <>
                  <br />
                  {country}
                </>
              )}
            </address>
          </div>
        )}
      </aside>
    </div>
  );
}
