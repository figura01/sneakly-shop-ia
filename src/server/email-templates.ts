import "server-only";
import { formatPrice, type Currency } from "@/lib/catalog";

// ---------------------------------------------------------------------------
// Gabarits des e-mails clients : HTML à styles en ligne (seul format lu partout : Gmail, Outlook…)
// et version texte. Toutes les données sont échappées.
// ---------------------------------------------------------------------------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

import { siteUrl } from "@/lib/site";

export { siteUrl };

type Shop = { legalName: string; address: string; email: string };

function layout({ preheader, title, body, shop }: { preheader: string; title: string; body: string; shop: Shop }) {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f3f7f6;font-family:Helvetica,Arial,sans-serif;color:#002f2f">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f6;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:#002f2f;padding:22px 28px">
  <a href="${siteUrl()}" style="color:#ffffff;font-size:24px;font-weight:bold;text-decoration:none"><img src="${siteUrl()}/brand/logo-email.png" width="220" height="60" alt="Sneakly Shop" style="display:block;border:0;outline:none;width:220px;height:60px"></a>
</td></tr>
<tr><td style="padding:28px">
  <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25">${esc(title)}</h1>
  ${body}
</td></tr>
<tr><td style="padding:18px 28px;background:#f3f7f6;font-size:12px;line-height:1.5;color:#5a6b6a">
  ${esc(shop.legalName)} · ${esc(shop.address.replace(/\n/g, ", "))}<br>
  Une question ? Répondez à cet e-mail ou écrivez à <a href="mailto:${esc(shop.email)}" style="color:#046380">${esc(shop.email)}</a>.
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:#f5c518;color:#002f2f;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:999px">${esc(label)}</a>`;

export type EmailOrder = {
  number: string;
  customerName: string | null;
  currency: Currency;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  items: { productName: string; colorwayName: string; sizeLabel: string; quantity: number; unitPriceCents: number }[];
  address: string[];
  /** Page de suivi de la commande (lien signé, sans connexion), null si indisponible */
  trackingPageUrl: string | null;
};

function itemsTable(o: EmailOrder) {
  const rows = o.items
    .map(
      (i) => `<tr>
  <td style="padding:10px 0;border-bottom:1px solid #dce6e2;font-size:14px"><strong>${esc(i.productName)}</strong><br>
    <span style="color:#5a6b6a">${esc(i.colorwayName)} · ${esc(i.sizeLabel)} · × ${i.quantity}</span></td>
  <td align="right" style="padding:10px 0;border-bottom:1px solid #dce6e2;font-size:14px;white-space:nowrap">${esc(formatPrice(i.unitPriceCents * i.quantity, o.currency))}</td>
</tr>`,
    )
    .join("");
  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;font-size:${strong ? 16 : 14}px;${strong ? "font-weight:bold" : "color:#5a6b6a"}">${label}</td><td align="right" style="padding:4px 0;font-size:${strong ? 16 : 14}px;${strong ? "font-weight:bold" : ""}">${esc(value)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px">${rows}
${line("Sous-total", formatPrice(o.subtotalCents, o.currency))}
${line("Livraison", o.shippingCents === 0 ? "Offerte" : formatPrice(o.shippingCents, o.currency))}
${line("Total", formatPrice(o.totalCents, o.currency), true)}
</table>`;
}

const greet = (name: string | null) => (name ? `Bonjour ${name.split(/\s+/)[0]},` : "Bonjour,");

export function orderConfirmationEmail(o: EmailOrder, shop: Shop, invoiceNumber: string | null) {
  const title = `Merci pour votre commande ${o.number}`;
  const trackingHtml = o.trackingPageUrl
    ? `<p style="margin:0 0 8px">${button(o.trackingPageUrl, "Suivre ma commande")}</p>
<p style="margin:0 0 20px;font-size:13px;line-height:1.5;color:#5a6b6a">Ce lien personnel affiche l&#39;avancement de votre commande et votre facture, sans avoir à vous connecter.</p>`
    : "";
  const body = `<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${esc(greet(o.customerName))}</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Votre paiement est bien reçu. Nous préparons votre commande, et vous recevrez un e-mail avec le numéro de suivi dès son expédition (2 à 4 jours ouvrés).</p>
${itemsTable(o)}
${o.address.length ? `<p style="margin:0 0 6px;font-weight:bold;font-size:14px">Livraison à</p><p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#5a6b6a">${o.address.map(esc).join("<br>")}</p>` : ""}
${invoiceNumber ? `<p style="margin:0 0 20px;font-size:14px;color:#5a6b6a">Votre facture ${esc(invoiceNumber)} est jointe à cet e-mail.</p>` : ""}
${trackingHtml}`;
  const text = [
    greet(o.customerName),
    "",
    `Merci pour votre commande ${o.number}. Votre paiement est bien reçu ; vous recevrez le numéro de suivi dès l'expédition.`,
    "",
    ...o.items.map((i) => `- ${i.productName} (${i.colorwayName}, ${i.sizeLabel}) × ${i.quantity} : ${formatPrice(i.unitPriceCents * i.quantity, o.currency)}`),
    `Total : ${formatPrice(o.totalCents, o.currency)}`,
    "",
    o.address.length ? `Livraison à : ${o.address.join(", ")}` : "",
    invoiceNumber ? `Facture ${invoiceNumber} jointe.` : "",
    o.trackingPageUrl ? `Suivre la commande et retrouver la facture : ${o.trackingPageUrl}` : "",
    "",
    `${shop.legalName} · ${shop.email}`,
  ]
    .filter((l, i, a) => l !== "" || a[i - 1] !== "")
    .join("\n");
  return { subject: `Votre commande Sneakly ${o.number} est confirmée`, html: layout({ preheader: `Paiement reçu, commande ${o.number} en préparation.`, title, body, shop }), text };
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
  // Bouton : notre page de suivi ; lien secondaire : la page du transporteur (EasyPost ou site connu)
  const carrierUrl = publicUrl ?? (tracking ? trackingUrl(carrier, tracking) : null);
  const url = o.trackingPageUrl ?? carrierUrl;
  const title = `Votre commande ${o.number} est en route`;
  const trackingHtml = tracking
    ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Transporteur : <strong>${esc(carrier ?? "—")}</strong><br>Numéro de suivi : <strong>${esc(tracking)}</strong></p>
${url ? `<p style="margin:0 0 20px">${button(url, "Suivre mon colis")}</p>` : ""}
${carrierUrl && carrierUrl !== url ? `<p style="margin:-8px 0 20px;font-size:13px;color:#5a6b6a">Ou directement <a href="${esc(carrierUrl)}" style="color:#046380">chez le transporteur</a>.</p>` : ""}`
    : o.trackingPageUrl
      ? `<p style="margin:0 0 20px">${button(o.trackingPageUrl, "Suivre ma commande")}</p>`
      : "";
  const body = `<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${esc(greet(o.customerName))}</p>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5">Bonne nouvelle : votre commande vient de partir de notre entrepôt.</p>
${trackingHtml}
${itemsTable(o)}`;
  const text = [
    greet(o.customerName),
    "",
    `Votre commande ${o.number} vient d'être expédiée.`,
    tracking ? `Transporteur : ${carrier ?? "—"} · Numéro de suivi : ${tracking}` : "",
    url ? `Suivre le colis : ${url}` : o.trackingPageUrl ? `Suivre la commande : ${o.trackingPageUrl}` : "",
    "",
    `${shop.legalName} · ${shop.email}`,
  ]
    .filter(Boolean)
    .join("\n");
  return { subject: `Votre commande Sneakly ${o.number} a été expédiée`, html: layout({ preheader: `Commande ${o.number} expédiée.`, title, body, shop }), text };
}
