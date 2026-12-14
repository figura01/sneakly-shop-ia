"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_CURRENCY, type Currency } from "@/lib/catalog";
import { CURRENCY_COOKIE, CURRENCY_COOKIE_MAX_AGE, parseCurrency } from "@/lib/currency";

// Devise côté navigateur : lue dans le cookie, que le serveur lit aussi (getCurrency).
// Changer de devise réécrit le cookie et prévient les composants abonnés ; le sélecteur
// relance ensuite le rendu serveur (router.refresh) pour les prix affichés par les pages.

const listeners = new Set<() => void>();

function read(): Currency {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${CURRENCY_COOKIE}=([^;]*)`));
  return parseCurrency(match?.[1]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCurrency(currency: Currency) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${CURRENCY_COOKIE}=${currency}; path=/; max-age=${CURRENCY_COOKIE_MAX_AGE}; samesite=lax${secure}`;
  for (const listener of listeners) listener();
}

/** `serverValue` : devise lue par le serveur, utilisée pendant l'hydratation (évite un écart de rendu). */
export function useCurrency(serverValue: Currency = DEFAULT_CURRENCY) {
  return useSyncExternalStore(subscribe, read, () => serverValue);
}
