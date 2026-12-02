import type { Activity, Currency, ProductType } from "@/generated/prisma/enums";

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
