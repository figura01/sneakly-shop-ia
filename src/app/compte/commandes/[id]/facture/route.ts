import { isOrderId } from "@/lib/checkout";
import { getSession } from "@/server/auth";
import { invoiceResponse } from "@/server/invoice-pdf";
import { ensureInvoice } from "@/server/invoices";
import { isCustomerOrder } from "@/server/orders";

// Facture PDF d'une commande du client connecté (mêmes commandes que la page /compte).
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return Response.redirect(new URL(`/connexion?retour=/compte`, request.url), 303);
  if (!isOrderId(id) || !(await isCustomerOrder(session.user, id))) return new Response("Commande introuvable.", { status: 404 });
  const invoice = await ensureInvoice(id);
  if (!invoice) return new Response("La facture sera disponible une fois la commande payée.", { status: 404 });
  return invoiceResponse(invoice, new URL(request.url).searchParams.has("telecharger"));
}
