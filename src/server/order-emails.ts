import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { catalogText } from "@/i18n/catalog-text";
import { countryName, orderLocale, orderText } from "@/i18n/order-text";
import type { AppLocale } from "@/i18n/routing";
import { localized } from "@/lib/catalog";
import { formatOrderNumber } from "@/lib/checkout";
import { prisma } from "./db";
import { orderConfirmationEmail, shippingEmail, type EmailOrder } from "./email-templates";
import { invoiceFileName, renderInvoicePdf } from "./invoice-pdf";
import { ensureInvoice } from "./invoices";
import { sendMail } from "./mail";
import { orderTrackingUrl } from "./order-links";
import { getShopSettings } from "./settings";

// ---------------------------------------------------------------------------
// E-mails de commande : confirmation (au paiement, facture jointe) et expédition (passage en « Expédiée »).
// Chaque envoi automatique est « réservé » d'abord (date posée si vide) : un webhook Stripe reçu deux fois
// n'envoie pas deux e-mails. En cas d'échec d'envoi, la réservation est annulée pour pouvoir réessayer.
// Ces fonctions ne lèvent jamais d'erreur : un e-mail raté ne doit pas bloquer un paiement ou une expédition.
// ---------------------------------------------------------------------------

type Address = { line1?: string; line2?: string | null; postal_code?: string; city?: string; country?: string };
function addressLines(json: Prisma.JsonValue | null, locale: AppLocale) {
  if (!json || typeof json !== "object" || Array.isArray(json)) return [];
  const a = json as Address & { name?: string };
  return [a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.country ? countryName(locale, a.country) : null].filter(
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
  const locale = orderLocale(order.locale);
  const catalog = catalogText(orderText(locale, "catalog"), locale);
  const email: EmailOrder = {
    locale,
    number: formatOrderNumber(order.number),
    customerName: order.customerName ?? order.user?.name ?? null,
    currency: order.currency,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    // Noms copiés à l'achat dans les deux langues ; taille enregistrée en français, traduite ici
    items: order.items.map((i) => ({
      productName: localized(locale, i.productName, i.productNameEn),
      colorwayName: localized(locale, i.colorwayName, i.colorwayNameEn),
      sizeLabel: catalog.sizeLabel(i.sizeLabel),
      quantity: i.quantity,
      unitPriceCents: i.unitPriceCents,
    })),
    address: addressLines(order.shippingAddress, locale),
    trackingPageUrl: orderTrackingUrl(order.id, locale),
  };
  return { order, to, email };
}

export type EmailResult = "sent" | "disabled" | "skipped" | "failed";

export type EmailKind = "confirmation" | "shipping";

export type EmailPreview =
  | { ok: true; locale: AppLocale; to: string; from: string; subject: string; html: string; attachment: string | null; sentAt: Date | null; canSend: boolean; note: string | null }
  | { ok: false; message: string };

/**
 * Aperçu d'un e-mail de commande, tel qu'il partirait maintenant (sans rien envoyer ni émettre de facture :
 * une facture pas encore émise le sera à l'envoi, avec le numéro suivant).
 */
export async function previewOrderEmail(orderId: string, kind: EmailKind): Promise<EmailPreview> {
  const loaded = await loadOrder(orderId);
  if (!loaded) return { ok: false, message: "Commande introuvable." };
  if (!loaded.to) return { ok: false, message: "Pas d'adresse e-mail pour cette commande." };
  const { order } = loaded;
  const shop = await getShopSettings();
  const from = process.env.MAIL_FROM || "(MAIL_FROM non configuré)";
  if (kind === "confirmation") {
    const invoice = await prisma.invoice.findUnique({ where: { orderId }, select: { number: true, data: true } });
    const mail = orderConfirmationEmail(loaded.email, shop, invoice?.number ?? null);
    const paid = order.status === "PAID";
    return {
      ok: true,
      locale: loaded.email.locale,
      to: loaded.to,
      from,
      subject: mail.subject,
      html: mail.html,
      attachment: invoice ? invoiceFileName(invoice) : "Facture PDF (émise à l'envoi)",
      sentAt: order.confirmationEmailAt,
      canSend: paid,
      note: paid ? null : "Commande non payée : la confirmation ne peut pas être envoyée.",
    };
  }
  const shipped = order.status === "PAID" && ["SHIPPED", "DELIVERED"].includes(order.fulfillmentStatus);
  const mail = shippingEmail(loaded.email, shop, order.carrier, order.trackingNumber, order.trackingUrl);
  return {
    ok: true,
    locale: loaded.email.locale,
    to: loaded.to,
    from,
    subject: mail.subject,
    html: mail.html,
    attachment: null,
    sentAt: order.shippingEmailAt,
    canSend: shipped,
    note: shipped
      ? order.trackingNumber
        ? null
        : "Pas de numéro de suivi : l'e-mail partira sans lien de suivi."
      : "Commande pas encore expédiée : passez-la en « Expédiée » pour envoyer cet avis (il part alors automatiquement).",
  };
}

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
          ? [{ filename: invoiceFileName(invoice), content: await renderInvoicePdf(invoice), contentType: "application/pdf" }]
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
      const sent = await sendMail({ to: loaded.to, ...shippingEmail(loaded.email, shop, loaded.order.carrier, loaded.order.trackingNumber, loaded.order.trackingUrl) });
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
