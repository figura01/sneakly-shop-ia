"use server";

import { refresh } from "next/cache";
import type { FulfillmentStatus } from "@/generated/prisma/enums";
import { fulfillmentStatuses, MAX_CARRIER, MAX_NOTE, MAX_TRACKING } from "@/lib/admin/orders";
import { isOrderId } from "@/lib/checkout";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import { previewOrderEmail, sendOrderConfirmation, sendShippingNotice, type EmailPreview, type EmailResult } from "@/server/order-emails";
import { abandonCheckout } from "@/server/orders";
import { isEasyPostConfigured } from "@/server/easypost";
import { refreshTracking, simulateNextStep, startTracking, type TrackingResult } from "@/server/tracking";
import { trackingLabel } from "@/lib/tracking";
import { Prisma } from "@/generated/prisma/client";

// Actions de la fiche commande. Chacune vérifie d'abord le rôle ADMIN : une Server Action est une
// route publique, la protection de la page ne suffit pas.

export type ActionState = { status: "idle" | "ok" | "error"; message?: string };

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

/** Suivi d'expédition : statut, transporteur et numéro de suivi (commandes payées uniquement). */
export async function updateFulfillment(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isOrderId(orderId)) return { status: "error", message: "Commande inconnue." };
  const status = text(form.get("fulfillmentStatus")) as FulfillmentStatus;
  if (!fulfillmentStatuses.some((s) => s.value === status)) return { status: "error", message: "Statut d'expédition inconnu." };
  const carrier = text(form.get("carrier"));
  const trackingNumber = text(form.get("trackingNumber"));
  if (carrier.length > MAX_CARRIER || trackingNumber.length > MAX_TRACKING) {
    return { status: "error", message: "Transporteur ou numéro de suivi trop long." };
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true, shippedAt: true, deliveredAt: true, trackingNumber: true },
  });
  if (!order) return { status: "error", message: "Commande introuvable." };
  if (order.status !== "PAID") return { status: "error", message: "Seule une commande payée peut être expédiée." };

  const shipped = status === "SHIPPED" || status === "DELIVERED";
  const now = new Date();
  await prisma.order.update({
    where: { id: orderId },
    data: {
      fulfillmentStatus: status,
      carrier: carrier || null,
      trackingNumber: trackingNumber || null,
      // Dates posées au premier passage dans l'état, effacées si on revient en arrière
      shippedAt: shipped ? (order.shippedAt ?? now) : null,
      deliveredAt: status === "DELIVERED" ? (order.deliveredAt ?? now) : null,
      // Nouveau numéro (ou numéro retiré) : l'ancien suivi transporteur ne vaut plus
      ...(trackingNumber !== (order.trackingNumber ?? "") && {
        trackerId: null,
        trackingStatus: null,
        trackingEvents: Prisma.DbNull,
        trackingUrl: null,
        trackingEstDelivery: null,
        trackingUpdatedAt: null,
      }),
    },
  });
  // Nouveau numéro de suivi : suivi automatique chez EasyPost (avant l'e-mail, pour y mettre le lien de suivi)
  const tracking = trackingNumber && trackingNumber !== (order.trackingNumber ?? "") && isEasyPostConfigured() ? await startTracking(orderId) : null;
  // Premier passage en « Expédiée » (ou directement « Livrée ») : avis d'expédition au client, une seule fois
  const mail = shipped ? await sendShippingNotice(orderId) : "skipped";
  refresh();
  const suffix: Record<EmailResult, string> = {
    sent: " E-mail d'expédition envoyé au client.",
    disabled: " E-mail d'expédition non envoyé : SMTP non configuré.",
    failed: " L'e-mail d'expédition n'a pas pu partir, renvoyez-le plus tard.",
    skipped: "",
  };
  const trackingNote = tracking ? (tracking.ok ? ` Suivi EasyPost : ${trackingLabel(tracking.status)}.` : ` ${tracking.message}`) : "";
  return { status: mail === "failed" || tracking?.ok === false ? "error" : "ok", message: `Suivi d'expédition enregistré.${suffix[mail]}${trackingNote}` };
}

const resendMessages: Record<EmailResult, ActionState> = {
  sent: { status: "ok", message: "E-mail renvoyé au client." },
  disabled: { status: "error", message: "Envoi désactivé : SMTP_URL n'est pas configuré sur le serveur." },
  failed: { status: "error", message: "Le serveur d'e-mails a refusé l'envoi, consultez les logs." },
  skipped: { status: "error", message: "Rien à envoyer : commande non payée, non expédiée ou sans adresse e-mail." },
};

/** Renvoi manuel d'un e-mail de commande (confirmation avec facture, ou avis d'expédition). */
export async function resendOrderEmail(orderId: string, kind: "confirmation" | "shipping"): Promise<ActionState> {
  await requireAdmin();
  if (!isOrderId(orderId)) return { status: "error", message: "Commande inconnue." };
  const result = kind === "confirmation" ? await sendOrderConfirmation(orderId, { force: true }) : await sendShippingNotice(orderId, { force: true });
  if (result === "sent") refresh();
  return resendMessages[result];
}

/** Note interne (jamais montrée au client). */
export async function saveAdminNote(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isOrderId(orderId)) return { status: "error", message: "Commande inconnue." };
  const note = text(form.get("adminNote"));
  if (note.length > MAX_NOTE) return { status: "error", message: `Note limitée à ${MAX_NOTE} caractères.` };
  const { count } = await prisma.order.updateMany({ where: { id: orderId }, data: { adminNote: note || null } });
  if (count === 0) return { status: "error", message: "Commande introuvable." };
  refresh();
  return { status: "ok", message: "Note enregistrée." };
}

/**
 * Annule une commande en attente de paiement : la session Stripe est fermée et le stock réservé
 * rendu. Une commande payée ne s'annule pas ici (remboursement à faire depuis Stripe).
 */
export async function cancelPendingOrder(orderId: string): Promise<ActionState> {
  await requireAdmin();
  if (!isOrderId(orderId)) return { status: "error", message: "Commande inconnue." };
  let status;
  try {
    status = await abandonCheckout(orderId);
  } catch (error) {
    console.error(`Annulation de la commande ${orderId} depuis l'administration :`, error);
    return { status: "error", message: "Stripe ne répond pas, réessayez dans un instant." };
  }
  refresh();
  if (status === "CANCELED") return { status: "ok", message: "Commande annulée, stock rendu." };
  if (status === "PAID") return { status: "error", message: "Le client a payé entre-temps : la commande est maintenant payée." };
  return { status: "error", message: "Commande introuvable." };
}

/** Aperçu d'un e-mail de commande avant envoi (destinataire, objet, pièce jointe, rendu HTML). */
export async function getOrderEmailPreview(orderId: string, kind: "confirmation" | "shipping"): Promise<EmailPreview> {
  await requireAdmin();
  if (!isOrderId(orderId) || (kind !== "confirmation" && kind !== "shipping")) return { ok: false, message: "Commande inconnue." };
  return previewOrderEmail(orderId, kind);
}

function trackingState(result: TrackingResult, prefix: string): ActionState {
  return result.ok ? { status: "ok", message: `${prefix} ${trackingLabel(result.status)}.` } : { status: "error", message: result.message };
}

/** Relit le suivi chez EasyPost (en plus des webhooks). */
export async function refreshOrderTracking(orderId: string): Promise<ActionState> {
  await requireAdmin();
  if (!isOrderId(orderId)) return { status: "error", message: "Commande inconnue." };
  const result = await refreshTracking(orderId);
  refresh();
  return trackingState(result, "Suivi actualisé :");
}

/** Mode test EasyPost : fait avancer le colis d'une étape (numéros de test EZ…). */
export async function simulateTrackingStep(orderId: string): Promise<ActionState> {
  await requireAdmin();
  if (!isOrderId(orderId)) return { status: "error", message: "Commande inconnue." };
  const result = await simulateNextStep(orderId);
  refresh();
  return trackingState(result, "Colis simulé :");
}
