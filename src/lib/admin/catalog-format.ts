import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";
import type { Activity, Currency, Cushion, Gender, ProductType, SizeSystem, Terrain } from "@/generated/prisma/enums";
import { PRODUCT_IMAGE_FOLDER } from "@/lib/cloudinary";
import { CURRENCIES, isHexColor, isSlug, MAX_BADGE, MAX_COLORWAY_NAME, MAX_DESCRIPTION, MAX_IMAGES, MAX_NAME, MAX_STOCK, parseCents } from "./products";

// ---------------------------------------------------------------------------
// Import / export du catalogue en CSV et en XML (sans accès à la base : lecture, écriture et validation
// des fichiers). Les deux formats portent les mêmes champs, sous les mêmes noms :
//
// - CSV : une ligne par taille (SKU), les champs du produit et du coloris répétés sur chaque ligne.
//   Séparateur « ; », virgule décimale, UTF-8 avec BOM : s'ouvre directement dans Excel / Numbers.
// - XML : <catalogue><produit slug="…"><nom>…</nom><prix devise="EUR" barre="…">…</prix>
//   <coloris code="001"><nom>…</nom><photos><photo>…</photo></photos><taille valeur="42" sku="…" stock="5"/>…
//
// Règle de mise à jour : une colonne (ou un élément XML) ABSENTE laisse le champ tel quel en base ;
// présente mais VIDE, elle efface un champ facultatif (nom anglais, badge, terrain, prix barré, photos…).
// Un champ obligatoire (nom, type, couleurs…) ou un prix laissé vide ne change rien.
// ---------------------------------------------------------------------------

export const CATALOG_FORMATS = ["csv", "xml"] as const;
export type CatalogFormat = (typeof CATALOG_FORMATS)[number];

const PRODUCT_TYPES: ProductType[] = ["SHOES", "APPAREL", "ACCESSORY"];
const SIZE_SYSTEMS: SizeSystem[] = ["SHOE_EU", "APPAREL", "SOCK", "ONE_SIZE"];
const ACTIVITIES: Activity[] = ["RUNNING", "TRAIL", "LIFESTYLE"];
const GENDERS: Gender[] = ["MEN", "WOMEN", "UNISEX", "KIDS"];
const TERRAINS: Terrain[] = ["ROAD", "TRAIL", "RACE", "EVERYDAY", "RECOVERY"];
const CUSHIONS: Cushion[] = ["LOW", "MEDIUM", "HIGH"];

const priceKey = (c: Currency) => `prix_${c.toLowerCase()}`;
const compareKey = (c: Currency) => `prix_barre_${c.toLowerCase()}`;

/** Champs du produit, dans l'ordre des colonnes du CSV et des éléments du XML. */
export const PRODUCT_FIELDS = [
  "slug",
  "nom",
  "nom_en",
  "description",
  "description_en",
  "type",
  "grille",
  "univers",
  "public",
  "terrain",
  "amorti",
  "drop_mm",
  "poids_g",
  "badge",
  "meilleure_vente",
  "en_ligne",
  "date_sortie",
  ...CURRENCIES.flatMap((c) => [priceKey(c), compareKey(c)]),
] as const;
/** Champs du coloris (préfixés coloris_ dans le CSV, sans préfixe dans <coloris>). */
export const COLORWAY_FIELDS = ["coloris_code", "coloris_nom", "coloris_nom_en", "couleur_tige", "couleur_logo", "photos"] as const;
export const VARIANT_FIELDS = ["taille", "sku", "stock"] as const;
export const CSV_COLUMNS: string[] = [...PRODUCT_FIELDS, ...COLORWAY_FIELDS, ...VARIANT_FIELDS];

/** Valeurs acceptées, affichées sur la page d'import. */
export const ALLOWED_VALUES: { field: string; values: string }[] = [
  { field: "type", values: PRODUCT_TYPES.join(", ") },
  { field: "grille", values: `${SIZE_SYSTEMS.join(", ")} (SHOES → SHOE_EU, APPAREL → APPAREL, ACCESSORY → ONE_SIZE ou SOCK)` },
  { field: "univers", values: ACTIVITIES.join(", ") },
  { field: "public", values: GENDERS.join(", ") },
  { field: "terrain", values: `${TERRAINS.join(", ")} ou vide` },
  { field: "amorti", values: `${CUSHIONS.join(", ")} ou vide` },
  { field: "meilleure_vente, en_ligne", values: "oui / non" },
  { field: "date_sortie", values: "AAAA-MM-JJ" },
  { field: "prix_*", values: "149,90 (ou 149.90) ; prix barré facultatif" },
  { field: "photos", values: `identifiants Cloudinary séparés par « | » (${PRODUCT_IMAGE_FOLDER}/…)` },
  { field: "couleur_tige, couleur_logo", values: "#RRGGBB" },
  { field: "stock", values: `0 à ${MAX_STOCK} : remplace le stock en base` },
];

// ---------------------------------------------------------------------------
// Données échangées
// ---------------------------------------------------------------------------

/** Un produit complet, tel qu'exporté. */
export type CatalogProduct = {
  slug: string;
  name: string;
  nameEn: string | null;
  description: string;
  descriptionEn: string | null;
  type: ProductType;
  sizeSystem: SizeSystem;
  activity: Activity;
  gender: Gender;
  terrain: Terrain | null;
  cushion: Cushion | null;
  dropMm: number | null;
  weightGrams: number | null;
  badge: string | null;
  bestSeller: boolean;
  published: boolean;
  releasedAt: Date;
  prices: { currency: Currency; amountCents: number; compareAtCents: number | null }[];
  colorways: {
    code: string;
    name: string;
    nameEn: string | null;
    upperColor: string;
    logoColor: string;
    images: string[];
    variants: { size: string; sku: string; stock: number }[];
  }[];
};

/** Lu dans un fichier : `undefined` = champ absent (inchangé), `null` = effacé. */
export type ProductInput = {
  where: string; // emplacement pour les messages d'erreur (« ligne 12 », « produit pace-3 »)
  slug: string;
  name?: string;
  nameEn?: string | null;
  description?: string;
  descriptionEn?: string | null;
  type?: ProductType;
  sizeSystem?: SizeSystem;
  activity?: Activity;
  gender?: Gender;
  terrain?: Terrain | null;
  cushion?: Cushion | null;
  dropMm?: number | null;
  weightGrams?: number | null;
  badge?: string | null;
  bestSeller?: boolean;
  published?: boolean;
  releasedAt?: Date;
  prices: Partial<Record<Currency, { amountCents?: number; compareAtCents?: number | null }>>;
  colorways: ColorwayInput[];
};
export type ColorwayInput = {
  where: string;
  code: string;
  name?: string;
  nameEn?: string | null;
  upperColor?: string;
  logoColor?: string;
  images?: string[];
  variants: VariantInput[];
};
export type VariantInput = { where: string; size: string; sku?: string; stock?: number };

export type ImportIssue = { where: string; message: string };
export type ParsedCatalog = { products: ProductInput[]; errors: ImportIssue[]; warnings: ImportIssue[]; rows: number };

// ---------------------------------------------------------------------------
// Valeurs : texte du fichier ↔ données
// ---------------------------------------------------------------------------

const amount = (cents: number, decimal: "," | ".") => (cents / 100).toFixed(2).replace(".", decimal);
const yesNo = (b: boolean) => (b ? "oui" : "non");
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Champs plats d'un produit (clé = nom de colonne), pour le CSV et le XML. */
function productRecord(p: CatalogProduct, decimal: "," | "."): Record<string, string> {
  const r: Record<string, string> = {
    slug: p.slug,
    nom: p.name,
    nom_en: p.nameEn ?? "",
    description: p.description,
    description_en: p.descriptionEn ?? "",
    type: p.type,
    grille: p.sizeSystem,
    univers: p.activity,
    public: p.gender,
    terrain: p.terrain ?? "",
    amorti: p.cushion ?? "",
    drop_mm: p.dropMm?.toString() ?? "",
    poids_g: p.weightGrams?.toString() ?? "",
    badge: p.badge ?? "",
    meilleure_vente: yesNo(p.bestSeller),
    en_ligne: yesNo(p.published),
    date_sortie: isoDay(p.releasedAt),
  };
  for (const c of CURRENCIES) {
    const price = p.prices.find((x) => x.currency === c);
    r[priceKey(c)] = price ? amount(price.amountCents, decimal) : "";
    r[compareKey(c)] = price?.compareAtCents ? amount(price.compareAtCents, decimal) : "";
  }
  return r;
}

/** Lecture typée d'un enregistrement brut ; chaque erreur est notée avec l'emplacement. */
class FieldReader {
  constructor(
    private rec: Record<string, string | undefined>,
    private where: string,
    private errors: ImportIssue[],
  ) {}
  private fail(field: string, message: string) {
    this.errors.push({ where: this.where, message: `${field} : ${message}` });
    return undefined;
  }
  raw(field: string) {
    const v = this.rec[field];
    return v === undefined ? undefined : v.trim();
  }
  /** Champ obligatoire : vide = inchangé (un nouveau produit sans valeur est refusé plus loin). */
  required(field: string, max: number) {
    const v = this.raw(field);
    if (!v) return undefined;
    if (v.length > max) return this.fail(field, `${max} caractères au plus.`);
    return v;
  }
  /** Texte qui peut être vide (description) : jamais null. */
  text(field: string, max: number) {
    const v = this.raw(field);
    if (v === undefined) return undefined;
    if (v.length > max) return this.fail(field, `${max} caractères au plus.`);
    return v;
  }
  optional(field: string, max: number): string | null | undefined {
    const v = this.raw(field);
    if (v === undefined) return undefined;
    if (v.length > max) return this.fail(field, `${max} caractères au plus.`);
    return v || null;
  }
  enumOf<T extends string>(field: string, values: readonly T[], nullable: true): T | null | undefined;
  enumOf<T extends string>(field: string, values: readonly T[], nullable?: false): T | undefined;
  enumOf<T extends string>(field: string, values: readonly T[], nullable = false): T | null | undefined {
    const v = this.raw(field)?.toUpperCase();
    if (v === undefined) return undefined;
    if (!v) return nullable ? null : undefined;
    return values.includes(v as T) ? (v as T) : this.fail(field, `« ${this.raw(field)} » inconnu (${values.join(", ")}).`);
  }
  int(field: string, max: number): number | null | undefined {
    const v = this.raw(field);
    if (v === undefined) return undefined;
    if (!v) return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n <= max ? n : this.fail(field, `nombre entier de 0 à ${max} attendu.`);
  }
  bool(field: string) {
    const v = this.raw(field)?.toLowerCase();
    if (v === undefined) return undefined;
    if (["oui", "o", "true", "vrai", "1", "yes", "x"].includes(v)) return true;
    if (["non", "n", "false", "faux", "0", "no", ""].includes(v)) return false;
    return this.fail(field, "oui ou non attendu.");
  }
  date(field: string) {
    const v = this.raw(field);
    if (v === undefined) return undefined;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) ?? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
    if (!m) return v ? this.fail(field, "date AAAA-MM-JJ attendue.") : undefined;
    const [y, mo, d] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
    const date = new Date(`${y}-${mo}-${d}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== `${y}-${mo}-${d}` ? this.fail(field, "date invalide.") : date;
  }
  /** Prix : vide = inchangé (undefined) ; `clearable` (prix barré) : vide = effacé (null). */
  cents(field: string, clearable: boolean): number | null | undefined {
    const v = this.raw(field);
    if (v === undefined) return undefined;
    const c = parseCents(v.replace(/[€$£]|CHF/gi, "").trim());
    if (c === null) return clearable ? null : undefined;
    return c === "invalid" ? this.fail(field, `prix invalide « ${v} » (ex. 149,90).`) : c;
  }
}

/** Enregistrement brut d'un produit (champs du CSV) et de ses coloris → données validées. */
type RawProduct = { where: string; fields: Record<string, string | undefined>; colorways: RawColorway[] };
type RawColorway = { where: string; fields: Record<string, string | undefined>; variants: { where: string; fields: Record<string, string | undefined> }[] };

const PUBLIC_ID = new RegExp(`^${PRODUCT_IMAGE_FOLDER}/[A-Za-z0-9_-]+$`);

function toProductInput(raw: RawProduct, errors: ImportIssue[]): ProductInput | null {
  const r = new FieldReader(raw.fields, raw.where, errors);
  const slug = r.raw("slug") ?? "";
  if (!isSlug(slug)) {
    errors.push({ where: raw.where, message: `slug « ${slug} » invalide : lettres minuscules, chiffres et tirets.` });
    return null;
  }
  const prices: ProductInput["prices"] = {};
  for (const c of CURRENCIES) {
    const amountCents = r.cents(priceKey(c), false);
    const compareAtCents = r.cents(compareKey(c), true);
    if (amountCents !== undefined || compareAtCents !== undefined) prices[c] = { amountCents: amountCents ?? undefined, compareAtCents };
  }
  const product: ProductInput = {
    where: raw.where,
    slug,
    name: r.required("nom", MAX_NAME),
    nameEn: r.optional("nom_en", MAX_NAME),
    description: r.text("description", MAX_DESCRIPTION),
    descriptionEn: r.optional("description_en", MAX_DESCRIPTION),
    type: r.enumOf("type", PRODUCT_TYPES),
    sizeSystem: r.enumOf("grille", SIZE_SYSTEMS),
    activity: r.enumOf("univers", ACTIVITIES),
    gender: r.enumOf("public", GENDERS),
    terrain: r.enumOf("terrain", TERRAINS, true),
    cushion: r.enumOf("amorti", CUSHIONS, true),
    dropMm: r.int("drop_mm", 40),
    weightGrams: r.int("poids_g", 2000),
    badge: r.optional("badge", MAX_BADGE),
    bestSeller: r.bool("meilleure_vente"),
    published: r.bool("en_ligne"),
    releasedAt: r.date("date_sortie"),
    prices,
    colorways: [],
  };
  for (const rc of raw.colorways) {
    const cr = new FieldReader(rc.fields, rc.where, errors);
    const code = cr.raw("coloris_code") ?? "";
    if (!/^[A-Za-z0-9-]{1,12}$/.test(code)) {
      errors.push({ where: rc.where, message: `coloris_code « ${code} » invalide : 1 à 12 lettres, chiffres ou tirets.` });
      continue;
    }
    const color = (field: string) => {
      const v = cr.raw(field);
      if (!v) return undefined;
      if (isHexColor(v)) return v.toUpperCase();
      errors.push({ where: rc.where, message: `${field} : couleur #RRGGBB attendue.` });
      return undefined;
    };
    let images: string[] | undefined;
    const photos = cr.raw("photos");
    if (photos !== undefined) {
      images = [...new Set(photos.split("|").map((s) => s.trim().replace(/\.(jpe?g|png|webp|avif)$/i, "")).filter(Boolean))];
      const bad = images.filter((id) => !PUBLIC_ID.test(id));
      if (bad.length) errors.push({ where: rc.where, message: `photos : identifiant invalide « ${bad[0]} » (attendu ${PRODUCT_IMAGE_FOLDER}/nom).` });
      if (images.length > MAX_IMAGES) errors.push({ where: rc.where, message: `photos : ${MAX_IMAGES} au plus par coloris.` });
    }
    const colorway: ColorwayInput = {
      where: rc.where,
      code,
      name: cr.required("coloris_nom", MAX_COLORWAY_NAME),
      nameEn: cr.optional("coloris_nom_en", MAX_COLORWAY_NAME),
      upperColor: color("couleur_tige"),
      logoColor: color("couleur_logo"),
      images,
      variants: [],
    };
    for (const rv of rc.variants) {
      const vr = new FieldReader(rv.fields, rv.where, errors);
      const size = (vr.raw("taille") ?? "").toUpperCase().replace(",", ".");
      if (!size) continue;
      const sku = vr.raw("sku")?.toUpperCase();
      if (sku && !/^[A-Z0-9-]{3,40}$/.test(sku)) errors.push({ where: rv.where, message: `sku « ${sku} » invalide : lettres, chiffres et tirets.` });
      const stock = vr.int("stock", MAX_STOCK);
      colorway.variants.push({ where: rv.where, size, sku: sku || undefined, stock: stock ?? undefined });
    }
    product.colorways.push(colorway);
  }
  return product;
}

/** Doublons dans le fichier (même slug, même coloris, même taille, même SKU) : signalés une fois chacun. */
function checkDuplicates(products: ProductInput[], errors: ImportIssue[]) {
  const skus = new Map<string, string>();
  for (const p of products) {
    const codes = new Set<string>();
    for (const c of p.colorways) {
      if (codes.has(c.code)) errors.push({ where: c.where, message: `coloris ${c.code} présent deux fois dans ${p.slug}.` });
      codes.add(c.code);
      const sizes = new Set<string>();
      for (const v of c.variants) {
        if (sizes.has(v.size)) errors.push({ where: v.where, message: `taille ${v.size} présente deux fois dans ${p.slug} / ${c.code}.` });
        sizes.add(v.size);
        if (v.sku) {
          if (skus.has(v.sku)) errors.push({ where: v.where, message: `SKU ${v.sku} déjà utilisé (${skus.get(v.sku)}).` });
          else skus.set(v.sku, v.where);
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

const csvCell = (v: string, sep: string) => (v.includes(sep) || /["\r\n]/.test(v) || /^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function catalogToCsv(products: CatalogProduct[]): string {
  const sep = ";";
  const lines = [CSV_COLUMNS.join(sep)];
  const push = (rec: Record<string, string>) => lines.push(CSV_COLUMNS.map((c) => csvCell(rec[c] ?? "", sep)).join(sep));
  for (const p of products) {
    const base = productRecord(p, ",");
    if (p.colorways.length === 0) push(base);
    for (const c of p.colorways) {
      const cw = {
        ...base,
        coloris_code: c.code,
        coloris_nom: c.name,
        coloris_nom_en: c.nameEn ?? "",
        couleur_tige: c.upperColor,
        couleur_logo: c.logoColor,
        photos: c.images.join(" | "),
      };
      if (c.variants.length === 0) push(cw);
      for (const v of c.variants) push({ ...cw, taille: v.size, sku: v.sku, stock: String(v.stock) });
    }
  }
  // BOM UTF-8 : Excel lit correctement les accents
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

/** Découpe un CSV (guillemets, retours à la ligne dans une cellule) ; séparateur deviné sur l'en-tête. */
export function parseCsvRows(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const counts = [";", ",", "\t"].map((s) => [s, firstLine.split(s).length] as const);
  const sep = counts.sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const PRODUCT_KEYS = new Set<string>(PRODUCT_FIELDS);
const COLORWAY_KEYS = new Set<string>(COLORWAY_FIELDS.filter((f) => f !== "coloris_code"));

export function parseCatalogCsv(text: string): ParsedCatalog {
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const rows = parseCsvRows(text);
  if (rows.length === 0) return { products: [], errors: [{ where: "fichier", message: "Fichier vide." }], warnings: [], rows: 0 };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const known = new Set(CSV_COLUMNS);
  const unknown = header.filter((h) => h && !known.has(h));
  if (unknown.length) warnings.push({ where: "ligne 1", message: `colonnes inconnues ignorées : ${unknown.join(", ")}.` });
  if (!header.includes("slug")) return { products: [], errors: [{ where: "ligne 1", message: "colonne « slug » obligatoire." }], warnings: [], rows: 0 };
  if (header.includes("taille") && !header.includes("coloris_code")) errors.push({ where: "ligne 1", message: "colonne « coloris_code » obligatoire avec « taille »." });
  const dupes = header.filter((h, i) => h && header.indexOf(h) !== i);
  if (dupes.length) return { products: [], errors: [{ where: "ligne 1", message: `colonne en double : ${dupes[0]}.` }], warnings: [], rows: 0 };

  const bySlug = new Map<string, RawProduct>();
  let count = 0;
  rows.slice(1).forEach((cells, i) => {
    if (cells.every((c) => c.trim() === "")) return;
    count++;
    const where = `ligne ${i + 2}`;
    const rec: Record<string, string> = {};
    header.forEach((h, j) => {
      if (known.has(h)) rec[h] = cells[j] ?? "";
    });
    const slug = rec.slug.trim();
    if (!slug) {
      errors.push({ where, message: "slug vide." });
      return;
    }
    // Les champs du produit sont pris sur sa première ligne ; une autre valeur plus bas est une erreur
    // (une cellule vide sur les lignes suivantes est ignorée).
    let product = bySlug.get(slug);
    const productFields = Object.fromEntries(Object.entries(rec).filter(([k]) => PRODUCT_KEYS.has(k)));
    if (!product) bySlug.set(slug, (product = { where, fields: productFields, colorways: [] }));
    else mergeRepeated(product.fields, productFields, where, slug, errors);

    const code = rec.coloris_code?.trim();
    if (!code) {
      if (Object.keys(rec).some((k) => COLORWAY_KEYS.has(k) && rec[k].trim()) || rec.taille?.trim()) {
        errors.push({ where, message: "coloris_code vide : obligatoire pour un coloris ou une taille." });
      }
      return;
    }
    const cwFields = Object.fromEntries(Object.entries(rec).filter(([k]) => COLORWAY_KEYS.has(k) || k === "coloris_code"));
    let cw = product.colorways.find((c) => c.fields.coloris_code?.trim() === code);
    if (!cw) product.colorways.push((cw = { where, fields: cwFields, variants: [] }));
    else mergeRepeated(cw.fields, cwFields, where, `${slug} / ${code}`, errors);
    if (rec.taille?.trim()) cw.variants.push({ where, fields: { taille: rec.taille, sku: rec.sku, stock: rec.stock } });
  });

  const products = [...bySlug.values()].map((p) => toProductInput(p, errors)).filter((p): p is ProductInput => p !== null);
  checkDuplicates(products, errors);
  return { products, errors, warnings, rows: count };
}

function mergeRepeated(first: Record<string, string | undefined>, next: Record<string, string>, where: string, what: string, errors: ImportIssue[]) {
  for (const [k, v] of Object.entries(next)) {
    const a = (first[k] ?? "").trim();
    const b = v.trim();
    if (!b) continue;
    if (!a) first[k] = v;
    else if (a !== b) errors.push({ where, message: `${k} : « ${b} » diffère de la première ligne de ${what} (« ${a} »).` });
  }
}

// ---------------------------------------------------------------------------
// XML
// ---------------------------------------------------------------------------

export function catalogToXml(products: CatalogProduct[]): string {
  const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: "@", format: true, indentBy: "  ", suppressEmptyNode: true });
  const doc = {
    "?xml": { "@version": "1.0", "@encoding": "UTF-8" },
    catalogue: {
      "@version": "1",
      produit: products.map((p) => {
        const r = productRecord(p, ".");
        const fields = Object.fromEntries(
          PRODUCT_FIELDS.filter((f) => f !== "slug" && !f.startsWith("prix_")).map((f) => [f, r[f]]),
        );
        return {
          "@slug": p.slug,
          ...fields,
          prix: p.prices.map((x) => ({
            "@devise": x.currency,
            // Toujours écrit (vide = pas de prix barré) : retirer la valeur puis réimporter efface le prix barré
            "@barre": x.compareAtCents ? amount(x.compareAtCents, ".") : "",
            "#text": amount(x.amountCents, "."),
          })),
          coloris: p.colorways.map((c) => ({
            "@code": c.code,
            nom: c.name,
            nom_en: c.nameEn ?? "",
            couleur_tige: c.upperColor,
            couleur_logo: c.logoColor,
            photos: { photo: c.images },
            taille: c.variants.map((v) => ({ "@valeur": v.size, "@sku": v.sku, "@stock": String(v.stock) })),
          })),
        };
      }),
    },
  };
  return builder.build(doc) as string;
}

type XmlNode = Record<string, unknown>;
const asArray = (v: unknown): unknown[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
/** Texte d'un élément : chaîne, nombre, ou objet avec #text (élément avec attributs). */
function xmlText(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === "object") return xmlText((v as XmlNode)["#text"]) ?? "";
  return String(v);
}

export function parseCatalogXml(text: string): ParsedCatalog {
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const valid = XMLValidator.validate(text);
  if (valid !== true) {
    return { products: [], errors: [{ where: `ligne ${valid.err.line}`, message: `XML mal formé : ${valid.err.msg}` }], warnings: [], rows: 0 };
  }
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@",
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true,
    processEntities: true,
    isArray: (name) => ["produit", "coloris", "taille", "photo", "prix"].includes(name),
  });
  const root = parser.parse(text) as XmlNode;
  const catalogue = root.catalogue as XmlNode | undefined;
  if (!catalogue || typeof catalogue !== "object") {
    return { products: [], errors: [{ where: "fichier", message: "élément racine <catalogue> attendu." }], warnings: [], rows: 0 };
  }
  const raws: RawProduct[] = [];
  asArray(catalogue.produit).forEach((node, i) => {
    const p = (node ?? {}) as XmlNode;
    const slug = xmlText(p["@slug"]) ?? xmlText(p.slug) ?? "";
    const where = `produit ${slug || `n° ${i + 1}`}`;
    const fields: Record<string, string | undefined> = { slug };
    for (const f of PRODUCT_FIELDS) {
      if (f === "slug" || f.startsWith("prix_")) continue;
      if (f in p) fields[f] = xmlText(p[f]) ?? "";
    }
    for (const pr of asArray(p.prix)) {
      const node = pr as XmlNode | string;
      const currency = (typeof node === "object" ? xmlText(node["@devise"]) : undefined)?.toUpperCase() ?? "";
      if (!CURRENCIES.includes(currency as Currency)) {
        errors.push({ where, message: `prix : devise « ${currency} » inconnue (${CURRENCIES.join(", ")}).` });
        continue;
      }
      fields[priceKey(currency as Currency)] = xmlText(node) ?? "";
      if (typeof node === "object" && "@barre" in node) fields[compareKey(currency as Currency)] = xmlText(node["@barre"]) ?? "";
    }
    const colorways: RawColorway[] = asArray(p.coloris).map((cn) => {
      const c = (cn ?? {}) as XmlNode;
      const code = xmlText(c["@code"]) ?? "";
      const cwhere = `${where} › coloris ${code || "?"}`;
      const cf: Record<string, string | undefined> = { coloris_code: code };
      const map: Record<string, string> = { nom: "coloris_nom", nom_en: "coloris_nom_en", couleur_tige: "couleur_tige", couleur_logo: "couleur_logo" };
      for (const [el, key] of Object.entries(map)) if (el in c) cf[key] = xmlText(c[el]) ?? "";
      if ("photos" in c) {
        const ph = c.photos;
        cf.photos = typeof ph === "object" && ph ? asArray((ph as XmlNode).photo).map((x) => xmlText(x) ?? "").join("|") : "";
      }
      const variants = asArray(c.taille).map((tn) => {
        const t = (tn ?? {}) as XmlNode;
        const size = xmlText(t["@valeur"]) ?? "";
        const vf: Record<string, string | undefined> = { taille: size };
        if ("@sku" in t) vf.sku = xmlText(t["@sku"]);
        if ("@stock" in t) vf.stock = xmlText(t["@stock"]);
        return { where: `${cwhere} › taille ${size || "?"}`, fields: vf };
      });
      return { where: cwhere, fields: cf, variants };
    });
    raws.push({ where, fields, colorways });
  });
  const seen = new Set<string>();
  for (const r of raws) {
    const slug = r.fields.slug ?? "";
    if (seen.has(slug)) errors.push({ where: r.where, message: `produit ${slug} présent deux fois.` });
    seen.add(slug);
  }
  const products = raws.map((p) => toProductInput(p, errors)).filter((p): p is ProductInput => p !== null);
  checkDuplicates(products, errors);
  const rows = products.reduce((n, p) => n + Math.max(1, p.colorways.reduce((m, c) => m + Math.max(1, c.variants.length), 0)), 0);
  return { products, errors, warnings, rows };
}

/** Format d'un fichier envoyé : extension, sinon premier caractère utile. */
export function detectFormat(fileName: string, text: string): CatalogFormat {
  if (/\.xml$/i.test(fileName)) return "xml";
  if (/\.(csv|tsv|txt)$/i.test(fileName)) return "csv";
  return text.replace(/^\uFEFF/, "").trimStart().startsWith("<") ? "xml" : "csv";
}

export function parseCatalog(fileName: string, text: string): ParsedCatalog & { format: CatalogFormat } {
  const format = detectFormat(fileName, text);
  return { format, ...(format === "xml" ? parseCatalogXml(text) : parseCatalogCsv(text)) };
}
