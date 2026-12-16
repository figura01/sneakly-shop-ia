import type { NextRequest } from "next/server";
import { DEFAULT_CURRENCY, type Currency } from "@/lib/catalog";
import { getCartItems, MAX_CART_SKUS } from "@/server/cart";

const currencies: readonly Currency[] = ["EUR", "USD", "GBP", "CHF"];

// GET /api/panier?devise=EUR&langue=en&sku=A&sku=B : état à jour (prix, stock, noms dans la langue du site) des articles du panier.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const skus = [...new Set(params.getAll("sku").filter(Boolean))];
  if (skus.length > MAX_CART_SKUS) {
    return Response.json({ error: `Au plus ${MAX_CART_SKUS} articles.` }, { status: 400 });
  }
  const devise = params.get("devise") as Currency | null;
  const currency = devise && currencies.includes(devise) ? devise : DEFAULT_CURRENCY;
  try {
    const items = await getCartItems(skus, currency, params.get("langue") === "en" ? "en" : "fr");
    return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Vérification du panier impossible :", error);
    return Response.json({ error: "Service indisponible" }, { status: 503 });
  }
}
