import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { parseTrackingEvents, TEST_TRACKING_STEPS, type TrackingEvent } from "@/lib/tracking";
import { prisma } from "./db";
import { createTracker, getTracker, isEasyPostConfigured, isEasyPostTestMode, trackerEvents, type Tracker } from "./easypost";
import { sendShippingNotice } from "./order-emails";

// ---------------------------------------------------------------------------
// Suivi des colis : enregistre l'état EasyPost sur la commande et en déduit l'expédition.
// - Colis en transit (ou en livraison) alors que la commande est « À préparer » : passe en « Expédiée ».
// - Colis livré : la commande passe en « Livrée » (date de livraison du transporteur).
// L'avis d'expédition part au premier passage en « Expédiée »/« Livrée » (une seule fois).
// ---------------------------------------------------------------------------

export type TrackingResult = { ok: true; status: string } | { ok: false; message: string };

const MOVING = new Set(["in_transit", "out_for_delivery", "available_for_pickup"]);

function mergeEvents(previous: TrackingEvent[], next: TrackingEvent[]) {
  const seen = new Set<string>();
  return [...next, ...previous]
    .filter((e) => {
      const key = `${e.datetime}|${e.status}|${e.message}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.datetime.localeCompare(a.datetime))
    .slice(0, 100);
}

/** Applique un tracker EasyPost à une commande. `keepHistory` : garder les étapes précédentes (même colis). */
export async function applyTracker(orderId: string, tracker: Tracker, { keepHistory = true } = {}) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true, fulfillmentStatus: true, shippedAt: true, deliveredAt: true, trackingEvents: true },
  });
  if (!order) return;
  const events = mergeEvents(keepHistory ? parseTrackingEvents(order.trackingEvents) : [], trackerEvents(tracker));
  const now = new Date();
  const data: Prisma.OrderUpdateInput = {
    trackerId: tracker.id,
    trackingStatus: tracker.status,
    trackingEvents: events as unknown as Prisma.InputJsonValue,
    trackingUrl: tracker.public_url || null,
    trackingEstDelivery: tracker.est_delivery_date ? new Date(tracker.est_delivery_date) : null,
    trackingUpdatedAt: now,
  };

  let shippedNow = false;
  if (order.status === "PAID") {
    if (tracker.status === "delivered" && order.fulfillmentStatus !== "DELIVERED") {
      const deliveredEvent = events.find((e) => e.status === "delivered");
      data.fulfillmentStatus = "DELIVERED";
      data.deliveredAt = order.deliveredAt ?? (deliveredEvent ? new Date(deliveredEvent.datetime) : now);
      data.shippedAt = order.shippedAt ?? now;
      shippedNow = true;
    } else if (MOVING.has(tracker.status) && (order.fulfillmentStatus === "UNFULFILLED" || order.fulfillmentStatus === "PREPARING")) {
      data.fulfillmentStatus = "SHIPPED";
      data.shippedAt = order.shippedAt ?? now;
      shippedNow = true;
    }
  }
  // trackerId est unique : un même colis rattaché à une autre commande est détaché de l'ancienne
  await prisma.$transaction([
    prisma.order.updateMany({ where: { trackerId: tracker.id, id: { not: orderId } }, data: { trackerId: null } }),
    prisma.order.update({ where: { id: orderId }, data }),
  ]);
  if (shippedNow) await sendShippingNotice(orderId);
}

/**
 * Démarre (ou redémarre) le suivi du numéro de colis de la commande. Appelé à l'enregistrement du suivi
 * d'expédition ; un échec n'empêche pas l'enregistrement.
 */
export async function startTracking(orderId: string, { keepHistory = false } = {}): Promise<TrackingResult> {
  if (!isEasyPostConfigured()) return { ok: false, message: "Suivi automatique désactivé (EASYPOST_API_KEY absent)." };
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { trackingNumber: true } });
  if (!order?.trackingNumber) return { ok: false, message: "Pas de numéro de suivi." };
  try {
    const tracker = await createTracker(order.trackingNumber);
    await applyTracker(orderId, tracker, { keepHistory });
    return { ok: true, status: tracker.status };
  } catch (error) {
    console.error(`Suivi EasyPost de la commande ${orderId} :`, error);
    return { ok: false, message: "EasyPost n'a pas pu suivre ce numéro (voir les logs)." };
  }
}

/** Relit le tracker chez EasyPost (bouton « Actualiser », en plus des webhooks). */
export async function refreshTracking(orderId: string): Promise<TrackingResult> {
  if (!isEasyPostConfigured()) return { ok: false, message: "Suivi automatique désactivé (EASYPOST_API_KEY absent)." };
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { trackerId: true } });
  if (!order?.trackerId) return startTracking(orderId);
  try {
    const tracker = await getTracker(order.trackerId);
    await applyTracker(orderId, tracker);
    return { ok: true, status: tracker.status };
  } catch (error) {
    console.error(`Actualisation du suivi de la commande ${orderId} :`, error);
    return { ok: false, message: "EasyPost ne répond pas, réessayez dans un instant." };
  }
}

/** Webhook : retrouve la commande du tracker (par son id, sinon par le numéro de colis) et l'actualise. */
export async function handleTrackerEvent(tracker: Tracker) {
  const order =
    (await prisma.order.findUnique({ where: { trackerId: tracker.id }, select: { id: true } })) ??
    (await prisma.order.findFirst({ where: { trackingNumber: tracker.tracking_code }, orderBy: { createdAt: "desc" }, select: { id: true } }));
  if (!order) return false;
  // On relit le tracker chez EasyPost plutôt que de croire le corps de l'événement sur parole
  const fresh = await getTracker(tracker.id).catch(() => tracker);
  await applyTracker(order.id, fresh);
  return true;
}

/**
 * Mode test uniquement : fait avancer le colis d'une étape (étiquette créée → en transit → en livraison → livré)
 * en suivant les numéros de test EasyPost, chacun renvoyant un statut fixe.
 */
export async function simulateNextStep(orderId: string): Promise<TrackingResult> {
  if (!isEasyPostTestMode()) return { ok: false, message: "Simulation réservée à une clé EasyPost de test (EZTK…)." };
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, trackingNumber: true } });
  if (!order) return { ok: false, message: "Commande introuvable." };
  if (order.status !== "PAID") return { ok: false, message: "Seule une commande payée peut être expédiée." };
  const index = TEST_TRACKING_STEPS.indexOf(order.trackingNumber as (typeof TEST_TRACKING_STEPS)[number]);
  if (index === TEST_TRACKING_STEPS.length - 1) return { ok: false, message: "Colis déjà livré." };
  const first = index === -1;
  await prisma.order.update({
    where: { id: orderId },
    data: { carrier: "EasyPost (test)", trackingNumber: TEST_TRACKING_STEPS[index + 1], ...(first && { trackingEvents: [] as unknown as Prisma.InputJsonValue }) },
  });
  return startTracking(orderId, { keepHistory: !first });
}
