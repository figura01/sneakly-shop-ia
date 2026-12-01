"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import type { CartItemInfo } from "@/lib/cart";
import { DEFAULT_CURRENCY } from "@/lib/catalog";
import { useCart } from "@/stores/cart";

/**
 * Revérifie prix et stock des articles du panier (GET /api/panier) et met le panier à jour :
 * quantités ramenées au stock disponible, articles retirés de la vente marqués indisponibles.
 * La requête ne dépend que de la liste des SKU : changer une quantité ne relance rien.
 */
export function useCartCheck({ enabled = true } = {}) {
  const hydrated = useCart((s) => s.hydrated);
  const skus = useCart(useShallow((s) => s.lines.map((l) => l.sku).sort()));
  const reconcile = useCart((s) => s.reconcile);
  const currency = DEFAULT_CURRENCY; // le sélecteur de devise (cookie) viendra plus tard

  const query = useQuery({
    queryKey: ["panier", currency, skus],
    enabled: enabled && hydrated && skus.length > 0,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ devise: currency });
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
