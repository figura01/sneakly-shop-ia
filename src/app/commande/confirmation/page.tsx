import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ClearCart from "@/components/checkout/ClearCart";
import OrderRecap from "@/components/checkout/OrderRecap";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { formatOrderNumber } from "@/lib/checkout";
import { confirmCheckout } from "@/server/orders";

export const metadata: Metadata = {
  title: "Commande confirmée · Sneakly",
  robots: { index: false },
};

// Typé à la main (voir /running) : PageProps<…> n'est généré qu'au build.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Retour depuis Stripe après paiement : /commande/confirmation?session_id=cs_…
export default function ConfirmationPage({ searchParams }: Props) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <Suspense fallback={<div aria-busy="true" className="h-72 animate-pulse bg-surface" />}>
          <Confirmation searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Confirmation({ searchParams }: Props) {
  const { session_id } = await searchParams;
  const result = await confirmCheckout(typeof session_id === "string" ? session_id : "");

  if (result.status !== "ok") {
    return (
      <Message title="Commande introuvable">
        Ce lien de confirmation n&apos;est pas valable. Si vous venez de payer, vous recevrez un reçu par e-mail.
      </Message>
    );
  }

  const { order, paymentPending } = result;
  const number = formatOrderNumber(order.number);

  if (order.status === "CANCELED") {
    return (
      <Message title="Paiement non abouti" cta={{ href: "/panier", label: "Retour au panier" }}>
        Le paiement de la commande {number} n&apos;a pas abouti et aucun montant n&apos;a été débité. Votre panier est toujours là.
      </Message>
    );
  }
  if (order.status === "PENDING" && !paymentPending) {
    return (
      <Message title="Paiement non finalisé" cta={{ href: "/panier", label: "Retour au panier" }}>
        La commande {number} attend encore son paiement.
      </Message>
    );
  }

  return (
    <>
      <ClearCart />
      <div className="mb-8 flex flex-col gap-3">
        <p className="m-0 text-sm font-bold tracking-[0.08em] text-link uppercase">Commande {number}</p>
        <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">
          {paymentPending ? "Commande enregistrée" : "Merci, votre commande est confirmée"}
        </h1>
        <p className="m-0 max-w-[60ch] text-lg text-muted">
          {paymentPending
            ? "Votre paiement est en cours de traitement : la commande partira dès sa validation."
            : "Votre paiement est accepté."}{" "}
          {order.email && (
            <>
              Un reçu est envoyé à <strong className="text-ink">{order.email}</strong>.
            </>
          )}
        </p>
      </div>
      <OrderRecap order={order} />
      <Link href="/running" className="mt-8 inline-block font-semibold text-link underline underline-offset-4">
        Continuer mes achats
      </Link>
    </>
  );
}

function Message({ title, children, cta }: { title: string; children: React.ReactNode; cta?: { href: string; label: string } }) {
  const link = cta ?? { href: "/", label: "Accueil" };
  return (
    <div className="flex flex-col items-start gap-5 py-10">
      <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">{title}</h1>
      <p className="m-0 max-w-[60ch] text-lg text-muted">{children}</p>
      <Link href={link.href} className="rounded-full bg-ink px-7 py-3.5 text-lg font-bold text-bg">
        {link.label}
      </Link>
    </div>
  );
}
