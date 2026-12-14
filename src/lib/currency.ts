import { DEFAULT_CURRENCY, type Currency } from "./catalog";

// Devise d'affichage et de paiement, choisie par le visiteur et gardée dans un cookie (un an).
// Les prix ne sont pas convertis : chaque produit a un prix fixe par devise (table Price).
// Sans cookie (premier passage, robots), les prix sont en euros.

export const CURRENCIES = ["EUR", "USD", "GBP", "CHF"] as const satisfies readonly Currency[];
export const CURRENCY_COOKIE = "devise";
export const CURRENCY_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const isCurrency = (value: unknown): value is Currency => CURRENCIES.includes(value as Currency);

export const parseCurrency = (value: unknown): Currency => (isCurrency(value) ? value : DEFAULT_CURRENCY);

/** Symbole court affiché dans le sélecteur. */
export const currencySymbol: Record<Currency, string> = { EUR: "€", USD: "$", GBP: "£", CHF: "CHF" };
