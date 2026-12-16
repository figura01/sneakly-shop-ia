import { getLocale, getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { catalogText } from "@/i18n/catalog-text";
import { localized } from "@/lib/catalog";
import { formatOrderNumber } from "@/lib/checkout";
import { orderTrackingToken } from "@/server/order-links";
import { confirmCheckout } from "@/server/orders";
import OrderModal, { type OrderModalProps } from "./OrderModal";

/** Paramètre ajouté par Stripe au retour de paiement : /running?paiement=cs_… */
export const PAYMENT_PARAM = "paiement";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Retour de Stripe après paiement : on revient sur le catalogue et on affiche une modale
// (commande confirmée, paiement en attente ou non abouti). La session est relue chez Stripe pour
// mettre la commande à jour sans attendre le webhook, qui reste la source de vérité.
export default async function PaymentReturn({ searchParams }: Props) {
  const raw = (await searchParams)[PAYMENT_PARAM];
  if (typeof raw !== "string" || !raw) return null;

  let result: Awaited<ReturnType<typeof confirmCheckout>>;
  try {
    result = await confirmCheckout(raw);
  } catch (error) {
    // Erreurs internes de Next.js (rendu partiel, préchargement) : à laisser passer, sinon la modale
    // « commande introuvable » s'afficherait à tort
    unstable_rethrow(error);
    // Stripe injoignable : le catalogue s'affiche quand même, le webhook mettra la commande à jour
    console.error("Retour de paiement : lecture de la session Stripe impossible :", error);
    return <OrderModal kind="unknown" />;
  }
  if (result.status !== "ok") return <OrderModal kind="unknown" />;

  const { order, paymentPending } = result;
  const c = catalogText(await getTranslations("catalog"), await getLocale());
  const trackingToken = orderTrackingToken(order.id);
  const kind: OrderModalProps["kind"] =
    order.status === "PAID"
      ? "paid"
      : order.status === "PENDING" && paymentPending
        ? "pending"
        : order.status === "CANCELED"
          ? "failed"
          : "unpaid";

  return (
    <OrderModal
      kind={kind}
      number={formatOrderNumber(order.number)}
      email={order.email}
      total={c.price(order.totalCents, order.currency)}
      items={order.items.map((i) => ({
        sku: i.sku,
        label: `${localized(c.locale, i.productName, i.productNameEn)} · ${localized(c.locale, i.colorwayName, i.colorwayNameEn)}`,
        detail: `${c.sizeLabel(i.sizeLabel)} · ×${i.quantity}`,
      }))}
      // Lien signé : suivi et facture, avec ou sans compte
      trackingPath={trackingToken ? `/suivi/${trackingToken}` : null}
    />
  );
}
