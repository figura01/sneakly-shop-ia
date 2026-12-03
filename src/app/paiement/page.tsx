import type { Metadata } from "next";
import Link from "next/link";
import { redirect, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import EmbeddedPayment from "@/components/checkout/EmbeddedPayment";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { isOrderId } from "@/lib/checkout";
import { getPaymentPage, type PaymentPage } from "@/server/orders";
import { getStripePublishableKey } from "@/server/stripe";
import { backToCart } from "./actions";

export const metadata: Metadata = {
  title: "Paiement · Sneakly",
  robots: { index: false },
};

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

  let page: PaymentPage = { status: "not-found" };
  if (orderId) {
    try {
      page = await getPaymentPage(orderId);
    } catch (error) {
      unstable_rethrow(error); // erreurs internes de Next.js (rendu dynamique) : à laisser passer
      console.error(`Page de paiement de la commande ${orderId} :`, error);
      return (
        <Notice title="Paiement momentanément indisponible">
          Le service de paiement ne répond pas. Rechargez la page dans un instant : vos articles restent réservés.
        </Notice>
      );
    }
  }

  // Déjà payée (ou paiement en cours de validation) : confirmation dans la modale du catalogue
  if (page.status === "complete") redirect(`/running?paiement=${encodeURIComponent(page.sessionId)}`);

  if (page.status !== "open") {
    return (
      <Notice title={page.status === "closed" ? "Session de paiement expirée" : "Paiement introuvable"}>
        {page.status === "closed"
          ? "Le délai de paiement est dépassé ou la commande a été annulée, et aucun montant n'a été débité. Votre panier est conservé : vous pouvez commander de nouveau."
          : page.status === "unconfigured"
            ? "Le paiement en ligne n'est pas encore activé."
            : "Ce lien de paiement n'est pas valide. Repassez par votre panier pour commander."}
      </Notice>
    );
  }

  const publishableKey = getStripePublishableKey()!; // vérifiée par getPaymentPage
  const expires = page.expiresAt?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">Paiement</h1>
          <p className="mt-2 mb-0 text-muted">
            Commande {page.orderNumber}
            {expires ? ` · articles réservés jusqu'à ${expires}` : ""}
          </p>
        </div>
        <form action={backToCart.bind(null, orderId!)}>
          <button type="submit" className="cursor-pointer rounded-full border border-ink px-5 py-2.5 font-bold text-ink">
            ← Modifier mon panier
          </button>
        </form>
      </div>
      {page.shippingTo && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 bg-surface p-5">
          <div>
            <p className="m-0 text-sm font-bold tracking-[0.06em] text-link uppercase">Livraison à</p>
            <p className="m-0 mt-1">{page.shippingTo.join(", ")}</p>
          </div>
          <Link href="/compte/profil?retour=panier" className="link-hover text-sm font-semibold text-link">
            Changer d’adresse
          </Link>
        </div>
      )}
      <div className="rounded-sm border border-line bg-white py-6">
        <EmbeddedPayment publishableKey={publishableKey} clientSecret={page.clientSecret} />
      </div>
      <p className="mt-4 mb-0 text-sm text-muted">
        Paiement sécurisé par Stripe : vos données de carte sont saisies chez Stripe et ne sont jamais enregistrées par Sneakly.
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
  return (
    <div className="flex flex-col items-start gap-5 py-10">
      <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">{title}</h1>
      <p className="m-0 max-w-[60ch] text-lg text-muted">{children}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/panier" className="rounded-full bg-signal px-7 py-3.5 text-lg font-bold text-[#002F2F]">
          Retour au panier
        </Link>
        <Link href="/running" className="rounded-full border border-ink px-7 py-3.5 text-lg font-bold text-ink">
          Continuer mes achats
        </Link>
      </div>
    </div>
  );
}
