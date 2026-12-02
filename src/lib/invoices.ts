import type { Currency, VatMode } from "@/generated/prisma/enums";

// Contenu figé d'une facture (colonne Invoice.data) : tout ce qu'il faut pour la réimprimer à l'identique.

export type InvoiceData = {
  seller: {
    legalName: string;
    legalForm: string;
    shareCapital: string | null;
    address: string;
    siret: string;
    rcs: string | null;
    vatNumber: string | null;
    email: string;
    phone: string | null;
  };
  buyer: { name: string | null; email: string | null; address: string[] };
  order: { number: string; paidAt: string; currency: Currency; paymentRef: string | null };
  lines: { description: string; detail: string; sku: string; quantity: number; unitCents: number; totalCents: number }[];
  shippingCents: number;
  totalCents: number;
  vat: { mode: VatMode; rateBps: number; baseCents: number; vatCents: number };
  note: string | null;
};

/** TVA comprise dans un montant TTC : base HT arrondie au centime, TVA = TTC − HT. */
export function splitVat(totalCents: number, mode: VatMode, rateBps: number) {
  if (mode === "EXEMPT" || rateBps <= 0) return { baseCents: totalCents, vatCents: 0 };
  const baseCents = Math.round((totalCents * 10_000) / (10_000 + rateBps));
  return { baseCents, vatCents: totalCents - baseCents };
}

export const formatRate = (bps: number) => `${(bps / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

export const VAT_EXEMPT_MENTION = "TVA non applicable, art. 293 B du CGI";
