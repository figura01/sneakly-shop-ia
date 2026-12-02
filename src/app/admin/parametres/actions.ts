"use server";

import { refresh, updateTag } from "next/cache";
import type { FormState } from "@/components/admin/FormFeedback";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import { SETTINGS_TAG } from "@/server/settings";

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Identité légale et TVA de la boutique. Les factures déjà émises ne changent pas (contenu figé). */
export async function saveSettings(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const legalName = text(form.get("legalName"), 120);
  const legalForm = text(form.get("legalForm"), 60);
  const address = text(form.get("address"), 300);
  const siret = text(form.get("siret"), 40);
  const email = text(form.get("email"), 120);
  if (!legalName || !legalForm || !address || !siret || !email) {
    return { status: "error", message: "Raison sociale, forme juridique, adresse, SIRET et e-mail sont obligatoires." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: "error", message: "Adresse e-mail invalide." };
  const vatMode = form.get("vatMode") === "EXEMPT" ? "EXEMPT" : "STANDARD";
  const rate = Number(text(form.get("vatRate"), 6).replace(",", "."));
  if (vatMode === "STANDARD" && !(rate > 0 && rate <= 30)) return { status: "error", message: "Taux de TVA entre 0 et 30 %." };
  const prefix = text(form.get("invoicePrefix"), 10).toUpperCase();
  if (!/^[A-Z]{1,10}$/.test(prefix)) return { status: "error", message: "Préfixe des factures : lettres uniquement (ex. FA)." };
  const optional = (name: string, max: number) => text(form.get(name), max) || null;

  await prisma.shopSettings.update({
    where: { id: 1 },
    data: {
      legalName,
      legalForm,
      shareCapital: optional("shareCapital", 40),
      address,
      siret,
      rcs: optional("rcs", 80),
      vatNumber: optional("vatNumber", 40),
      vatMode,
      vatRateBps: vatMode === "STANDARD" ? Math.round(rate * 100) : 0,
      email,
      phone: optional("phone", 40),
      invoicePrefix: prefix,
      invoiceNote: optional("invoiceNote", 500),
    },
  });
  updateTag(SETTINGS_TAG);
  refresh();
  return { status: "ok", message: "Paramètres enregistrés. Ils s'appliquent aux prochaines factures." };
}
