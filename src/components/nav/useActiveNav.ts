"use client";

import { useSearchParams } from "next/navigation";
import { navLinks } from "@/data/catalog";
import { usePathname } from "@/i18n/navigation";

// Entrée du menu correspondant à l'URL courante : même chemin et mêmes paramètres que le lien.
// Si plusieurs entrées conviennent (/running?genre=hommes vaut pour « Running » et « Hommes »),
// la plus précise l'emporte (chemin lu sans le préfixe de langue /en). Aucune entrée active hors des pages liste (fiche produit, panier…).
export function useActiveNav(): string | undefined {
  const pathname = usePathname();
  const params = useSearchParams();
  let best: { href: string; score: number } | undefined;
  for (const l of navLinks) {
    const url = new URL(l.href, "http://x");
    if (url.pathname !== pathname) continue;
    const wanted = [...url.searchParams];
    const ok = wanted.every(([k, v]) => (params.get(k) ?? "").split(",").includes(v));
    if (ok && (!best || wanted.length > best.score)) best = { href: l.href, score: wanted.length };
  }
  return best?.href;
}
