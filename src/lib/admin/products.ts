import type { Activity, Currency, Gender, ProductType, SizeSystem } from "@/generated/prisma/enums";

// ---------------------------------------------------------------------------
// Administration des produits : paramètres d'URL de la liste et limites des formulaires
// (/admin/produits?q=…&univers=trail&type=chaussures&statut=hors-ligne&stock=rupture&tri=stock&ordre=asc&page=2).
// Partagé entre le serveur et le navigateur.
// ---------------------------------------------------------------------------

export const productTypes: { value: ProductType; slug: string; label: string }[] = [
  { value: "SHOES", slug: "chaussures", label: "Chaussures" },
  { value: "APPAREL", slug: "vetements", label: "Vêtements" },
  { value: "ACCESSORY", slug: "accessoires", label: "Accessoires" },
];
export const productTypeLabels = Object.fromEntries(productTypes.map((t) => [t.value, t.label])) as Record<ProductType, string>;

export const activities: { value: Activity; slug: string; label: string }[] = [
  { value: "RUNNING", slug: "running", label: "Running" },
  { value: "TRAIL", slug: "trail", label: "Trail" },
  { value: "LIFESTYLE", slug: "lifestyle", label: "Lifestyle" },
];

export const publishFilters = [
  { value: true, slug: "en-ligne", label: "En ligne" },
  { value: false, slug: "hors-ligne", label: "Hors ligne" },
] as const;

export type StockFilter = "OUT" | "LOW";
export const stockFilters: { value: StockFilter; slug: string; label: string }[] = [
  { value: "OUT", slug: "rupture", label: "Avec une rupture" },
  { value: "LOW", slug: "faible", label: "Avec un stock faible" },
];

export const PRODUCT_SORTS = ["nom", "sortie", "prix", "stock"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const PRODUCT_PAGE_SIZES = [10, 20, 50] as const;
const DEFAULT_PAGE_SIZE = 20;

export type ProductListParams = {
  q: string;
  activity: Activity | null;
  type: ProductType | null;
  published: boolean | null;
  stock: StockFilter | null;
  sort: ProductSort;
  dir: "asc" | "desc";
  page: number;
  perPage: number;
};

export const defaultProductListParams: ProductListParams = {
  q: "",
  activity: null,
  type: null,
  published: null,
  stock: null,
  sort: "sortie",
  dir: "desc",
  page: 1,
  perPage: DEFAULT_PAGE_SIZE,
};

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseProductListParams(raw: RawParams): ProductListParams {
  const sort = first(raw.tri) as ProductSort;
  const page = Number.parseInt(first(raw.page), 10);
  const perPage = Number.parseInt(first(raw.par), 10);
  return {
    q: first(raw.q).trim().slice(0, 100),
    activity: activities.find((a) => a.slug === first(raw.univers))?.value ?? null,
    type: productTypes.find((t) => t.slug === first(raw.type))?.value ?? null,
    published: publishFilters.find((p) => p.slug === first(raw.statut))?.value ?? null,
    stock: stockFilters.find((s) => s.slug === first(raw.stock))?.value ?? null,
    sort: PRODUCT_SORTS.includes(sort) ? sort : "sortie",
    // Tri par défaut : du plus récent au plus ancien ; par nom : A → Z
    dir: first(raw.ordre) === "asc" || first(raw.ordre) === "desc" ? (first(raw.ordre) as "asc" | "desc") : sort === "nom" ? "asc" : "desc",
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1,
    perPage: (PRODUCT_PAGE_SIZES as readonly number[]).includes(perPage) ? perPage : DEFAULT_PAGE_SIZE,
  };
}

const defaultDir = (sort: ProductSort) => (sort === "nom" ? "asc" : "desc");

export function productListHref(p: ProductListParams) {
  const s = new URLSearchParams();
  if (p.q) s.set("q", p.q);
  if (p.activity) s.set("univers", activities.find((a) => a.value === p.activity)!.slug);
  if (p.type) s.set("type", productTypes.find((t) => t.value === p.type)!.slug);
  if (p.published != null) s.set("statut", publishFilters.find((x) => x.value === p.published)!.slug);
  if (p.stock) s.set("stock", stockFilters.find((x) => x.value === p.stock)!.slug);
  if (p.sort !== "sortie") s.set("tri", p.sort);
  if (p.dir !== defaultDir(p.sort)) s.set("ordre", p.dir);
  if (p.page > 1) s.set("page", String(p.page));
  if (p.perPage !== DEFAULT_PAGE_SIZE) s.set("par", String(p.perPage));
  const qs = s.toString();
  return qs ? `/admin/produits?${qs}` : "/admin/produits";
}

/** Une ligne de la liste des produits, sérialisable vers le tableau. */
export type AdminProductRow = {
  id: string;
  slug: string;
  name: string;
  type: ProductType;
  activity: Activity;
  image: string | null;
  colorways: number;
  sizes: number;
  stock: number;
  outOfStock: number;
  lowStock: number;
  price: string | null; // prix EUR formaté
  published: boolean;
  releasedAt: string; // ISO
};

export const CURRENCIES: Currency[] = ["EUR", "USD", "GBP", "CHF"];

export const MAX_NAME = 80;
export const MAX_DESCRIPTION = 2000;
export const MAX_BADGE = 24;
/** Stock maximal saisi pour une taille (garde-fou contre une faute de frappe). */
export const MAX_STOCK = 9999;
/** Prix maximal saisi, en unités (garde-fou). */
export const MAX_PRICE = 9999;

// ---------------------------------------------------------------------------
// Création de produits, coloris et tailles
// ---------------------------------------------------------------------------

export const MAX_COLORWAY_NAME = 60;
export const MAX_SLUG = 60;
/** Photos par coloris (garde-fou). */
export const MAX_IMAGES = 12;
/** Taille maximale d'une photo envoyée (limite du plan gratuit Cloudinary). */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => String(from + i * step));

/** Toutes les tailles possibles, dans l'ordre d'affichage, par grille. */
export const sizeGrids: Record<SizeSystem, string[]> = {
  SHOE_EU: range(28, 48, 0.5),
  APPAREL: ["XS", "S", "M", "L", "XL", "XXL"],
  SOCK: ["35-38", "39-42", "43-46"],
  ONE_SIZE: ["TU"],
};

/** Tailles cochées par défaut pour un premier coloris (mêmes plages que le catalogue de départ). */
export function defaultSizes(system: SizeSystem, gender: Gender): string[] {
  if (system !== "SHOE_EU") return sizeGrids[system];
  if (gender === "MEN") return range(40, 47, 0.5);
  if (gender === "WOMEN") return range(36, 42, 0.5);
  if (gender === "KIDS") return range(28, 35);
  return range(36, 47, 0.5);
}

/** Grille imposée par le type ; les accessoires choisissent entre chaussettes et taille unique. */
export const sizeSystemsFor: Record<ProductType, SizeSystem[]> = {
  SHOES: ["SHOE_EU"],
  APPAREL: ["APPAREL"],
  ACCESSORY: ["ONE_SIZE", "SOCK"],
};
export const sizeSystemLabels: Record<SizeSystem, string> = {
  SHOE_EU: "Pointures EU (28 à 48)",
  APPAREL: "Tailles XS à XXL",
  SOCK: "Tranches de pointure (chaussettes)",
  ONE_SIZE: "Taille unique",
};

/** « Pace 3 Trail ! » → « pace-3-trail » (adresse de la fiche produit). */
export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG)
    .replace(/-+$/, "");
}
export const isSlug = (s: string) => s.length > 0 && s.length <= MAX_SLUG && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);

const skuPart = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "");
/** Même format que le catalogue de départ : SNK-PACE3-001-425 */
export const skuFor = (slug: string, colorwayCode: string, size: string) => `SNK-${skuPart(slug)}-${colorwayCode}-${skuPart(size)}`;

export const isHexColor = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

/** « 149 », « 149,90 » ou « 149.9 » → centimes ; vide → null. */
export function parseCents(v: string): number | null | "invalid" {
  if (v === "") return null;
  const m = /^(\d{1,4})(?:[.,](\d{1,2}))?$/.exec(v.replace(/\s/g, ""));
  if (!m) return "invalid";
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
  return cents > 0 && cents <= MAX_PRICE * 100 ? cents : "invalid";
}
