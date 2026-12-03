// Adresses du profil client (domicile et livraison) : forme, validation et affichage.
// Partagé entre le formulaire du profil, le serveur et le paiement.
import { SHIPPING_COUNTRIES } from "@/lib/checkout";

export type AddressKind = "HOME" | "SHIPPING";

export type AddressInput = {
  name: string;
  line1: string;
  line2: string | null;
  postalCode: string;
  city: string;
  country: string;
  phone: string | null;
};

export type AddressField = keyof AddressInput;

export const addressKindLabels: Record<AddressKind, string> = {
  HOME: "Adresse de domicile",
  SHIPPING: "Adresse de livraison",
};

const countryNames = new Intl.DisplayNames(["fr"], { type: "region" });
export const countryName = (code: string) => countryNames.of(code) ?? code;

/** Pays proposés : ceux où la boutique livre, triés par nom. */
export const addressCountries = [...SHIPPING_COUNTRIES]
  .map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, "fr"));

export const isShippingCountry = (code: string) => (SHIPPING_COUNTRIES as readonly string[]).includes(code);

const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/\s+/g, " ").trim();

/** Codes postaux : format exact pour les pays courants, souple ailleurs (Royaume-Uni, Irlande…). */
const postalFormats: Record<string, RegExp> = {
  FR: /^\d{5}$/,
  MC: /^980\d{2}$/,
  DE: /^\d{5}$/,
  ES: /^\d{5}$/,
  IT: /^\d{5}$/,
  BE: /^\d{4}$/,
  LU: /^(L-)?\d{4}$/i,
  CH: /^\d{4}$/,
  AT: /^\d{4}$/,
  NL: /^\d{4} ?[A-Z]{2}$/i,
  PT: /^\d{4}-\d{3}$/,
};

/** Lit et vérifie le formulaire. Renvoie l'adresse ou les erreurs par champ. */
export function parseAddress(form: FormData): { ok: true; address: AddressInput } | { ok: false; errors: Partial<Record<AddressField, string>> } {
  const address: AddressInput = {
    name: clean(form.get("name")),
    line1: clean(form.get("line1")),
    line2: clean(form.get("line2")) || null,
    postalCode: clean(form.get("postalCode")).toUpperCase(),
    city: clean(form.get("city")),
    country: clean(form.get("country")).toUpperCase(),
    phone: clean(form.get("phone")) || null,
  };
  const errors: Partial<Record<AddressField, string>> = {};
  if (address.name.length < 2 || address.name.length > 100) errors.name = "Indiquez le prénom et le nom du destinataire.";
  if (address.line1.length < 3 || address.line1.length > 120) errors.line1 = "Indiquez le numéro et la rue.";
  if (address.line2 && address.line2.length > 120) errors.line2 = "120 caractères au plus.";
  if (!isShippingCountry(address.country)) errors.country = "Choisissez un pays de la liste.";
  const format = postalFormats[address.country];
  if (!/^[A-Z0-9][A-Z0-9 -]{1,9}$/.test(address.postalCode) || (format && !format.test(address.postalCode))) {
    errors.postalCode = "Code postal invalide pour ce pays.";
  }
  if (address.city.length < 1 || address.city.length > 80) errors.city = "Indiquez la ville.";
  if (address.phone && !/^\+?[0-9 ().-]{6,20}$/.test(address.phone)) errors.phone = "Numéro de téléphone invalide.";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, address };
}

/** Lignes d'adresse pour l'affichage (nom, rue, complément, code postal et ville, pays). */
export function addressLines(a: Pick<AddressInput, "name" | "line1" | "line2" | "postalCode" | "city" | "country">) {
  return [a.name, a.line1, a.line2, `${a.postalCode} ${a.city}`, countryName(a.country)].filter((l): l is string => Boolean(l));
}
