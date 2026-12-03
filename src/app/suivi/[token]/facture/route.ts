import { invoiceResponse } from "@/server/invoice-pdf";
import { ensureInvoice } from "@/server/invoices";
import { verifyOrderTrackingToken } from "@/server/order-links";
import { getTrackedOrder } from "@/server/orders";

// Facture PDF depuis le lien de suivi de l'e-mail (sans connexion, jeton signé).
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const orderId = verifyOrderTrackingToken(decodeURIComponent(token));
  if (!orderId || !(await getTrackedOrder(orderId))) return new Response("Commande introuvable.", { status: 404 });
  const invoice = await ensureInvoice(orderId);
  if (!invoice) return new Response("La facture sera disponible une fois la commande payée.", { status: 404 });
  const response = await invoiceResponse(invoice, new URL(request.url).searchParams.has("telecharger"));
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
