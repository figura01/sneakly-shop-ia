import { getTranslations } from "next-intl/server";
import { after, type NextRequest } from "next/server";
import { isLocale, routing } from "@/i18n/routing";
import type { Currency } from "@/lib/catalog";
import { clientIp } from "@/lib/client-ip";
import { isOrderId, type CheckoutRequest, type CheckoutResponse } from "@/lib/checkout";
import { auth } from "@/server/auth";
import { canAccessCheckout, rememberCheckout } from "@/server/checkout-access";
import { createCheckout, releaseStaleReservations } from "@/server/orders";

const currencies: readonly Currency[] = ["EUR", "USD", "GBP", "CHF"];

// POST /api/commande : { currency, items: [{ sku, quantity }], expectedTotalCents }
// → 200 { status: "ok", url } (page de paiement Stripe)
// → 429 : trop de commandes en attente ou créées depuis cette adresse IP ou ce compte
// → 409 { status: "changed", items } (stock ou prix changés : le panier se met à jour)
export async function POST(request: NextRequest) {
  const input = parse(await request.json().catch(() => null));
  const t = await getTranslations({ locale: input?.locale ?? routing.defaultLocale, namespace: "checkout" });
  if (!input) return json({ status: "error", error: t("invalidCart") }, 400);

  // Adresse publique du site pour les retours depuis Stripe (SITE_URL derrière un proxy)
  const origin = (process.env.SITE_URL || request.nextUrl.origin).replace(/\/+$/, "");

  // Après la réponse : rend le stock des paiements abandonnés dont le webhook se serait perdu
  after(() => releaseStaleReservations().catch((error) => console.error("Nettoyage des réservations :", error)));

  try {
    // Commande précédente à annuler : seulement si elle vient de ce navigateur ou de ce compte
    if (input.replaceOrderId && !(await canAccessCheckout(input.replaceOrderId))) input.replaceOrderId = undefined;
    // Client connecté : la commande rejoint son compte. Sinon, commande invitée.
    const session = await auth.api.getSession({ headers: request.headers });
    const customer = session ? { id: session.user.id, email: session.user.email } : undefined;
    const result = await createCheckout(input, origin, customer, clientIp(request.headers.get("x-forwarded-for")));
    switch (result.status) {
      case "ok":
        // Seul ce navigateur (ou le compte du client) pourra ouvrir la page de paiement
        await rememberCheckout(result.orderId);
        return json(result, 200);
      case "changed":
        return json(result, 409);
      case "limited":
        return json({ status: "error", error: t("limited") }, 429);
      case "unconfigured":
        return json({ status: "error", error: t("unconfigured") }, 503);
      default:
        return json(result, 400);
    }
  } catch (error) {
    console.error("Création du paiement impossible :", error);
    return json({ status: "error", error: t("unavailable") }, 502);
  }
}

function json(body: CheckoutResponse, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function parse(body: unknown): CheckoutRequest | null {
  if (!body || typeof body !== "object") return null;
  const { currency, items, expectedTotalCents, replaceOrderId, locale } = body as Record<string, unknown>;
  if (!currencies.includes(currency as Currency) || !Array.isArray(items)) return null;
  const parsed: CheckoutRequest["items"] = [];
  for (const item of items) {
    const { sku, quantity } = (item ?? {}) as Record<string, unknown>;
    if (typeof sku !== "string" || !sku || sku.length > 64) return null;
    if (!Number.isInteger(quantity) || (quantity as number) < 1) return null;
    parsed.push({ sku, quantity: quantity as number });
  }
  const expected = Number.isInteger(expectedTotalCents) ? (expectedTotalCents as number) : undefined;
  const replace = typeof replaceOrderId === "string" && isOrderId(replaceOrderId) ? replaceOrderId : undefined;
  return {
    currency: currency as Currency,
    items: parsed,
    expectedTotalCents: expected,
    replaceOrderId: replace,
    locale: isLocale(locale) ? locale : routing.defaultLocale,
  };
}
