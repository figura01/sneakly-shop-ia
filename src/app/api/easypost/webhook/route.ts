import { verifyWebhook, type Tracker } from "@/server/easypost";
import { handleTrackerEvent } from "@/server/tracking";

// POST /api/easypost/webhook : événements EasyPost (webhook à déclarer chez EasyPost avec un secret,
// le même que EASYPOST_WEBHOOK_SECRET). Seuls les événements de suivi (tracker.*) sont traités.
// EasyPost attend une réponse 2xx en moins de 7 secondes et renvoie l'événement sinon.
export async function POST(request: Request) {
  const secret = process.env.EASYPOST_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook EasyPost non configuré", { status: 503 });

  const body = await request.text();
  if (!verifyWebhook(body, request.headers.get("x-hmac-signature"), secret)) {
    return new Response("Signature invalide", { status: 401 });
  }

  let event: { description?: string; result?: Tracker & { object?: string } };
  try {
    event = JSON.parse(body);
  } catch {
    return new Response("Corps invalide", { status: 400 });
  }
  if (!event.description?.startsWith("tracker.") || event.result?.object !== "Tracker" || !event.result.id) {
    return Response.json({ received: true, ignored: true });
  }
  try {
    const matched = await handleTrackerEvent(event.result);
    return Response.json({ received: true, matched });
  } catch (error) {
    console.error(`Webhook EasyPost ${event.description} (${event.result.id}) :`, error);
    return new Response("Erreur de traitement", { status: 500 });
  }
}
