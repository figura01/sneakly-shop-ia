import { syncCheckoutSession, cancelOrder } from "@/server/orders";
import { getStripe, type Stripe } from "@/server/stripe";

// POST /api/stripe/webhook : événements Stripe (endpoint à déclarer dans le tableau de bord Stripe,
// ou `stripe listen --forward-to localhost:3000/api/stripe/webhook` en local).
// La signature est vérifiée avec STRIPE_WEBHOOK_SECRET : sans elle, n'importe qui pourrait
// « confirmer » un paiement. Chaque traitement est rejouable (Stripe renvoie un événement tant
// qu'il n'a pas reçu de 2xx, et peut l'envoyer deux fois).
export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return new Response("Paiement non configuré", { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Signature manquante", { status: 400 });

  let event: Stripe.Event;
  try {
    // Corps brut, tel que reçu : la signature porte sur les octets exacts
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Signature invalide", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": // paiement accepté (ou différé : reste en attente)
      case "checkout.session.async_payment_succeeded": // paiement différé finalement reçu
      case "checkout.session.expired": // 35 min sans paiement, ou client revenu sur le site
        await syncCheckoutSession(event.data.object);
        break;
      case "checkout.session.async_payment_failed": {
        const orderId = event.data.object.metadata?.orderId;
        if (orderId) await cancelOrder(orderId);
        break;
      }
      default:
        // Autres événements : ignorés (seuls ceux ci-dessus sont à cocher chez Stripe)
        break;
    }
  } catch (error) {
    console.error(`Webhook Stripe ${event.type} (${event.id}) :`, error);
    // 500 : Stripe renverra l'événement plus tard
    return new Response("Erreur de traitement", { status: 500 });
  }
  return Response.json({ received: true });
}
