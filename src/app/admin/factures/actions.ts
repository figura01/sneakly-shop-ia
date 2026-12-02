"use server";

import { refresh } from "next/cache";
import type { FormState } from "@/components/admin/FormFeedback";
import { paidOrdersWithoutInvoice } from "@/server/admin/invoices";
import { requireAdmin } from "@/server/auth";
import { ensureInvoice } from "@/server/invoices";

/** Émet les factures des commandes payées qui n'en ont pas encore (par lots, dans l'ordre des paiements). */
export async function issueMissingInvoices(): Promise<FormState> {
  await requireAdmin();
  const orders = await paidOrdersWithoutInvoice(200);
  let issued = 0;
  for (const { id } of orders) if (await ensureInvoice(id)) issued += 1;
  refresh();
  return { status: "ok", message: `${issued} facture${issued > 1 ? "s" : ""} émise${issued > 1 ? "s" : ""}.` };
}
