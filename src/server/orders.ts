import "server-only";
import { createHmac } from "node:crypto";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_QUANTITY } from "@/lib/cart";
import { catalogText } from "@/i18n/catalog-text";
import { formatSize, localized, type Currency } from "@/lib/catalog";
import { CHECKOUT_TTL_MINUTES, formatOrderNumber, SHIPPING_COUNTRIES, type CheckoutRequest, type CheckoutResponse } from "@/lib/checkout";
import { countryName } from "@/lib/addresses";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { getCartItems, MAX_CART_SKUS } from "./cart";
import { deliveryAddress, getCustomerAddresses } from "./addresses";
import { prisma } from "./db";
import { ensureInvoice } from "./invoices";
import { sendOrderConfirmation } from "./order-emails";
import { getStripe, getStripePublishableKey, type Stripe } from "./stripe";

// ---------------------------------------------------------------------------
// Commande et paiement (Stripe Checkout intégré au site, page /paiement)
//
// 1. « Commander » : prix et stock relus en base (jamais ceux du navigateur), commande PENDING
//    créée et stock réservé dans la même transaction, puis session Stripe de 35 minutes.
//    Le formulaire de paiement Stripe s'affiche dans la page /paiement du site (« embedded checkout »).
//    Sans clé publique Stripe configurée, repli sur la page de paiement hébergée par Stripe.
// 2. Paiement accepté : le webhook (ou le retour de paiement sur le site, en secours) passe la commande en PAID.
// 3. Paiement abandonné, annulé ou refusé : la commande passe en CANCELED et le stock est rendu.
//
// Chaque changement de statut est un UPDATE … WHERE status = <attendu> : un événement Stripe reçu
// deux fois (Stripe renvoie tant qu'il n'a pas de réponse 2xx), ou traité en même temps par le
// webhook et le retour de paiement, ne s'applique qu'une seule fois.
// ---------------------------------------------------------------------------

type AllowedCountry = Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry;

/** Pays de livraison proposés sur la page de paiement. */
const STRIPE_SHIPPING_COUNTRIES: AllowedCountry[] = [...SHIPPING_COUNTRIES];

/** Livraison offerte pour l'instant (frais à brancher ici plus tard). */
const SHIPPING_CENTS = 0;

/** Une commande en attente dont la session a expiré depuis ce délai est vérifiée auprès de Stripe. */
const STALE_GRACE_MS = 5 * 60_000;

/** Garde-fous contre le blocage du stock par des commandes jamais payées. */
const MAX_ORDER_UNITS = 20; // articles par commande, toutes références confondues
const MAX_PENDING_ORDERS = 5; // paiements en cours par adresse IP, et par compte
const MAX_ORDERS_PER_HOUR = 20; // commandes créées par adresse IP, et par compte
const CLIENT_KEY_TTL_MS = 24 * 60 * 60_000;

class StockChanged extends Error {}
class TooManyOrders extends Error {}

/** Empreinte de l'adresse IP : permet de compter les commandes sans conserver l'adresse. */
function clientKeyOf(ip: string | null) {
  const secret = process.env.BETTER_AUTH_SECRET;
  return ip && secret ? createHmac("sha256", secret).update(`sneakly/checkout-client:${ip}`).digest("base64url") : null;
}

/** Refuse la commande si l'adresse IP ou le compte en a déjà trop. À appeler dans la transaction qui la crée. */
async function enforceOrderLimits(tx: Prisma.TransactionClient, clientKey: string | null, userId: string | undefined) {
  const owners: { lock: string; where: Prisma.OrderWhereInput }[] = [];
  if (clientKey) owners.push({ lock: `ip:${clientKey}`, where: { clientKey } });
  if (userId) owners.push({ lock: `user:${userId}`, where: { userId } });
  for (const { lock, where } of owners) {
    // Verrou relâché en fin de transaction : des requêtes simultanées sont comptées l'une après l'autre
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sneakly-checkout:${lock}`}))`;
    const pending = await tx.order.count({ where: { ...where, status: "PENDING" } });
    const recent = await tx.order.count({ where: { ...where, createdAt: { gt: new Date(Date.now() - 60 * 60_000) } } });
    if (pending >= MAX_PENDING_ORDERS || recent >= MAX_ORDERS_PER_HOUR) throw new TooManyOrders();
  }
}

export type CheckoutResult = CheckoutResponse | { status: "unconfigured" } | { status: "limited" };

/** Client connecté qui passe commande (absent pour une commande invitée). */
export type CheckoutCustomer = { id: string; email: string };

/**
 * Crée la commande, réserve le stock et ouvre la session de paiement Stripe.
 * `origin` : adresse publique du site, pour les retours depuis Stripe.
 * `ip` : adresse du client, pour limiter les réservations.
 * `customer` : compte connecté, auquel la commande est rattachée (e-mail prérempli chez Stripe).
 */
export async function createCheckout(input: CheckoutRequest, origin: string, customer?: CheckoutCustomer, ip: string | null = null): Promise<CheckoutResult> {
  const stripe = getStripe();
  if (!stripe) return { status: "unconfigured" };

  const { currency } = input;
  const locale = input.locale === "en" ? "en" : "fr";
  const t = await getTranslations({ locale, namespace: "checkout" });
  const catalog = catalogText(await getTranslations({ locale, namespace: "catalog" }), locale);
  // Pages du site dans la langue du client (/en/… en anglais)
  const prefix = locale === "fr" ? "" : `/${locale}`;
  if (input.replaceOrderId) await abandonCheckout(input.replaceOrderId);
  // Une ligne par SKU (quantités additionnées), dans les limites du panier
  const quantities = new Map<string, number>();
  for (const { sku, quantity } of input.items) quantities.set(sku, (quantities.get(sku) ?? 0) + quantity);
  const skus = [...quantities.keys()];
  if (skus.length === 0) return { status: "error", error: t("empty") };
  if (skus.length > MAX_CART_SKUS) return { status: "error", error: t("tooManySkus", { max: MAX_CART_SKUS }) };
  if ([...quantities.values()].some((q) => q > MAX_QUANTITY)) {
    return { status: "error", error: t("tooMany", { max: MAX_QUANTITY }) };
  }
  if ([...quantities.values()].reduce((sum, q) => sum + q, 0) > MAX_ORDER_UNITS) {
    return { status: "error", error: t("tooManyUnits", { max: MAX_ORDER_UNITS }) };
  }

  const variants = await prisma.variant.findMany({
    where: { sku: { in: skus }, colorway: { product: { published: true } } },
    select: {
      id: true,
      sku: true,
      size: true,
      stock: true,
      colorway: {
        select: {
          name: true,
          nameEn: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
          product: {
            select: { name: true, nameEn: true, slug: true, sizeSystem: true, prices: { where: { currency }, select: { amountCents: true } } },
          },
        },
      },
    },
  });
  const bySku = new Map(variants.map((v) => [v.sku, v]));

  // Libellés copiés sur la commande en français (administration, factures) et en anglais s'ils existent
  // (pages client sur /en) ; la page de paiement Stripe les affiche dans la langue du client
  const lines: (Prisma.OrderItemCreateManyOrderInput & { variantId: string })[] = [];
  for (const [sku, quantity] of quantities) {
    const v = bySku.get(sku);
    const price = v?.colorway.product.prices[0]?.amountCents;
    // Article retiré de la vente, sans prix dans la devise, ou stock insuffisant
    if (!v || price == null || v.stock < quantity) return changed(skus, currency, locale);
    const product = v.colorway.product;
    lines.push({
      variantId: v.id,
      sku,
      productName: product.name,
      productSlug: product.slug,
      colorwayName: v.colorway.name,
      productNameEn: product.nameEn,
      colorwayNameEn: v.colorway.nameEn,
      sizeLabel: formatSize(product.sizeSystem, v.size),
      image: v.colorway.images[0]?.url ?? null,
      unitPriceCents: price,
      quantity,
    });
  }
  // Ordre fixe des mises à jour de stock : deux commandes simultanées ne se bloquent pas mutuellement
  lines.sort((a, b) => a.variantId.localeCompare(b.variantId));

  const subtotalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const totalCents = subtotalCents + SHIPPING_CENTS;
  // Le panier affichait un autre total (prix modifié entre-temps) : on prévient avant de payer
  if (input.expectedTotalCents != null && input.expectedTotalCents !== subtotalCents) return changed(skus, currency, locale);

  // Client connecté avec une adresse dans son profil : livraison à son adresse de livraison, sinon à son
  // domicile, sans la ressaisir chez Stripe. Sinon, Stripe demande l'adresse au paiement.
  const ship = customer ? deliveryAddress(await getCustomerAddresses(customer.id)) : null;

  const expiresAt = new Date(Date.now() + CHECKOUT_TTL_MINUTES * 60_000);
  const clientKey = clientKeyOf(ip);
  if (!clientKey && process.env.NODE_ENV === "production") {
    console.warn("Commande sans adresse IP exploitable (X-Forwarded-For) : la limite de réservations par adresse ne s'applique pas.");
  }
  let order: { id: string; number: number };
  try {
    order = await prisma.$transaction(async (tx) => {
      await enforceOrderLimits(tx, clientKey, customer?.id);
      for (const l of lines) {
        // Réservation : ne décrémente que s'il reste assez de stock à cet instant
        const { count } = await tx.variant.updateMany({
          where: { id: l.variantId, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        });
        if (count === 0) throw new StockChanged();
      }
      return tx.order.create({
        data: {
          currency,
          locale,
          subtotalCents,
          shippingCents: SHIPPING_CENTS,
          totalCents,
          expiresAt,
          userId: customer?.id,
          clientKey,
          ...(ship && {
            customerName: ship.name,
            phone: ship.phone,
            shippingAddress: {
              name: ship.name,
              line1: ship.line1,
              line2: ship.line2,
              postal_code: ship.postalCode,
              city: ship.city,
              country: ship.country,
            },
          }),
          items: { create: lines },
        },
        select: { id: true, number: true },
      });
    });
  } catch (error) {
    if (error instanceof TooManyOrders) return { status: "limited" };
    if (error instanceof StockChanged) return changed(skus, currency, locale);
    throw error;
  }

  // Formulaire intégré au site si la clé publique est là, sinon page hébergée par Stripe
  const embedded = Boolean(getStripePublishableKey());
  // Retour sur le catalogue, où une modale confirme la commande (voir PaymentReturn)
  const returnUrl = `${origin}${prefix}/running?paiement={CHECKOUT_SESSION_ID}`;
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        ...(embedded
          ? { ui_mode: "embedded_page", return_url: returnUrl }
          : { success_url: returnUrl, cancel_url: `${origin}${prefix}/commande/annulee?commande=${order.id}` }),
        locale,
        client_reference_id: order.id,
        customer_email: customer?.email,
        metadata: {
          orderId: order.id,
          orderNumber: formatOrderNumber(order.number),
          ...(ship && { addressSource: "profile" }),
        },
        payment_intent_data: {
          description: t("paymentDescription", { number: formatOrderNumber(order.number) }),
          metadata: { orderId: order.id },
          // Adresse du profil transmise à Stripe (contrôles anti-fraude, reçu)
          ...(ship && {
            shipping: {
              name: ship.name,
              phone: ship.phone ?? undefined,
              address: {
                line1: ship.line1,
                line2: ship.line2 ?? undefined,
                postal_code: ship.postalCode,
                city: ship.city,
                country: ship.country,
              },
            },
          }),
        },
        line_items: lines.map((l) => ({
          quantity: l.quantity,
          price_data: {
            currency: currency.toLowerCase(),
            unit_amount: l.unitPriceCents,
            product_data: {
              name: `${localized(locale, l.productName, l.productNameEn)} · ${localized(locale, l.colorwayName, l.colorwayNameEn)}`,
              description: catalog.sizeLabel(l.sizeLabel),
              images: l.image ? [cloudinaryUrl(l.image, { width: 600 })] : undefined,
              metadata: { sku: l.sku },
            },
          },
        })),
        ...(!ship && { shipping_address_collection: { allowed_countries: STRIPE_SHIPPING_COUNTRIES } }),
        shipping_options: ship ? undefined : [
          {
            shipping_rate_data: {
              type: "fixed_amount",
              display_name: t("freeShipping"),
              fixed_amount: { amount: SHIPPING_CENTS, currency: currency.toLowerCase() },
              delivery_estimate: {
                minimum: { unit: "business_day", value: 2 },
                maximum: { unit: "business_day", value: 4 },
              },
            },
          },
        ],
        phone_number_collection: { enabled: !ship?.phone },
        // Couleurs de la boutique sur le formulaire Stripe (Barlow n'est pas proposée par Stripe)
        branding_settings: {
          display_name: "Sneakly",
          background_color: "#ffffff",
          button_color: "#002F2F",
          border_style: "pill",
          font_family: "inter",
        },
        expires_at: Math.floor(expiresAt.getTime() / 1000),
      },
      // Un nouvel essai réseau du SDK ne crée pas une seconde session pour la même commande
      { idempotencyKey: `checkout-${order.id}` },
    );
  } catch (error) {
    await cancelOrder(order.id);
    throw error;
  }
  const url = embedded ? `${prefix}/paiement?commande=${order.id}` : session.url;
  if (!url || (embedded && !session.client_secret)) {
    await cancelOrder(order.id);
    throw new Error(`Session Stripe ${session.id} sans page de paiement`);
  }
  await prisma.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
  return { status: "ok", url, orderId: order.id };
}

async function changed(skus: string[], currency: Currency, locale: string): Promise<CheckoutResponse> {
  return { status: "changed", items: await getCartItems(skus, currency, locale) };
}

/**
 * Annule une commande en attente et rend son stock. Sans effet si elle n'est plus en attente
 * (déjà payée ou déjà annulée) : on peut l'appeler plusieurs fois sans risque.
 */
export async function cancelOrder(orderId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: "CANCELED" } });
    if (count === 0) return false;
    const items = await tx.orderItem.findMany({
      where: { orderId, variantId: { not: null } },
      select: { variantId: true, quantity: true },
      orderBy: { variantId: "asc" },
    });
    for (const item of items) {
      await tx.variant.update({ where: { id: item.variantId! }, data: { stock: { increment: item.quantity } } });
    }
    return true;
  });
}

/** Commande payée : enregistre le client et l'adresse saisis chez Stripe (sauf adresse venue du profil). Le stock est déjà réservé. */
async function markPaid(orderId: string, session: Stripe.Checkout.Session) {
  const customer = session.customer_details;
  const shipping = session.collected_information?.shipping_details;
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  // Adresse du profil : déjà enregistrée sur la commande à sa création, on ne la remplace pas
  const fromProfile = session.metadata?.addressSource === "profile";
  const data = {
    status: "PAID" as const,
    paidAt: new Date(),
    email: customer?.email ?? null,
    customerName: fromProfile ? undefined : (shipping?.name ?? customer?.name ?? null),
    phone: fromProfile ? (customer?.phone ?? undefined) : (customer?.phone ?? null),
    shippingAddress: shipping ? ({ name: shipping.name, ...shipping.address } satisfies Prisma.InputJsonValue) : undefined,
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntent,
  };

  const { count } = await prisma.order.updateMany({ where: { id: orderId, status: "PENDING" }, data });
  if (count === 0) {
    // Cas anormal : paiement reçu pour une commande déjà annulée (réservation rendue). On la
    // marque payée et on reprend le stock, quitte à le rendre négatif : la commande est à honorer
    // ou à rembourser à la main, mais le paiement ne doit pas être perdu.
    const revived = await prisma.$transaction(async (tx) => {
      const res = await tx.order.updateMany({ where: { id: orderId, status: "CANCELED" }, data });
      if (res.count === 0) return false;
      const items = await tx.orderItem.findMany({
        where: { orderId, variantId: { not: null } },
        select: { variantId: true, quantity: true },
        orderBy: { variantId: "asc" },
      });
      for (const item of items) {
        await tx.variant.update({ where: { id: item.variantId! }, data: { stock: { decrement: item.quantity } } });
      }
      return true;
    });
    if (revived) {
      console.error(`Commande ${orderId} payée après son annulation : stock repris, à vérifier.`);
      await afterPayment(orderId);
    }
    return;
  }
  await afterPayment(orderId);

  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { totalCents: true, currency: true } });
  if (order && (session.amount_total !== order.totalCents || session.currency !== order.currency.toLowerCase())) {
    console.error(
      `Commande ${orderId} : montant payé ${session.amount_total} ${session.currency}, attendu ${order.totalCents} ${order.currency}.`,
    );
  }
}

/**
 * Suites du paiement : facture puis e-mail de confirmation (facture jointe). Un échec ne bloque pas
 * le paiement : la facture sera émise à la première demande, l'e-mail peut être renvoyé depuis l'administration.
 */
async function afterPayment(orderId: string) {
  try {
    await ensureInvoice(orderId);
  } catch (error) {
    console.error(`Facture de la commande ${orderId} non émise :`, error);
  }
  await sendOrderConfirmation(orderId);
}

/**
 * Applique l'état d'une session Stripe à sa commande (webhook, retour de paiement, annulation).
 * Renvoie l'id de la commande, ou null si la session n'en vient pas.
 */
export async function syncCheckoutSession(session: Stripe.Checkout.Session): Promise<string | null> {
  const orderId = session.metadata?.orderId ?? session.client_reference_id;
  if (!orderId) return null;
  if (session.status === "complete" && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
    await markPaid(orderId, session);
  } else if (session.status === "expired") {
    await cancelOrder(orderId);
  }
  // complete + unpaid : paiement différé en cours (virement…), la commande reste en attente
  return orderId;
}

/** Client revenu de Stripe par « Retour » : on ferme la session pour rendre le stock tout de suite. */
export async function abandonCheckout(orderId: string) {
  await connection(); // toujours au moment de la requête, jamais au prérendu
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, stripeSessionId: true } });
  if (!order || order.status !== "PENDING") return order?.status ?? null;
  const stripe = getStripe();
  if (!order.stripeSessionId || !stripe) {
    await cancelOrder(orderId);
  } else {
    try {
      await syncCheckoutSession(await stripe.checkout.sessions.expire(order.stripeSessionId));
    } catch {
      // Session déjà payée ou déjà expirée : on relit son état réel
      await syncCheckoutSession(await stripe.checkout.sessions.retrieve(order.stripeSessionId));
    }
  }
  return (await prisma.order.findUnique({ where: { id: orderId }, select: { status: true } }))?.status ?? null;
}

export type PaymentPage =
  | {
      status: "open";
      clientSecret: string;
      orderNumber: string;
      expiresAt: Date | null;
      /** Adresse prise dans le profil du client (Stripe ne la demande pas), sinon null */
      shippingTo: string[] | null;
    }
  | { status: "complete"; sessionId: string }
  | { status: "closed" }
  | { status: "not-found" }
  | { status: "unconfigured" };

/**
 * Page /paiement?commande=… : session Stripe de la commande, pour afficher le formulaire de paiement intégré.
 * Si la commande est déjà payée (ou en cours), on renvoie vers la confirmation ; si elle est annulée ou
 * expirée, le client repasse par son panier.
 */
export async function getPaymentPage(orderId: string, locale = "fr"): Promise<PaymentPage> {
  await connection(); // toujours au moment de la requête, jamais au prérendu
  const stripe = getStripe();
  if (!stripe || !getStripePublishableKey()) return { status: "unconfigured" };
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true, number: true, stripeSessionId: true, expiresAt: true, shippingAddress: true },
  });
  if (!order?.stripeSessionId) return { status: "not-found" };
  if (order.status === "CANCELED") return { status: "closed" };
  const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
  if (order.status === "PAID" || session.status === "complete") return { status: "complete", sessionId: session.id };
  if (session.status !== "open" || !session.client_secret) {
    await syncCheckoutSession(session); // session expirée : stock rendu tout de suite
    return { status: "closed" };
  }
  return {
    status: "open",
    clientSecret: session.client_secret,
    orderNumber: formatOrderNumber(order.number),
    expiresAt: order.expiresAt,
    shippingTo: session.metadata?.addressSource === "profile" ? jsonAddressLines(order.shippingAddress, locale) : null,
  };
}

/** Lignes d'une adresse enregistrée sur une commande (format Stripe : line1, postal_code…). */
function jsonAddressLines(json: Prisma.JsonValue | null, locale: string) {
  if (!json || typeof json !== "object" || Array.isArray(json)) return null;
  const a = json as Record<string, string | null | undefined>;
  return [a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.country ? countryName(a.country, locale) : null].filter(
    (l): l is string => Boolean(l),
  );
}

/**
 * Filet de sécurité si un webhook « session expirée » s'est perdu : les commandes encore en attente
 * longtemps après la fin de leur session sont vérifiées auprès de Stripe (stock rendu si abandon).
 */
export async function releaseStaleReservations() {
  await prisma.order.updateMany({
    where: { clientKey: { not: null }, createdAt: { lt: new Date(Date.now() - CLIENT_KEY_TTL_MS) } },
    data: { clientKey: null },
  });
  const stripe = getStripe();
  const stale = await prisma.order.findMany({
    where: { status: "PENDING", expiresAt: { lt: new Date(Date.now() - STALE_GRACE_MS) } },
    orderBy: { expiresAt: "asc" },
    take: 20,
    select: { id: true, stripeSessionId: true },
  });
  for (const order of stale) {
    try {
      if (!order.stripeSessionId) await cancelOrder(order.id);
      else if (stripe) await syncCheckoutSession(await stripe.checkout.sessions.retrieve(order.stripeSessionId));
    } catch (error) {
      console.error(`Vérification de la commande en attente ${order.id} impossible :`, error);
    }
  }
}

const orderSelect = {
  id: true,
  number: true,
  status: true,
  currency: true,
  subtotalCents: true,
  shippingCents: true,
  totalCents: true,
  email: true,
  customerName: true,
  shippingAddress: true,
  paidAt: true,
  userId: true,
  fulfillmentStatus: true,
  carrier: true,
  trackingNumber: true,
  trackingStatus: true,
  trackingUrl: true,
  items: {
    orderBy: { id: "asc" },
    select: {
      sku: true,
      productName: true,
      productNameEn: true,
      productSlug: true,
      colorwayName: true,
      colorwayNameEn: true,
      sizeLabel: true,
      image: true,
      unitPriceCents: true,
      quantity: true,
    },
  },
} satisfies Prisma.OrderSelect;

export type OrderSummary = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

export type ConfirmationResult =
  | { status: "unconfigured" }
  | { status: "not-found" }
  | { status: "ok"; order: OrderSummary; paymentPending: boolean };

/**
 * Retour de paiement (modale sur /running) : relit la session chez Stripe et met la commande à jour sans attendre le
 * webhook (qui peut arriver quelques secondes plus tard, ou jamais en local sans `stripe listen`).
 */
export async function confirmCheckout(sessionId: string): Promise<ConfirmationResult> {
  await connection(); // toujours au moment de la requête, jamais au prérendu
  const stripe = getStripe();
  if (!stripe) return { status: "unconfigured" };
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return { status: "not-found" };
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch (error) {
    if (error instanceof Error && "statusCode" in error && error.statusCode === 404) return { status: "not-found" };
    throw error;
  }
  const orderId = await syncCheckoutSession(session);
  if (!orderId) return { status: "not-found" };
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: orderSelect });
  if (!order) return { status: "not-found" };
  return { status: "ok", order, paymentPending: session.status === "complete" && session.payment_status === "unpaid" };
}

/**
 * Commandes d'un client pour sa page « Mon compte », les plus récentes d'abord (paiements abandonnés exclus).
 * Si son adresse e-mail est vérifiée (connexion Google, par exemple), on y ajoute aussi les commandes
 * passées en invité avec cette adresse avant la création du compte.
 */
type CustomerRef = { id: string; email: string; emailVerified: boolean };

/** Commandes visibles par un client : les siennes, et ses commandes invitées si son adresse est vérifiée. */
const customerOrdersWhere = (user: CustomerRef) => ({
  status: { not: "CANCELED" as const },
  OR: [
    { userId: user.id },
    ...(user.emailVerified ? [{ userId: null, email: { equals: user.email, mode: "insensitive" as const } }] : []),
  ],
});

/** La commande appartient-elle à ce client (même règle que la page /compte) ? */
export async function isCustomerOrder(user: CustomerRef, orderId: string) {
  return (await prisma.order.count({ where: { id: orderId, ...customerOrdersWhere(user) } })) > 0;
}

export async function listCustomerOrders(user: CustomerRef) {
  return prisma.order.findMany({
    where: customerOrdersWhere(user),
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { ...orderSelect, createdAt: true },
  });
}

export type CustomerOrder = Awaited<ReturnType<typeof listCustomerOrders>>[number];

/** Commande avec son suivi complet, pour la page de suivi. */
const trackedOrderSelect = {
  ...orderSelect,
  createdAt: true,
  shippedAt: true,
  deliveredAt: true,
  trackingEvents: true,
  trackingEstDelivery: true,
  trackingUpdatedAt: true,
} satisfies Prisma.OrderSelect;

/** Une commande du client, avec son suivi complet, pour la page « Suivi de commande ». Null si elle n'est pas à lui. */
export async function getCustomerOrder(user: CustomerRef, orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, ...customerOrdersWhere(user) },
    select: trackedOrderSelect,
  });
}

/** Commande affichée sur la page de suivi (espace client ou lien de l'e-mail). */
export type TrackedOrder = NonNullable<Awaited<ReturnType<typeof getCustomerOrder>>>;

/** Une commande pour la page de suivi ouverte par le lien de l'e-mail (jeton déjà vérifié). */
export async function getTrackedOrder(orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, status: { not: "CANCELED" } },
    select: trackedOrderSelect,
  });
}
