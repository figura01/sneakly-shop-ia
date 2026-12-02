"use server";

import { refresh } from "next/cache";
import type { FulfillmentStatus } from "@/generated/prisma/enums";
import { fulfillmentStatuses, MAX_CARRIER, MAX_NOTE, MAX_TRACKING } from "@/lib/admin/orders";
import { isOrderId } from "@/lib/checkout";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import { abandonCheckout } from "@/server/orders";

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

  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, shippedAt: true, deliveredAt: true } });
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
    },
  });
  refresh();
  return { status: "ok", message: "Suivi d'expédition enregistré." };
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
