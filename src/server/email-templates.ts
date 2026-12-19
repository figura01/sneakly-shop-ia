import "server-only";
import { orderText } from "@/i18n/order-text";
import type { AppLocale } from "@/i18n/routing";
import { formatPrice, type Currency } from "@/lib/catalog";

// ---------------------------------------------------------------------------
// Gabarits des e-mails clients : HTML à styles en ligne (seul format lu partout : Gmail, Outlook…)
// et version texte, dans la langue de la commande (messages/<langue>.json, espace « emails »).
// Toutes les données sont échappées.
// ---------------------------------------------------------------------------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

import { siteUrl } from "@/lib/site";

export { siteUrl };

type Shop = { legalName: string; address: string; email: string };

type T = ReturnType<typeof orderText>;

/** Texte traduit échappé dont un paramètre est remplacé par du HTML (lien) déjà prêt. */
const withHtml = (t: T, key: string, name: string, html: string) => esc(t(key, { [name]: "\u0000" })).replace("\u0000", html);

function layout({ locale, preheader, title, body, shop }: { locale: AppLocale; preheader: string; title: string; body: string; shop: Shop }) {
  const t = orderText(locale, "emails");
  const mail = `<a href="mailto:${esc(shop.email)}" style="color:#046380">${esc(shop.email)}</a>`;
  return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f3f7f6;font-family:Helvetica,Arial,sans-serif;color:#002f2f">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f6;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:#002f2f;padding:22px 28px">
  <a href="${siteUrl()}" style="color:#ffffff;font-size:24px;font-weight:bold;text-decoration:none"><img src="${siteUrl()}/brand/logo-email.png" width="210" height="64" alt="Sneakly Shop" style="display:block;border:0;outline:none;width:210px;height:64px"></a>
</td></tr>
<tr><td style="padding:28px">
  <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25">${esc(title)}</h1>
  ${body}
</td></tr>
<tr><td style="padding:18px 28px;background:#f3f7f6;font-size:12px;line-height:1.5;color:#5a6b6a">
  ${esc(shop.legalName)} · ${esc(shop.address.replace(/\n/g, ", "))}<br>
  ${withHtml(t, "question", "email", mail)}
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#f5c518;color:#002f2f;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:999px">${esc(label)}</a>`;

export type EmailOrder = {
  /** Langue de la commande : textes, prix et noms de pays */
  locale: AppLocale;
  number: string;
  customerName: string | null;
  currency: Currency;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  /** Noms et tailles déjà dans la langue de la commande */
  items: { productName: string; colorwayName: string; sizeLabel: string; quantity: number; unitPriceCents: number }[];
  address: string[];
  /** Page de suivi de la commande (lien signé, sans connexion), null si indisponible */
  trackingPageUrl: string | null;
};

const money = (o: EmailOrder, cents: number) => formatPrice(cents, o.currency, { locale: o.locale });

function itemsTable(o: EmailOrder) {
  const t = orderText(o.locale, "emails");
  const rows = o.items
    .map(
      (i) => `<tr>
  <td style="padding:10px 0;border-bottom:1px solid #dce6e2;font-size:14px"><strong>${esc(i.productName)}</strong><br>
    <span style="color:#5a6b6a">${esc(i.colorwayName)} · ${esc(i.sizeLabel)} · × ${i.quantity}</span></td>
  <td align="right" style="padding:10px 0;border-bottom:1px solid #dce6e2;font-size:14px;white-space:nowrap">${esc(money(o, i.unitPriceCents * i.quantity))}</td>
</tr>`,
    )
    .join("");
  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;font-size:${strong ? 16 : 14}px;${strong ? "font-weight:bold" : "color:#5a6b6a"}">${label}</td><td align="right" style="padding:4px 0;font-size:${strong ? 16 : 14}px;${strong ? "font-weight:bold" : ""}">${esc(value)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px">${rows}
${line(esc(t("subtotal")), money(o, o.subtotalCents))}
${line(esc(t("shipping")), o.shippingCents === 0 ? t("free") : money(o, o.shippingCents))}
${line(esc(t("total")), money(o, o.totalCents), true)}
</table>`;
}

const greet = (t: T, name: string | null) => (name ? t("greeting", { name: name.split(/\s+/)[0] }) : t("greetingAnonymous"));

export function orderConfirmationEmail(o: EmailOrder, shop: Shop, invoiceNumber: string | null) {
  const all = orderText(o.locale, "emails");
  const t = orderText(o.locale, "emails.confirmation");
  const title = t("title", { number: o.number });
  const trackingHtml = o.trackingPageUrl
    ? `<p style="margin:0 0 8px">${button(o.trackingPageUrl, t("trackButton"))}</p>
<p style="margin:0 0 20px;font-size:13px;line-height:1.5;color:#5a6b6a">${esc(t("trackHint"))}</p>`
    : "";
  const body = `<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${esc(greet(all, o.customerName))}</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">${esc(t("intro"))}</p>
${itemsTable(o)}
${o.address.length ? `<p style="margin:0 0 6px;font-weight:bold;font-size:14px">${esc(t("shipTo"))}</p><p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#5a6b6a">${o.address.map(esc).join("<br>")}</p>` : ""}
${invoiceNumber ? `<p style="margin:0 0 20px;font-size:14px;color:#5a6b6a">${esc(t("invoiceAttached", { number: invoiceNumber }))}</p>` : ""}
${trackingHtml}`;
  const text = [
    greet(all, o.customerName),
    "",
    t("textIntro", { number: o.number }),
    "",
    ...o.items.map(
      (i) =>
        `- ${all("itemLine", { name: i.productName, details: `${i.colorwayName}, ${i.sizeLabel}`, quantity: i.quantity, amount: money(o, i.unitPriceCents * i.quantity) })}`,
    ),
    all("totalLine", { amount: money(o, o.totalCents) }),
    "",
    o.address.length ? t("textShipTo", { address: o.address.join(", ") }) : "",
    invoiceNumber ? t("textInvoice", { number: invoiceNumber }) : "",
    o.trackingPageUrl ? t("textTrack", { url: o.trackingPageUrl }) : "",
    "",
    `${shop.legalName} · ${shop.email}`,
  ]
    .filter((l, i, a) => l !== "" || a[i - 1] !== "")
    .join("\n");
  return {
    subject: t("subject", { number: o.number }),
    html: layout({ locale: o.locale, preheader: t("preheader", { number: o.number }), title, body, shop }),
    text,
  };
}

/** Lien de suivi chez les transporteurs connus, sinon null. */
export function trackingUrl(carrier: string | null, tracking: string) {
  const c = (carrier ?? "").toLowerCase();
  const t = encodeURIComponent(tracking);
  if (c.includes("colissimo") || c.includes("la poste")) return `https://www.laposte.fr/outils/suivre-vos-envois?code=${t}`;
  if (c.includes("chronopost")) return `https://www.chronopost.fr/tracking-no-cms/suivi-page?listeNumerosLT=${t}`;
  if (c.includes("ups")) return `https://www.ups.com/track?tracknum=${t}`;
  if (c.includes("dhl")) return `https://www.dhl.com/fr-fr/home/tracking.html?tracking-id=${t}`;
  if (c.includes("mondial")) return `https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition=${t}`;
  return null;
}

export function shippingEmail(o: EmailOrder, shop: Shop, carrier: string | null, tracking: string | null, publicUrl: string | null = null) {
  const all = orderText(o.locale, "emails");
  const t = orderText(o.locale, "emails.shippingNotice");
  // Bouton : notre page de suivi ; lien secondaire : la page du transporteur (EasyPost ou site connu)
  const carrierUrl = publicUrl ?? (tracking ? trackingUrl(carrier, tracking) : null);
  const url = o.trackingPageUrl ?? carrierUrl;
  const title = t("title", { number: o.number });
  const carrierLink = carrierUrl ? `<a href="${esc(carrierUrl)}" style="color:#046380">${esc(t("carrierLink"))}</a>` : "";
  const trackingHtml = tracking
    ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.5">${esc(t("carrier"))} <strong>${esc(carrier ?? "—")}</strong><br>${esc(t("trackingNumber"))} <strong>${esc(tracking)}</strong></p>
${url ? `<p style="margin:0 0 20px">${button(url, t("trackParcel"))}</p>` : ""}
${carrierUrl && carrierUrl !== url ? `<p style="margin:-8px 0 20px;font-size:13px;color:#5a6b6a">${withHtml(t, "orCarrier", "link", carrierLink)}</p>` : ""}`
    : o.trackingPageUrl
      ? `<p style="margin:0 0 20px">${button(o.trackingPageUrl, t("trackOrder"))}</p>`
      : "";
  const body = `<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${esc(greet(all, o.customerName))}</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">${esc(t("intro"))}</p>
${trackingHtml}
${itemsTable(o)}`;
  const text = [
    greet(all, o.customerName),
    "",
    t("textIntro", { number: o.number }),
    tracking ? t("textTracking", { carrier: carrier ?? "—", tracking }) : "",
    url ? t("textTrackParcel", { url }) : o.trackingPageUrl ? t("textTrackOrder", { url: o.trackingPageUrl }) : "",
    "",
    `${shop.legalName} · ${shop.email}`,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    subject: t("subject", { number: o.number }),
    html: layout({ locale: o.locale, preheader: t("preheader", { number: o.number }), title, body, shop }),
    text,
  };
}
