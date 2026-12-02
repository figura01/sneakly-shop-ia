import { parseInvoiceListParams } from "@/lib/admin/invoices";
import { exportAdminInvoices } from "@/server/admin/invoices";
import { requireAdmin } from "@/server/auth";

// Export CSV des factures (filtres de la liste), pour la comptabilité. Séparateur « ; » et virgule
// décimale : s'ouvre directement dans Excel ou LibreOffice en français.
export async function GET(request: Request) {
  await requireAdmin("/admin/factures");
  const params = parseInvoiceListParams(Object.fromEntries(new URL(request.url).searchParams));
  const rows = await exportAdminInvoices(params);
  const amount = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
  const day = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris" });
  const esc = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [
    ["Numéro", "Date", "Commande", "Client", "Devise", "Total HT", "TVA", "Total TTC"].join(";"),
    ...rows.map((r) =>
      [r.number, day.format(r.issuedAt), r.orderNumber, esc(r.customer), r.currency, amount(r.baseCents), amount(r.vatCents), amount(r.totalCents)].join(";"),
    ),
  ];
  const name = `factures${params.year ? `-${params.year}` : ""}.csv`;
  // BOM UTF-8 : Excel lit correctement les accents
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
