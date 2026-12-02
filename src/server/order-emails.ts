import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { formatOrderNumber } from "@/lib/checkout";
import { prisma } from "./db";
import { orderConfirmationEmail, shippingEmail, type EmailOrder } from "./email-templates";
import { renderInvoicePdf } from "./invoice-pdf";
import { ensureInvoice } from "./invoices";
import { sendMail } from "./mail";
import { getShopSettings } from "./settings";

// ---------------------------------------------------------------------------
// E-mails de commande : confirmation (au paiement, facture jointe) et expédition (passage en « Expédiée »).
// Chaque envoi automatique est « réservé » d'abord (date posée si vide) : un webhook Stripe reçu deux fois
// n'envoie pas deux e-mails. En cas d'échec d'envoi, la réservation est annulée pour pouvoir réessayer.
// Ces fonctions ne lèvent jamais d'erreur : un e-mail raté ne doit pas bloquer un paiement ou une expédition.
// ---------------------------------------------------------------------------

type Address = { line1?: string; line2?: string | null; postal_code?: string; city?: string; country?: string };
const countryNames = new Intl.DisplayNames(["fr"], { type: "region" });

function addressLines(json: Prisma.JsonValue | null) {
  if (!json || typeof json !== "object" || Array.isArray(json)) return [];
  const a = json as Address & { name?: string };
  return [a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.country ? (countryNames.of(a.country) ?? a.country) : null].filter(
    (l): l is string => Boolean(l && l.trim()),
  );
}

async function loadOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { orderBy: { id: "asc" } }, user: { select: { email: true, name: true } } },
  });
  if (!order) return null;
  const to = order.email ?? order.user?.email ?? null;
  const email: EmailOrder = {
    number: formatOrderNumber(order.number),
    customerName: order.customerName ?? order.user?.name ?? null,
    currency: order.currency,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    items: order.items,
    address: addressLines(order.shippingAddress),
    hasAccount: order.userId != null,
  };
  return { order, to, email };
}

export type EmailResult = "sent" | "disabled" | "skipped" | "failed";

/** Confirmation de commande payée, facture PDF jointe. `force` : renvoi manuel depuis l'administration. */
export async function sendOrderConfirmation(orderId: string, { force = false } = {}): Promise<EmailResult> {
  try {
    const loaded = await loadOrder(orderId);
    if (!loaded?.to || loaded.order.status !== "PAID") return "skipped";
    if (!force) {
      const { count } = await prisma.order.updateMany({ where: { id: orderId, confirmationEmailAt: null }, data: { confirmationEmailAt: new Date() } });
      if (count === 0) return "skipped";
    }
    try {
      const [shop, invoice] = await Promise.all([getShopSettings(), ensureInvoice(orderId)]);
      const mail = orderConfirmationEmail(loaded.email, shop, invoice?.number ?? null);
      const sent = await sendMail({
        to: loaded.to,
        ...mail,
        attachments: invoice
          ? [{ filename: `facture-${invoice.number}.pdf`, content: await renderInvoicePdf(invoice), contentType: "application/pdf" }]
          : undefined,
      });
      // SMTP non configuré : rien n'est parti, la commande ne doit pas apparaître comme prévenue
      if (sent && force) await prisma.order.update({ where: { id: orderId }, data: { confirmationEmailAt: new Date() } });
      if (!sent && !force) await prisma.order.update({ where: { id: orderId }, data: { confirmationEmailAt: null } });
      return sent ? "sent" : "disabled";
    } catch (error) {
      if (!force) await prisma.order.update({ where: { id: orderId }, data: { confirmationEmailAt: null } });
      throw error;
    }
  } catch (error) {
    console.error(`E-mail de confirmation de la commande ${orderId} non envoyé :`, error);
    return "failed";
  }
}

/** Avis d'expédition (avec le numéro de suivi s'il est renseigné). Envoyé une seule fois, sauf `force`. */
export async function sendShippingNotice(orderId: string, { force = false } = {}): Promise<EmailResult> {
  try {
    const loaded = await loadOrder(orderId);
    if (!loaded?.to || loaded.order.status !== "PAID" || !["SHIPPED", "DELIVERED"].includes(loaded.order.fulfillmentStatus)) return "skipped";
    if (!force) {
      const { count } = await prisma.order.updateMany({ where: { id: orderId, shippingEmailAt: null }, data: { shippingEmailAt: new Date() } });
      if (count === 0) return "skipped";
    }
    try {
      const shop = await getShopSettings();
      const sent = await sendMail({ to: loaded.to, ...shippingEmail(loaded.email, shop, loaded.order.carrier, loaded.order.trackingNumber) });
      // SMTP non configuré : rien n'est parti, la commande ne doit pas apparaître comme prévenue
      if (sent && force) await prisma.order.update({ where: { id: orderId }, data: { shippingEmailAt: new Date() } });
      if (!sent && !force) await prisma.order.update({ where: { id: orderId }, data: { shippingEmailAt: null } });
      return sent ? "sent" : "disabled";
    } catch (error) {
      if (!force) await prisma.order.update({ where: { id: orderId }, data: { shippingEmailAt: null } });
      throw error;
    }
  } catch (error) {
    console.error(`E-mail d'expédition de la commande ${orderId} non envoyé :`, error);
    return "failed";
  }
}
