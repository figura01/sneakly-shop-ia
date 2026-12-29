// Libellés, slugs d'URL et formatage du catalogue.
// Partagé entre serveur et client : aucune dépendance à Prisma ici, seulement des types.
import type { Activity, Currency, Cushion, Gender, ProductType, SizeSystem, Terrain } from "@/generated/prisma/enums";

export type { Activity, Currency, Cushion, Gender, ProductType, SizeSystem, Terrain };

export const DEFAULT_CURRENCY: Currency = "EUR";

export const activityLabels: Record<Activity, string> = {
  RUNNING: "Running",
  TRAIL: "Trail",
  LIFESTYLE: "Lifestyle",
};

export const genderLabels: Record<Gender, string> = {
  MEN: "Hommes",
  WOMEN: "Femmes",
  UNISEX: "Unisexe",
  KIDS: "Enfants",
};

// Ordre d'affichage du sélecteur « Trouvez votre chaussure » et des filtres
export const terrains: { value: Terrain; label: string; slug: string }[] = [
  { value: "ROAD", label: "Route", slug: "route" },
  { value: "TRAIL", label: "Trail", slug: "trail" },
  { value: "RACE", label: "Compétition", slug: "competition" },
  { value: "EVERYDAY", label: "Quotidien", slug: "quotidien" },
  { value: "RECOVERY", label: "Récupération", slug: "recuperation" },
];

export const terrainLabels = Object.fromEntries(terrains.map((t) => [t.value, t.label])) as Record<Terrain, string>;

export const cushionLabels: Record<Cushion, string> = {
  LOW: "+",
  MEDIUM: "++",
  HIGH: "+++",
};

// Format des nombres selon la langue du site et la devise (« 120,00 € » en français, « €120.00 » en anglais)
const numberLocale = (currency: Currency, locale: string) =>
  locale === "en" ? (currency === "USD" ? "en-US" : "en-GB") : currency === "CHF" ? "fr-CH" : "fr-FR";

/** `whole` : sans centimes (« 100 € »), pour les tranches de prix des filtres. `locale` : langue du site (fr par défaut). */
export const formatPrice = (cents: number, currency: Currency = DEFAULT_CURRENCY, { whole = false, locale = "fr" } = {}) =>
  new Intl.NumberFormat(numberLocale(currency, locale), {
    style: "currency",
    currency,
    ...(whole && { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
  }).format(cents / 100);

/**
 * Texte saisi dans le catalogue (nom, description, coloris) dans la langue du site :
 * la version anglaise sur /en quand elle est renseignée, sinon le texte français.
 */
export const localized = (locale: string, fr: string, en: string | null | undefined) =>
  locale === "en" && en?.trim() ? en.trim() : fr;

/**
 * Texte alternatif d'une photo produit : « Pace 3, coloris Rouge » puis « …, vue 2 » pour les suivantes.
 * Toujours calculé à l'affichage, pour suivre les renommages et l'ordre des photos. Les noms sont attendus
 * dans la langue du site ; `index` est le rang de la photo dans le coloris (0 = photo principale).
 */
export function photoAlt(locale: string, product: string, colorway: string, index = 0) {
  const n = index + 1;
  return locale === "en"
    ? `${product} in ${colorway}${n > 1 ? `, view ${n}` : ""}`
    : `${product}, coloris ${colorway}${n > 1 ? `, vue ${n}` : ""}`;
}

/** Ce qu'une carte produit affiche : données simples, sérialisables vers un composant client. */
export type ProductSummary = {
  slug: string;
  name: string;
  activity: Activity;
  gender: Gender;
  terrain: Terrain | null;
  cushion: Cushion | null;
  colorCount: number;
  badge: string | null;
  price: { cents: number; compareAtCents: number | null; currency: Currency } | null;
  // Coloris par défaut : couleurs de la silhouette et photo éventuelle
  upperColor: string;
  logoColor: string;
  image: { url: string; alt: string } | null;
  /** Lien de la carte, si ce n'est pas la fiche par défaut (ex. coloris trouvé par la recherche) */
  href?: string;
};

// Grilles de tailles : titre du sélecteur de la fiche produit et libellé d'une taille (panier, commande)
export const sizeSystems: Record<SizeSystem, { legend: string; word: string }> = {
  SHOE_EU: { legend: "Pointure (EU)", word: "pointure" },
  APPAREL: { legend: "Taille", word: "taille" },
  SOCK: { legend: "Taille (pointure EU)", word: "taille" },
  ONE_SIZE: { legend: "Taille", word: "taille" },
};

/** « Pointure 42.5 », « Taille M », « Taille 39-42 », « Taille unique » */
export function formatSize(system: SizeSystem, size: string) {
  if (system === "ONE_SIZE") return "Taille unique";
  return `${system === "SHOE_EU" ? "Pointure" : "Taille"} ${size}`;
}

/** Seuil sous lequel la fiche produit affiche « Plus que N en stock ». */
export const LOW_STOCK = 3;

/** Un coloris tel que la fiche produit l'affiche : photos et tailles avec leur stock. */
export type ColorwayDetail = {
  code: string;
  name: string;
  upperColor: string;
  logoColor: string;
  images: { url: string; alt: string }[];
  variants: { sku: string; size: string; stock: number }[];
};
