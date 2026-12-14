// Filtres et tri de la page Accessoires (vêtements, chaussettes, casquettes…), lus et écrits dans l'URL.
// Même principe que la liste des chaussures (src/lib/listing.ts) : code pur, partagé serveur / client.
//
// Format d'URL : /accessoires?type=chaussettes,vetements&genre=hommes&taille=m,39-42&prix=moins-de-20&tri=prix-croissant
import type { ProductType, SizeSystem } from "./catalog";
import { DEFAULT_SORT, genderOptions, pick, sortItems, sortOptions, valuesOf, type ListingItem, type Sort } from "./listing";

export const ACCESSORIES_BASE = "/accessoires";

// --- Options de chaque filtre ---------------------------------------------------------------

export const kindOptions = [
  { slug: "vetements", label: "Vêtements", heading: "Vêtements de running" },
  { slug: "chaussettes", label: "Chaussettes", heading: "Chaussettes de running" },
  { slug: "casquettes-sacs", label: "Casquettes et sacs", heading: "Casquettes et sacs de running" },
] as const;

export type Kind = (typeof kindOptions)[number]["slug"];

/** Rayon d'un produit : déduit de son type et de sa grille de tailles (les chaussettes ont des tranches de pointure). */
export function kindOf(type: ProductType, sizeSystem: SizeSystem): Kind {
  if (type === "APPAREL") return "vetements";
  if (sizeSystem === "SOCK") return "chaussettes";
  return "casquettes-sacs";
}

// Accessoires moins chers que les chaussures : tranches plus fines
export const accessoryPriceOptions: { slug: string; min: number; max: number | null }[] = [
  { slug: "moins-de-20", min: 0, max: 20 },
  { slug: "20-40", min: 20, max: 40 },
  { slug: "plus-de-40", min: 40, max: null },
];

// Tailles dans l'ordre d'affichage : vêtements, puis tranches de pointure, puis taille unique.
// Dans l'URL, en minuscules (« m », « 39-42 », « tu »).
const apparelSizes = ["xs", "s", "m", "l", "xl", "xxl"];
const sizeRank = (s: string) => {
  const apparel = apparelSizes.indexOf(s);
  if (apparel >= 0) return apparel;
  if (s === "tu") return 10_000;
  const sock = /^(\d{2})-(\d{2})$/.exec(s);
  return sock ? 100 + Number(sock[1]) : -1;
};
const isAccessorySize = (s: string) => sizeRank(s) >= 0;
export const accessorySizeOrder = (a: string, b: string) => sizeRank(a) - sizeRank(b);

/** « m » → « M », « tu » → « Taille unique », « 39-42 » → « 39-42 » */
export const accessorySizeLabel = (slug: string) => (slug === "tu" ? "Taille unique" : slug.toUpperCase());

// --- Lecture / écriture de l'URL ------------------------------------------------------------

export type AccessoryFilters = {
  type: string[];
  genre: string[];
  taille: string[];
  prix: string[];
  tri: Sort;
};

export type AccessoryFilterKey = Exclude<keyof AccessoryFilters, "tri">;
export const accessoryFilterKeys: AccessoryFilterKey[] = ["type", "genre", "taille", "prix"];

type RawParams = Record<string, string | string[] | undefined>;

export function parseAccessoryFilters(params: RawParams): AccessoryFilters {
  const tri = valuesOf(params.tri)[0];
  return {
    type: pick(params.type, kindOptions.map((o) => o.slug)),
    genre: pick(params.genre, genderOptions.map((o) => o.slug)),
    taille: [...new Set(valuesOf(params.taille).filter(isAccessorySize))].sort(accessorySizeOrder),
    prix: pick(params.prix, accessoryPriceOptions.map((o) => o.slug)),
    tri: sortOptions.some((o) => o.slug === tri) ? (tri as Sort) : DEFAULT_SORT,
  };
}

export const emptyAccessoryFilters: AccessoryFilters = { type: [], genre: [], taille: [], prix: [], tri: DEFAULT_SORT };

export const accessoryActiveCount = (f: AccessoryFilters) => accessoryFilterKeys.reduce((n, k) => n + f[k].length, 0);

const canonicalOrder: Record<AccessoryFilterKey, (values: string[]) => string[]> = {
  type: (v) => kindOptions.map((o) => o.slug).filter((s) => v.includes(s)),
  genre: (v) => genderOptions.map((o) => o.slug).filter((s) => v.includes(s)),
  taille: (v) => [...v].sort(accessorySizeOrder),
  prix: (v) => accessoryPriceOptions.map((o) => o.slug).filter((s) => v.includes(s)),
};

export function accessoryQuery(f: AccessoryFilters) {
  const parts: string[] = [];
  for (const key of accessoryFilterKeys) {
    const values = canonicalOrder[key](f[key]);
    if (values.length) parts.push(`${key}=${values.join(",")}`);
  }
  if (f.tri !== DEFAULT_SORT) parts.push(`tri=${f.tri}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export const accessoryHref = (f: AccessoryFilters) => `${ACCESSORIES_BASE}${accessoryQuery(f)}`;

export const toggleAccessory = (f: AccessoryFilters, key: AccessoryFilterKey, value: string): AccessoryFilters => ({
  ...f,
  [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
});

/** SEO : la page complète et les pages « un rayon » sont indexées ; les autres combinaisons en noindex. */
export const isAccessoryIndexable = (f: AccessoryFilters) =>
  f.tri === DEFAULT_SORT && f.type.length <= 1 && accessoryActiveCount(f) === f.type.length;

export const accessoryHeading = (f: AccessoryFilters) =>
  (f.type.length === 1 && kindOptions.find((o) => o.slug === f.type[0])?.heading) || "Vêtements et accessoires de running";

// --- Filtrage, facettes et tri ---------------------------------------------------------------

export type AccessoryItem = Omit<ListingItem, "terrain" | "cushion" | "sizes"> & {
  kind: Kind;
  sizes: string[]; // tailles en stock, en minuscules (« m », « 39-42 », « tu »)
};

const tests: Record<AccessoryFilterKey, (item: AccessoryItem, values: string[]) => boolean> = {
  type: (it, v) => v.includes(it.kind),
  genre: (it, v) => genderOptions.some((o) => v.includes(o.slug) && o.matches.includes(it.gender)),
  taille: (it, v) => it.sizes.some((s) => v.includes(s)),
  prix: (it, v) =>
    it.priceCents !== null &&
    accessoryPriceOptions.some((o) => v.includes(o.slug) && it.priceCents! >= o.min * 100 && (o.max === null || it.priceCents! < o.max * 100)),
};

const matches = (item: AccessoryItem, f: AccessoryFilters, except?: AccessoryFilterKey) =>
  accessoryFilterKeys.every((k) => k === except || f[k].length === 0 || tests[k](item, f[k]));

export function applyAccessoryFilters<T extends AccessoryItem>(items: T[], f: AccessoryFilters): T[] {
  return sortItems(items.filter((it) => matches(it, f)), f.tri);
}

export function accessoryFacetCounts(items: AccessoryItem[], f: AccessoryFilters, key: AccessoryFilterKey, values: readonly string[]) {
  const pool = items.filter((it) => matches(it, f, key));
  return Object.fromEntries(values.map((v) => [v, pool.filter((it) => tests[key](it, [v])).length]));
}
