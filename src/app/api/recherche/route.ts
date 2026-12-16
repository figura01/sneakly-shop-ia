import type { NextRequest } from "next/server";
import type { ProductSummary } from "@/lib/catalog";
import { parseCurrency } from "@/lib/currency";
import { cleanQuery, matchRayonLinks, MIN_QUERY_LENGTH, runSearch, SUGGESTION_LIMIT, summaryForQuery, type SearchLink } from "@/lib/search";
import { getSearchCatalog } from "@/server/products";

export type SearchSuggestions = {
  query: string;
  total: number;
  products: ProductSummary[];
  links: SearchLink[];
};

// GET /api/recherche?q=trail&devise=EUR&langue=en : suggestions affichées pendant la frappe (quelques produits + rayons).
// La page /recherche fait la même recherche côté serveur, avec tous les résultats.
export async function GET(request: NextRequest) {
  const q = cleanQuery(request.nextUrl.searchParams.get("q") ?? "");
  const empty: SearchSuggestions = { query: q, total: 0, products: [], links: [] };
  if (q.length < MIN_QUERY_LENGTH) return Response.json(empty);
  try {
    const params = request.nextUrl.searchParams;
    // Langue du site : noms et descriptions des produits suggérés (la recherche trouve les deux langues)
    const locale = params.get("langue") === "en" ? "en" : "fr";
    const catalog = await getSearchCatalog({ currency: parseCurrency(params.get("devise")), locale });
    const { tokens, results, total } = runSearch(catalog, { q, rayon: null, tri: "pertinence" });
    const body: SearchSuggestions = {
      query: q,
      total,
      products: results.slice(0, SUGGESTION_LIMIT).map((r) => summaryForQuery(r.summary, r.colorways, tokens)),
      links: matchRayonLinks(tokens),
    };
    // Mêmes réponses pour tout le monde (la devise et la langue sont dans l'URL) : le navigateur peut les garder une minute
    return Response.json(body, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (error) {
    console.error("Recherche indisponible :", error);
    return Response.json({ error: "Service indisponible" }, { status: 503 });
  }
}
