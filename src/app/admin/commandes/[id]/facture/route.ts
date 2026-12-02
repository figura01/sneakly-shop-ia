import { isOrderId } from "@/lib/checkout";
import { requireAdmin } from "@/server/auth";
import { invoiceResponse } from "@/server/invoice-pdf";
import { ensureInvoice } from "@/server/invoices";

// Facture PDF d'une commande payée (émise à la première demande si besoin). ?telecharger pour l'enregistrer.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/commandes/${id}`);
  const invoice = isOrderId(id) ? await ensureInvoice(id) : null;
  if (!invoice) return new Response("Pas de facture : commande introuvable ou non payée.", { status: 404 });
  return invoiceResponse(invoice, new URL(request.url).searchParams.has("telecharger"));
}
