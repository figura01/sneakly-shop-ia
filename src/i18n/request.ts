import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { routing } from "./routing";

// Langue de la requête : segment [locale] de l'URL (root params) pour les pages ; dans les
// Server Actions et routes API (où les root params n'existent pas), l'en-tête posé par le proxy
// ou la langue passée explicitement.
export default getRequestConfig(async ({ locale: explicit, requestLocale }) => {
  let locale = explicit;
  if (!locale) {
    try {
      locale = await rootLocale();
    } catch {
      locale = undefined;
    }
  }
  if (!locale) locale = await requestLocale;
  if (!locale) locale = routing.defaultLocale;
  if (!hasLocale(routing.locales, locale)) notFound();
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "Europe/Paris",
  };
});
