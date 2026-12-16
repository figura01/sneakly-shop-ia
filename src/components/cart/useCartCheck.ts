"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import type { CartItemInfo } from "@/lib/cart";
import { useCart } from "@/stores/cart";
import { useCurrency } from "@/stores/currency";

/**
 * Revérifie prix et stock des articles du panier (GET /api/panier) et met le panier à jour :
 * quantités ramenées au stock disponible, articles retirés de la vente marqués indisponibles.
 * La requête ne dépend que de la liste des SKU et de la devise : changer une quantité ne relance rien,
 * changer de devise remet les prix dans la nouvelle devise, changer de langue remet les noms dans la nouvelle langue.
 */
export function useCartCheck({ enabled = true } = {}) {
  const hydrated = useCart((s) => s.hydrated);
  const skus = useCart(useShallow((s) => s.lines.map((l) => l.sku).sort()));
  const reconcile = useCart((s) => s.reconcile);
  const currency = useCurrency();
  const locale = useLocale();

  const query = useQuery({
    queryKey: ["panier", currency, locale, skus],
    enabled: enabled && hydrated && skus.length > 0,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ devise: currency, langue: locale });
      for (const sku of skus) params.append("sku", sku);
      const res = await fetch(`/api/panier?${params}`, { signal, cache: "no-store" });
      if (!res.ok) throw new Error(`Vérification du panier : HTTP ${res.status}`);
      return ((await res.json()) as { items: CartItemInfo[] }).items;
    },
  });

  useEffect(() => {
    if (query.data) reconcile(query.data);
  }, [query.data, reconcile]);

  return query;
}
