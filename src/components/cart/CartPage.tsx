"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { availableLines, subtotalCents } from "@/lib/cart";
import { DEFAULT_CURRENCY, formatPrice } from "@/lib/catalog";
import { PENDING_ORDER_KEY, type CheckoutRequest, type CheckoutResponse } from "@/lib/checkout";
import { selectCount, useCart } from "@/stores/cart";
import CartLineItem from "./CartLineItem";
import { useCartCheck } from "./useCartCheck";

// Page /panier : lignes modifiables et récapitulatif. Prix et stock revérifiés à l'ouverture.
export default function CartPage() {
  const hydrated = useCart((s) => s.hydrated);
  const lines = useCart((s) => s.lines);
  const notices = useCart((s) => s.notices);
  const count = useCart(selectCount);
  const reconcile = useCart((s) => s.reconcile);
  const check = useCartCheck();
  const [submitting, setSubmitting] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);

  // Retour depuis Stripe avec « Précédent » : la page sort du cache du navigateur, bouton réactivé
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setSubmitting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  if (!hydrated) return <CartSkeleton />;

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-5 py-10">
        <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">Votre panier est vide</h1>
        <p className="m-0 text-lg text-muted">Trouvez la paire adaptée à votre terrain.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/running" className="rounded-full bg-ink px-7 py-3.5 text-lg font-bold text-bg">
            Chaussures running
          </Link>
          <Link href="/" className="rounded-full border border-ink px-7 py-3.5 text-lg font-bold text-ink">
            Accueil
          </Link>
        </div>
      </div>
    );
  }

  const currency = lines[0]?.currency ?? DEFAULT_CURRENCY;
  const subtotal = subtotalCents(lines);
  const unavailable = lines.filter((l) => l.stock === 0).length;

  // « Commander » : le serveur relit prix et stock, réserve les articles et renvoie la page de
  // paiement Stripe. Si quelque chose a changé, le panier est mis à jour et le client revérifie.
  async function checkout() {
    setSubmitting(true);
    setCheckoutMessage(null);
    const body: CheckoutRequest = {
      currency,
      items: availableLines(lines).map((l) => ({ sku: l.sku, quantity: l.quantity })),
      expectedTotalCents: subtotal,
      replaceOrderId: readSession(PENDING_ORDER_KEY),
    };
    try {
      const res = await fetch("/api/commande", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as CheckoutResponse;
      if (data.status === "ok") {
        writeSession(PENDING_ORDER_KEY, data.orderId);
        window.location.assign(data.url); // le bouton reste désactivé pendant la redirection
        return;
      }
      if (data.status === "changed") {
        reconcile(data.items);
        setCheckoutMessage("Le stock ou les prix ont changé : votre panier est à jour, vérifiez-le puis commandez de nouveau.");
      } else {
        setCheckoutMessage(data.error);
      }
    } catch {
      setCheckoutMessage("Connexion impossible. Vérifiez votre réseau et réessayez.");
    }
    setSubmitting(false);
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
      <section aria-labelledby="cart-title">
        <h1 id="cart-title" className="mt-0 mb-6 text-[40px] leading-none font-extrabold tracking-[-0.02em]">
          Votre panier <span className="text-2xl font-semibold text-muted">({count} article{count > 1 ? "s" : ""})</span>
        </h1>
        {check.isError && (
          <p role="status" className="mt-0 mb-5 bg-warm px-4 py-3 text-sm">
            Impossible de vérifier le stock pour le moment : il le sera de nouveau au paiement.
          </p>
        )}
        <ul className="m-0 list-none border-t border-line p-0 pt-5">
          {lines.map((line) => (
            <CartLineItem key={line.sku} line={line} notice={notices[line.sku]} />
          ))}
        </ul>
        <Link href="/running" className="mt-6 inline-block font-semibold text-link underline underline-offset-4">
          Continuer mes achats
        </Link>
      </section>

      <aside aria-labelledby="summary-title" className="flex flex-col gap-4 self-start bg-surface p-6 lg:sticky lg:top-6">
        <h2 id="summary-title" className="m-0 text-2xl font-extrabold">
          Récapitulatif
        </h2>
        <dl className="m-0 flex flex-col gap-2 text-base">
          <div className="flex justify-between">
            <dt>Sous-total</dt>
            <dd className="m-0 font-semibold">{formatPrice(subtotal, currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Livraison</dt>
            <dd className="m-0 font-semibold">Offerte</dd>
          </div>
          <div className="mt-2 flex justify-between border-t border-border pt-3 text-xl font-extrabold">
            <dt>Total</dt>
            <dd className="m-0">{formatPrice(subtotal, currency)}</dd>
          </div>
        </dl>
        <p className="m-0 text-sm text-muted">TVA incluse.</p>

        {unavailable > 0 && (
          <p role="alert" className="m-0 text-sm font-semibold text-[#B3261E] dark:text-[#FF8A80]">
            {unavailable > 1 ? `${unavailable} articles ne sont plus disponibles` : "Un article n'est plus disponible"} : retirez-
            {unavailable > 1 ? "les" : "le"} pour commander.
          </p>
        )}
        <button
          type="button"
          disabled={unavailable > 0 || count === 0 || submitting}
          aria-busy={submitting}
          onClick={checkout}
          className="h-14 cursor-pointer rounded-full bg-signal text-lg font-bold text-[#002F2F] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Redirection vers le paiement…" : "Commander"}
        </button>
        <p className="m-0 text-xs text-muted">
          En commandant, vous acceptez nos{" "}
          <Link href="/cgv" className="text-link underline">
            conditions générales de vente
          </Link>{" "}
          et reconnaissez votre droit de rétractation de 14 jours.
        </p>
        <p role="status" className="m-0 min-h-5 text-sm font-semibold">
          {checkoutMessage}
        </p>
        <ul className="m-0 flex list-none flex-col gap-1.5 border-t border-border p-0 pt-4 text-sm">
          <li>
            <strong>Livraison offerte</strong> et retours gratuits pour les membres
          </li>
          <li>
            <strong>Paiement sécurisé</strong> par carte bancaire, via Stripe
          </li>
        </ul>
      </aside>
    </div>
  );
}

function readSession(key: string) {
  try {
    return sessionStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function writeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // navigation privée stricte : sans effet, la réservation expirera d'elle-même
  }
}

function CartSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
      <div className="flex flex-col gap-5">
        <div className="h-10 w-64 animate-pulse bg-surface" />
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex gap-4">
            <div className="aspect-square w-28 animate-pulse bg-surface sm:w-36" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-6 w-1/2 animate-pulse bg-surface" />
              <div className="h-4 w-1/3 animate-pulse bg-surface" />
            </div>
          </div>
        ))}
      </div>
      <div className="h-72 animate-pulse bg-surface" />
    </div>
  );
}
