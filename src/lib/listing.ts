// Filtres et tri de la page liste des chaussures, lus et écrits dans l'URL.
// Code pur, partagé serveur / client : pas de Prisma ici, seulement des types.
//
// Format d'URL : une clé par filtre, plusieurs valeurs séparées par des virgules, ordre canonique.
//   /running?terrain=route,trail&amorti=maximal&genre=femmes&taille=38,38.5&prix=100-150&tri=prix-croissant
// Les valeurs inconnues sont ignorées, ce qui garde les vieux liens et les liens bricolés utilisables.
import { cushionLabels, formatPrice, terrains, type Currency, type Cushion, type Gender, type Terrain } from "./catalog";

// --- Options de chaque filtre ---------------------------------------------------------------

export const cushionOptions: { value: Cushion; slug: string; label: string; hint: string }[] = [
  { value: "LOW", slug: "leger", label: `Amorti ${cushionLabels.LOW}`, hint: "Léger, proche du sol" },
  { value: "MEDIUM", slug: "modere", label: `Amorti ${cushionLabels.MEDIUM}`, hint: "Équilibré" },
  { value: "HIGH", slug: "maximal", label: `Amorti ${cushionLabels.HIGH}`, hint: "Maximal" },
];

// « Hommes » et « Femmes » incluent les modèles unisexes.
export const genderOptions: { slug: string; label: string; matches: Gender[] }[] = [
  { slug: "hommes", label: "Hommes", matches: ["MEN", "UNISEX"] },
  { slug: "femmes", label: "Femmes", matches: ["WOMEN", "UNISEX"] },
  { slug: "enfants", label: "Enfants", matches: ["KIDS"] },
];

// Tranches de prix, en unités de la devise affichée (bornes : min incluse, max exclue)
export const priceOptions: { slug: string; min: number; max: number | null }[] = [
  { slug: "moins-de-100", min: 0, max: 100 },
  { slug: "100-150", min: 100, max: 150 },
  { slug: "150-200", min: 150, max: 200 },
  { slug: "plus-de-200", min: 200, max: null },
];

export const priceLabel = (o: { min: number; max: number | null }, currency: Currency) => {
  const fmt = (n: number) => formatPrice(n * 100, currency, { whole: true });
  if (o.min === 0 && o.max !== null) return `Moins de ${fmt(o.max)}`;
  if (o.max === null) return `${fmt(o.min)} et plus`;
  return `${fmt(o.min)} – ${fmt(o.max)}`;
};

export const sortOptions = [
  { slug: "pertinence", label: "Pertinence" },
  { slug: "nouveautes", label: "Nouveautés" },
  { slug: "prix-croissant", label: "Prix croissant" },
  { slug: "prix-decroissant", label: "Prix décroissant" },
] as const;

export type Sort = (typeof sortOptions)[number]["slug"];
export const DEFAULT_SORT: Sort = "pertinence";

// --- Lecture / écriture de l'URL ------------------------------------------------------------

export type Filters = {
  terrain: string[]; // slugs, ex. « route »
  amorti: string[];
  genre: string[];
  taille: string[]; // pointures EU, ex. « 42.5 »
  prix: string[];
  tri: Sort;
};

type FilterKey = Exclude<keyof Filters, "tri">;
export const filterKeys: FilterKey[] = ["terrain", "amorti", "genre", "taille", "prix"];

type RawParams = Record<string, string | string[] | undefined>;

export const valuesOf = (raw: string | string[] | undefined) =>
  (Array.isArray(raw) ? raw : raw ? [raw] : []).flatMap((v) => v.split(",")).map((v) => v.trim().toLowerCase());

/** Garde les valeurs connues, sans doublon, dans l'ordre de la liste de référence. */
export const pick = (raw: string | string[] | undefined, allowed: readonly string[]) => {
  const wanted = new Set(valuesOf(raw));
  return allowed.filter((v) => wanted.has(v));
};

const sizeOrder = (a: string, b: string) => Number(a) - Number(b) || a.localeCompare(b);
const isSize = (v: string) => /^\d{2}(\.5)?$/.test(v);

export function parseFilters(params: RawParams): Filters {
  const sizes = [...new Set(valuesOf(params.taille).map((v) => v.replace(",", ".")).filter(isSize))].sort(sizeOrder);
  const tri = valuesOf(params.tri)[0];
  return {
    terrain: pick(params.terrain, terrains.map((t) => t.slug)),
    amorti: pick(params.amorti, cushionOptions.map((o) => o.slug)),
    genre: pick(params.genre, genderOptions.map((o) => o.slug)),
    taille: sizes,
    prix: pick(params.prix, priceOptions.map((o) => o.slug)),
    tri: sortOptions.some((o) => o.slug === tri) ? (tri as Sort) : DEFAULT_SORT,
  };
}

export const emptyFilters: Filters = { terrain: [], amorti: [], genre: [], taille: [], prix: [], tri: DEFAULT_SORT };

export const activeCount = (f: Filters) => filterKeys.reduce((n, k) => n + f[k].length, 0);

const canonicalOrder: Record<FilterKey, readonly string[] | null> = {
  terrain: terrains.map((t) => t.slug),
  amorti: cushionOptions.map((o) => o.slug),
  genre: genderOptions.map((o) => o.slug),
  taille: null, // tri numérique
  prix: priceOptions.map((o) => o.slug),
};

export function toQuery(f: Filters) {
  const parts: string[] = [];
  for (const key of filterKeys) {
    const order = canonicalOrder[key];
    const values = order ? order.filter((v) => f[key].includes(v)) : [...f[key]].sort(sizeOrder);
    if (values.length) parts.push(`${key}=${values.join(",")}`); // virgules lisibles, pas d'encodage
  }
  if (f.tri !== DEFAULT_SORT) parts.push(`tri=${f.tri}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export const hrefFor = (base: string, f: Filters) => `${base}${toQuery(f)}`;

/** Ajoute la valeur si absente, la retire sinon. */
export const toggle = (f: Filters, key: FilterKey, value: string): Filters => ({
  ...f,
  [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
});

/**
 * SEO : seules la liste complète et les pages « un terrain » sont indexées.
 * Les combinaisons de filtres restent partageables mais en noindex, pour ne pas diluer le site.
 */
export const isIndexable = (f: Filters) =>
  f.tri === DEFAULT_SORT && f.terrain.length <= 1 && activeCount(f) === f.terrain.length;

// Titre de la page selon le terrain choisi (un seul terrain = une vraie page de catégorie)
const terrainHeadings: Record<string, string> = {
  route: "Chaussures de running route",
  trail: "Chaussures de trail",
  competition: "Chaussures de compétition",
  quotidien: "Chaussures de running du quotidien",
  recuperation: "Chaussures de récupération",
};

export const headingFor = (f: Filters) =>
  (f.terrain.length === 1 && terrainHeadings[f.terrain[0]]) || "Chaussures de running";

// --- Filtrage, facettes et tri (en mémoire, sur le périmètre déjà lu en base) ---------------

/** Une chaussure de la liste, avec ce qu'il faut pour la filtrer et la trier. */
export type ListingItem = {
  terrain: Terrain | null;
  cushion: Cushion | null;
  gender: Gender;
  priceCents: number | null;
  sizes: string[]; // pointures en stock, tous coloris confondus
  bestSeller: boolean;
  releasedAt: number;
  name: string;
};

const terrainBySlug = Object.fromEntries(terrains.map((t) => [t.slug, t.value]));
const cushionBySlug = Object.fromEntries(cushionOptions.map((o) => [o.slug, o.value]));

const tests: Record<FilterKey, (item: ListingItem, values: string[]) => boolean> = {
  terrain: (it, v) => it.terrain !== null && v.some((s) => terrainBySlug[s] === it.terrain),
  amorti: (it, v) => it.cushion !== null && v.some((s) => cushionBySlug[s] === it.cushion),
  genre: (it, v) => genderOptions.some((o) => v.includes(o.slug) && o.matches.includes(it.gender)),
  taille: (it, v) => it.sizes.some((s) => v.includes(s)),
  prix: (it, v) =>
    it.priceCents !== null &&
    priceOptions.some((o) => v.includes(o.slug) && it.priceCents! >= o.min * 100 && (o.max === null || it.priceCents! < o.max * 100)),
};

/** ET entre filtres, OU entre les valeurs d'un même filtre. `except` ignore un filtre (calcul des facettes). */
const matches = (item: ListingItem, f: Filters, except?: FilterKey) =>
  filterKeys.every((k) => k === except || f[k].length === 0 || tests[k](item, f[k]));

export function applyFilters<T extends ListingItem>(items: T[], f: Filters): T[] {
  return sortItems(items.filter((it) => matches(it, f)), f.tri);
}

/** Tri commun aux pages liste (chaussures, accessoires). Ne modifie pas le tableau reçu. */
export function sortItems<T extends Pick<ListingItem, "priceCents" | "bestSeller" | "releasedAt" | "name">>(items: T[], tri: Sort): T[] {
  const byPrice = (dir: 1 | -1) => (a: T, b: T) =>
    (a.priceCents ?? Infinity) - (b.priceCents ?? Infinity) === 0
      ? a.name.localeCompare(b.name)
      : dir * ((a.priceCents ?? Infinity) - (b.priceCents ?? Infinity));
  const sorters: Record<Sort, (a: T, b: T) => number> = {
    pertinence: (a, b) => Number(b.bestSeller) - Number(a.bestSeller) || b.releasedAt - a.releasedAt || a.name.localeCompare(b.name),
    nouveautes: (a, b) => b.releasedAt - a.releasedAt || a.name.localeCompare(b.name),
    "prix-croissant": byPrice(1),
    "prix-decroissant": byPrice(-1),
  };
  return [...items].sort(sorters[tri]);
}

/**
 * Nombre de résultats qu'on obtiendrait en cochant chaque valeur, compte tenu des autres filtres.
 * Sert à afficher « Route (4) » et à griser les options qui ne donneraient rien.
 */
export function facetCounts(items: ListingItem[], f: Filters, key: FilterKey, values: string[]) {
  const pool = items.filter((it) => matches(it, f, key));
  return Object.fromEntries(values.map((v) => [v, pool.filter((it) => tests[key](it, [v])).length]));
}
