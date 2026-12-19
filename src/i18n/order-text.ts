// Textes d'une commande dans la langue où elle a été passée (Order.locale) : e-mails et factures.
// Ces textes partent hors d'une page (webhook Stripe, action d'administration, rendu PDF) : le
// traducteur est construit directement depuis messages/<langue>.json, sans contexte de requête
// (use-intl/core, le cœur de next-intl, sans React : utilisable aussi dans les tests).
import { createTranslator } from "use-intl/core";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { Translate } from "./catalog-text";
import type { AppLocale } from "./routing";

const messages = { fr, en } as const;

/** Langue enregistrée sur une commande ou une facture : français si absente ou inconnue. */
export const orderLocale = (value: unknown): AppLocale => (value === "en" ? "en" : "fr");

/** Traducteur d'un espace de messages (« emails », « invoice », « catalog »…) dans une langue donnée. */
export function orderText(locale: AppLocale, namespace: string): Translate {
  const t = createTranslator({ locale, messages: messages[locale] as Record<string, unknown>, namespace, timeZone: "Europe/Paris" }) as unknown as Translate;
  return (key, values) => t(key, values);
}

/** Noms de pays (« France », « Allemagne » / « Germany ») dans la langue de la commande. */
const countryNames = { fr: new Intl.DisplayNames(["fr"], { type: "region" }), en: new Intl.DisplayNames(["en-GB"], { type: "region" }) };
export const countryName = (locale: AppLocale, code: string) => countryNames[locale].of(code) ?? code;

/** Date courte (« 19/12/2026 ») à l'heure de Paris. */
export const orderDate = (locale: AppLocale, iso: string | Date) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
