import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { orderConfirmationEmail, shippingEmail, type EmailOrder } from "./email-templates";

// E-mails de commande dans la langue de la commande (sans base ni envoi) : npm test

const shop = { legalName: "Sneakly SAS", address: "1 rue de la Course\n75011 Paris", email: "bonjour@sneakly.test" };
const order = (locale: "fr" | "en"): EmailOrder => ({
  locale,
  number: "SNK-000042",
  customerName: "Alex Martin",
  currency: "EUR",
  subtotalCents: 12900,
  shippingCents: 0,
  totalCents: 12900,
  items: [{ productName: "Pace 3", colorwayName: locale === "en" ? "Petrol blue" : "Bleu pétrole", sizeLabel: locale === "en" ? "Size 42" : "Pointure 42", quantity: 1, unitPriceCents: 12900 }],
  address: ["Alex Martin", "1 High Street", "SW1A 1AA London", locale === "en" ? "United Kingdom" : "Royaume-Uni"],
  trackingPageUrl: `https://example.test${locale === "en" ? "/en" : ""}/suivi/abc.def`,
});

describe("e-mail de confirmation", () => {
  it("reste en français par défaut", () => {
    const mail = orderConfirmationEmail(order("fr"), shop, "FA-2026-000001");
    assert.equal(mail.subject, "Votre commande Sneakly SNK-000042 est confirmée");
    assert.match(mail.html, /<html lang="fr">/);
    assert.match(mail.html, /Bonjour Alex,/);
    assert.match(mail.html, /Sous-total/);
    assert.match(mail.text, /Total : 129,00/);
  });

  it("part en anglais pour une commande passée sur /en", () => {
    const mail = orderConfirmationEmail(order("en"), shop, "FA-2026-000001");
    assert.equal(mail.subject, "Your Sneakly order SNK-000042 is confirmed");
    assert.match(mail.html, /<html lang="en">/);
    assert.match(mail.html, /Hello Alex,/);
    assert.match(mail.html, /Track my order/);
    assert.match(mail.html, /€129\.00/);
    assert.match(mail.html, /Your invoice FA-2026-000001 is attached/);
    assert.match(mail.html, /<a href="mailto:bonjour@sneakly\.test"/);
    assert.match(mail.text, /Total: €129\.00/);
    for (const french of ["Bonjour", "Livraison", "Sous-total", "Offerte", "Une question", "Merci"]) assert.ok(!mail.html.includes(french), french);
  });
});

describe("avis d'expédition", () => {
  it("traduit le suivi et garde le lien transporteur cliquable", () => {
    const mail = shippingEmail({ ...order("en"), trackingPageUrl: null }, shop, "Colissimo", "6A123", null);
    assert.equal(mail.subject, "Your Sneakly order SNK-000042 has shipped");
    assert.match(mail.html, /Carrier: <strong>Colissimo<\/strong>/);
    assert.match(mail.html, /Track my parcel/);
    assert.match(mail.text, /Carrier: Colissimo · Tracking number: 6A123/);
  });

  it("échappe le lien secondaire vers le transporteur", () => {
    const mail = shippingEmail(order("fr"), shop, "Colissimo", "6A<1>", null);
    assert.match(mail.html, /Ou directement <a href="https:\/\/www\.laposte\.fr\/[^"]*6A%3C1%3E" style="color:#046380">chez le transporteur<\/a>\./);
    assert.match(mail.html, /6A&lt;1&gt;/);
  });
});
