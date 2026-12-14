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

const currencyLocales: Record<Currency, string> = {
  EUR: "fr-FR",
  USD: "en-US",
  GBP: "en-GB",
  CHF: "fr-CH",
};

/** `whole` : sans centimes (« 100 € »), pour les tranches de prix des filtres. */
export const formatPrice = (cents: number, currency: Currency = DEFAULT_CURRENCY, { whole = false } = {}) =>
  new Intl.NumberFormat(currencyLocales[currency], {
    style: "currency",
    currency,
    ...(whole && { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
  }).format(cents / 100);

/** Ce qu'une carte produit affiche : données simples, sérialisables vers un composant client. */
export type ProductSummary = {
  slug: string;
  name: string;
  category: string; // ex. « Running · Hommes »
  terrain: string | null;
  cushion: string | null;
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
