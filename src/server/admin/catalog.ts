import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { Currency, SizeSystem } from "@/generated/prisma/enums";
import type { CatalogProduct, ColorwayInput, ImportIssue, ParsedCatalog, ProductInput } from "@/lib/admin/catalog-format";
import { CURRENCIES, sizeGrids, sizeSystemsFor, skuFor } from "@/lib/admin/products";
import { formatPrice } from "@/lib/catalog";
import { prisma } from "../db";

// ---------------------------------------------------------------------------
// Import / export du catalogue (lecture et écriture en base). Les appelants vérifient requireAdmin().
//
// L'import se fait en deux temps : aperçu (rien n'est écrit), puis validation. La validation recalcule
// le plan et compare son empreinte à celle de l'aperçu : si le catalogue a changé entre-temps (stock
// vendu, fiche modifiée), on renvoie un nouvel aperçu au lieu d'écrire des chiffres périmés.
// Rien n'est jamais supprimé, sauf les photos d'un coloris quand la colonne « photos » est fournie
// (la liste du fichier remplace celle du coloris ; les fichiers restent sur Cloudinary).
// ---------------------------------------------------------------------------

const DEFAULT_UPPER = "#DCE6E2";
const DEFAULT_LOGO = "#002F2F";

// --- Export ---

export async function exportCatalog(): Promise<CatalogProduct[]> {
  const products = await prisma.product.findMany({
    orderBy: [{ name: "asc" }, { slug: "asc" }],
    include: {
      prices: true,
      colorways: {
        orderBy: [{ position: "asc" }, { code: "asc" }],
        include: {
          images: { orderBy: { position: "asc" }, select: { url: true } },
          variants: { orderBy: { position: "asc" }, select: { size: true, sku: true, stock: true } },
        },
      },
    },
  });
  return products.map((p) => ({
    ...p,
    prices: CURRENCIES.flatMap((c) => p.prices.filter((x) => x.currency === c)).map((x) => ({
      currency: x.currency,
      amountCents: x.amountCents,
      compareAtCents: x.compareAtCents,
    })),
    colorways: p.colorways.map((c) => ({ ...c, images: c.images.map((i) => i.url) })),
  }));
}

// --- Import ---

export type ProductChange = { slug: string; name: string; kind: "create" | "update"; details: string[]; more: number };
export type ImportCounts = {
  productsCreated: number;
  productsUpdated: number;
  productsUnchanged: number;
  colorwaysCreated: number;
  colorwaysUpdated: number;
  variantsCreated: number;
  stockChanged: number;
};
export type ImportPreview = {
  format: string;
  rows: number;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  counts: ImportCounts;
  changes: ProductChange[];
  fingerprint: string;
};

type Tx = Prisma.TransactionClient;
type Op = (tx: Tx) => Promise<unknown>;

const MAX_DETAILS = 40;
const eur = (cents: number | null | undefined, currency: Currency) => (cents == null ? "—" : formatPrice(cents, currency));
const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
const short = (v: unknown) => {
  const s = show(v);
  return s.length > 40 ? `${s.slice(0, 37)}…` : s;
};

const existingInclude = {
  prices: true,
  colorways: {
    orderBy: { position: "asc" },
    include: {
      images: { orderBy: { position: "asc" } },
      variants: { orderBy: { position: "asc" } },
    },
  },
} satisfies Prisma.ProductInclude;
type Existing = Prisma.ProductGetPayload<{ include: typeof existingInclude }>;

/** Champs simples du produit : clé Prisma, libellé dans l'aperçu. */
const SCALARS = [
  ["name", "nom"],
  ["nameEn", "nom anglais"],
  ["description", "description"],
  ["descriptionEn", "description anglaise"],
  ["type", "type"],
  ["sizeSystem", "grille"],
  ["activity", "univers"],
  ["gender", "public"],
  ["terrain", "terrain"],
  ["cushion", "amorti"],
  ["dropMm", "drop"],
  ["weightGrams", "poids"],
  ["badge", "badge"],
  ["bestSeller", "meilleure vente"],
  ["published", "en ligne"],
  ["releasedAt", "date de sortie"],
] as const satisfies readonly (readonly [keyof ProductInput & keyof Existing, string])[];

// Les dates de sortie sont comparées au jour près : le fichier ne porte pas l'heure
const same = (a: unknown, b: unknown) => (a instanceof Date && b instanceof Date ? a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10) : a === b);

export async function planImport(parsed: ParsedCatalog & { format: string }) {
  const errors: ImportIssue[] = [...parsed.errors];
  const warnings: ImportIssue[] = [...parsed.warnings];
  const counts: ImportCounts = {
    productsCreated: 0,
    productsUpdated: 0,
    productsUnchanged: 0,
    colorwaysCreated: 0,
    colorwaysUpdated: 0,
    variantsCreated: 0,
    stockChanged: 0,
  };
  const changes: (ProductChange & { all: string[] })[] = [];
  const ops: Op[] = [];
  const touched = new Set<string>();

  const slugs = parsed.products.map((p) => p.slug);
  const existingList = await prisma.product.findMany({ where: { slug: { in: slugs } }, include: existingInclude });
  const existing = new Map(existingList.map((p) => [p.slug, p]));

  // SKU final de chaque taille du fichier (fourni, existant ou généré), puis contrôle d'unicité en base
  const skuOf = new Map<object, string>();
  for (const p of parsed.products) {
    const ex = existing.get(p.slug);
    for (const c of p.colorways) {
      const exC = ex?.colorways.find((x) => x.code === c.code);
      for (const v of c.variants) {
        const exV = exC?.variants.find((x) => x.size === v.size);
        skuOf.set(v, v.sku ?? exV?.sku ?? skuFor(p.slug, c.code, v.size));
      }
    }
  }
  const owners = new Map(
    (await prisma.variant.findMany({ where: { sku: { in: [...skuOf.values()] } }, select: { id: true, sku: true } })).map((v) => [v.sku, v.id]),
  );
  const fileSkus = new Map<string, string>();
  for (const [v, sku] of skuOf) {
    const where = (v as { where: string }).where;
    if (fileSkus.has(sku) && fileSkus.get(sku) !== where) errors.push({ where, message: `SKU ${sku} en double dans le fichier (${fileSkus.get(sku)}).` });
    fileSkus.set(sku, where);
  }

  for (const p of parsed.products) {
    const ex = existing.get(p.slug);
    const before = errors.length;
    const lines: string[] = [];

    // Type et grille de tailles retenus (le fichier, sinon la base, sinon la grille par défaut du type)
    const type = p.type ?? ex?.type;
    const sizeSystem: SizeSystem | undefined = p.sizeSystem ?? (ex && (!p.type || p.type === ex.type) ? ex.sizeSystem : type && sizeSystemsFor[type][0]);
    if (type && sizeSystem && !sizeSystemsFor[type].includes(sizeSystem)) {
      errors.push({ where: p.where, message: `grille ${sizeSystem} impossible pour le type ${type} (${sizeSystemsFor[type].join(" ou ")}).` });
    }
    if (ex && sizeSystem && sizeSystem !== ex.sizeSystem && ex.colorways.some((c) => c.variants.length)) {
      errors.push({ where: p.where, message: `changement de grille (${ex.sizeSystem} → ${sizeSystem}) impossible : le produit a déjà des tailles.` });
    }
    const grid = sizeSystem ? sizeGrids[sizeSystem] : [];

    // Tailles : dans la grille, SKU libre
    const checkVariant = (c: ColorwayInput, v: ColorwayInput["variants"][number], exId?: string) => {
      if (sizeSystem && !grid.includes(v.size)) {
        errors.push({ where: v.where, message: `taille « ${v.size} » hors de la grille ${sizeSystem} (${grid[0]} … ${grid[grid.length - 1]}).` });
      }
      const sku = skuOf.get(v)!;
      const owner = owners.get(sku);
      if (owner && owner !== exId) errors.push({ where: v.where, message: `SKU ${sku} déjà utilisé par une autre taille du catalogue.` });
      return sku;
    };

    if (!ex) {
      // --- Nouveau produit ---
      const missing = (["name", "type", "activity", "gender"] as const).filter((k) => !p[k]);
      if (missing.length) {
        const labels = { name: "nom", type: "type", activity: "univers", gender: "public" };
        errors.push({ where: p.where, message: `nouveau produit : ${missing.map((k) => labels[k]).join(", ")} ${missing.length > 1 ? "obligatoires" : "obligatoire"}.` });
      }
      const eurPrice = p.prices.EUR?.amountCents;
      if (!eurPrice) errors.push({ where: p.where, message: "nouveau produit : prix_eur obligatoire." });
      for (const [c, price] of Object.entries(p.prices)) {
        if (price && price.amountCents === undefined && price.compareAtCents) errors.push({ where: p.where, message: `prix barré ${c} sans prix ${c}.` });
      }
      for (const c of p.colorways) {
        if (!c.name) errors.push({ where: c.where, message: "nouveau coloris : coloris_nom obligatoire." });
        for (const v of c.variants) checkVariant(c, v);
      }
      if (p.published && !p.colorways.some((c) => c.variants.length)) {
        errors.push({ where: p.where, message: `en_ligne = oui impossible sans coloris ni tailles.` });
      }
      if (errors.length > before) continue;

      counts.productsCreated++;
      counts.colorwaysCreated += p.colorways.length;
      counts.variantsCreated += p.colorways.reduce((n, c) => n + c.variants.length, 0);
      lines.push(`${p.colorways.length} coloris, ${p.colorways.reduce((n, c) => n + c.variants.length, 0)} tailles, stock total ${p.colorways.reduce((n, c) => n + c.variants.reduce((m, v) => m + (v.stock ?? 0), 0), 0)}`);
      lines.push(`prix : ${CURRENCIES.filter((c) => p.prices[c]?.amountCents).map((c) => eur(p.prices[c]!.amountCents, c)).join(" · ")}`);
      if (!p.published) lines.push("créé hors ligne");
      const data: Prisma.ProductCreateInput = {
        slug: p.slug,
        name: p.name!,
        description: p.description ?? "",
        nameEn: p.nameEn ?? null,
        descriptionEn: p.descriptionEn ?? null,
        type: type!,
        sizeSystem: sizeSystem!,
        activity: p.activity!,
        gender: p.gender!,
        terrain: p.terrain ?? null,
        cushion: p.cushion ?? null,
        dropMm: p.dropMm ?? null,
        weightGrams: p.weightGrams ?? null,
        badge: p.badge ?? null,
        bestSeller: p.bestSeller ?? false,
        published: p.published ?? false,
        ...(p.releasedAt ? { releasedAt: p.releasedAt } : {}),
        prices: {
          create: CURRENCIES.filter((c) => p.prices[c]?.amountCents).map((c) => ({
            currency: c,
            amountCents: p.prices[c]!.amountCents!,
            compareAtCents: p.prices[c]!.compareAtCents ?? null,
          })),
        },
        colorways: {
          create: p.colorways.map((c, i) => ({
            code: c.code,
            name: c.name!,
            nameEn: c.nameEn ?? null,
            upperColor: c.upperColor ?? DEFAULT_UPPER,
            logoColor: c.logoColor ?? DEFAULT_LOGO,
            position: i,
            images: { create: (c.images ?? []).map((url, j) => ({ url, position: j, ...imageAlt(p.name!, p.nameEn, c.name!, c.nameEn, j) })) },
            variants: { create: c.variants.map((v) => ({ size: v.size, sku: skuOf.get(v)!, position: grid.indexOf(v.size), stock: v.stock ?? 0 })) },
          })),
        },
      };
      ops.push((tx) => tx.product.create({ data, select: { id: true } }));
      touched.add(p.slug);
      changes.push({ slug: p.slug, name: p.name!, kind: "create", details: [], more: 0, all: lines });
      continue;
    }

    // --- Produit existant ---
    const productData: Prisma.ProductUpdateInput = {};
    for (const [key, label] of SCALARS) {
      const next = p[key];
      if (next === undefined || same(next, ex[key])) continue;
      (productData as Record<string, unknown>)[key] = next;
      lines.push(`${label} : ${short(ex[key])} → ${short(next)}`);
    }
    if (p.type && p.type !== ex.type && !p.sizeSystem && sizeSystem !== ex.sizeSystem) {
      productData.sizeSystem = sizeSystem;
      lines.push(`grille : ${ex.sizeSystem} → ${sizeSystem}`);
    }
    for (const c of CURRENCIES) {
      const next = p.prices[c];
      if (!next) continue;
      const cur = ex.prices.find((x) => x.currency === c);
      const amountCents = next.amountCents ?? cur?.amountCents;
      const compareAtCents = next.compareAtCents === undefined ? (cur?.compareAtCents ?? null) : next.compareAtCents;
      if (amountCents === undefined) {
        if (next.compareAtCents) errors.push({ where: p.where, message: `prix barré ${c} sans prix ${c}.` });
        continue;
      }
      if (cur && cur.amountCents === amountCents && cur.compareAtCents === compareAtCents) continue;
      if (!cur || cur.amountCents !== amountCents) lines.push(`prix ${c} : ${eur(cur?.amountCents, c)} → ${eur(amountCents, c)}`);
      if ((cur?.compareAtCents ?? null) !== compareAtCents) lines.push(`prix barré ${c} : ${eur(cur?.compareAtCents, c)} → ${eur(compareAtCents, c)}`);
      ops.push((tx) =>
        tx.price.upsert({
          where: { productId_currency: { productId: ex.id, currency: c } },
          create: { productId: ex.id, currency: c, amountCents, compareAtCents },
          update: { amountCents, compareAtCents },
        }),
      );
    }

    const name = p.name ?? ex.name;
    const nameEn = p.nameEn !== undefined ? p.nameEn : ex.nameEn;
    let nextPosition = Math.max(-1, ...ex.colorways.map((c) => c.position)) + 1;
    for (const c of p.colorways) {
      const exC = ex.colorways.find((x) => x.code === c.code);
      if (!exC) {
        if (!c.name) errors.push({ where: c.where, message: "nouveau coloris : coloris_nom obligatoire." });
        for (const v of c.variants) checkVariant(c, v);
        if (errors.length > before) continue;
        counts.colorwaysCreated++;
        counts.variantsCreated += c.variants.length;
        lines.push(`nouveau coloris ${c.code} « ${c.name} » : ${c.variants.length} tailles, stock ${c.variants.reduce((n, v) => n + (v.stock ?? 0), 0)}`);
        const position = nextPosition++;
        ops.push((tx) =>
          tx.colorway.create({
            data: {
              productId: ex.id,
              code: c.code,
              name: c.name!,
              nameEn: c.nameEn ?? null,
              upperColor: c.upperColor ?? DEFAULT_UPPER,
              logoColor: c.logoColor ?? DEFAULT_LOGO,
              position,
              images: { create: (c.images ?? []).map((url, j) => ({ url, position: j, ...imageAlt(name, nameEn, c.name!, c.nameEn, j) })) },
              variants: { create: c.variants.map((v) => ({ size: v.size, sku: skuOf.get(v)!, position: grid.indexOf(v.size), stock: v.stock ?? 0 })) },
            },
            select: { id: true },
          }),
        );
        continue;
      }

      // Coloris existant
      let touchedC = false;
      const cwData: Prisma.ColorwayUpdateInput = {};
      const fields = [
        ["name", "nom", c.name],
        ["nameEn", "nom anglais", c.nameEn],
        ["upperColor", "couleur tige", c.upperColor],
        ["logoColor", "couleur logo", c.logoColor],
      ] as const;
      for (const [key, label, next] of fields) {
        if (next === undefined || next === exC[key]) continue;
        (cwData as Record<string, unknown>)[key] = next;
        lines.push(`coloris ${c.code}, ${label} : ${short(exC[key])} → ${short(next)}`);
      }
      if (Object.keys(cwData).length) {
        touchedC = true;
        ops.push((tx) => tx.colorway.update({ where: { id: exC.id }, data: cwData, select: { id: true } }));
      }
      if (c.images) {
        const cur = exC.images.map((i) => i.url);
        if (cur.join("|") !== c.images.join("|")) {
          touchedC = true;
          const added = c.images.filter((u) => !cur.includes(u)).length;
          const removed = cur.filter((u) => !c.images!.includes(u)).length;
          lines.push(`coloris ${c.code}, photos : ${[added && `${added} ajoutée(s)`, removed && `${removed} retirée(s)`].filter(Boolean).join(", ") || "nouvel ordre"}`);
          const images = c.images;
          const cwName = c.name ?? exC.name;
          const cwNameEn = c.nameEn !== undefined ? c.nameEn : exC.nameEn;
          ops.push(async (tx) => {
            await tx.productImage.deleteMany({ where: { colorwayId: exC.id, url: { notIn: images } } });
            for (const [j, url] of images.entries()) {
              const old = exC.images.find((i) => i.url === url);
              if (old) await tx.productImage.update({ where: { id: old.id }, data: { position: j } });
              else await tx.productImage.create({ data: { colorwayId: exC.id, url, position: j, ...imageAlt(name, nameEn, cwName, cwNameEn, j) } });
            }
          });
        }
      }
      for (const v of c.variants) {
        const exV = exC.variants.find((x) => x.size === v.size);
        const sku = checkVariant(c, v, exV?.id);
        if (!exV) {
          counts.variantsCreated++;
          touchedC = true;
          lines.push(`coloris ${c.code}, nouvelle taille ${v.size} : stock ${v.stock ?? 0}`);
          ops.push((tx) =>
            tx.variant.create({ data: { colorwayId: exC.id, size: v.size, sku, position: grid.indexOf(v.size), stock: v.stock ?? 0 }, select: { id: true } }),
          );
          continue;
        }
        const vData: Prisma.VariantUpdateInput = {};
        if (v.stock !== undefined && v.stock !== exV.stock) {
          vData.stock = v.stock;
          counts.stockChanged++;
          lines.push(`stock ${c.code} / ${v.size} : ${exV.stock} → ${v.stock}`);
        }
        if (v.sku && v.sku !== exV.sku) {
          vData.sku = v.sku;
          lines.push(`SKU ${c.code} / ${v.size} : ${exV.sku} → ${v.sku}`);
        }
        if (Object.keys(vData).length) {
          touchedC = true;
          ops.push((tx) => tx.variant.update({ where: { id: exV.id }, data: vData, select: { id: true } }));
        }
      }
      if (touchedC) counts.colorwaysUpdated++;
    }

    // En ligne : prix en euros et au moins un coloris avec des tailles (même règle que la fiche produit)
    const publishedAfter = (productData.published as boolean | undefined) ?? ex.published;
    if (publishedAfter && productData.published === true) {
      const hasEur = ex.prices.some((x) => x.currency === "EUR") || !!p.prices.EUR?.amountCents;
      const hasSizes = ex.colorways.some((c) => c.variants.length) || p.colorways.some((c) => c.variants.length);
      if (!hasEur || !hasSizes) errors.push({ where: p.where, message: "en_ligne = oui impossible sans prix en euros ni coloris avec tailles." });
    }
    if (errors.length > before) continue;

    if (Object.keys(productData).length) ops.push((tx) => tx.product.update({ where: { id: ex.id }, data: productData, select: { id: true } }));
    if (lines.length) {
      counts.productsUpdated++;
      touched.add(p.slug);
      changes.push({ slug: p.slug, name: ex.name, kind: "update", details: [], more: 0, all: lines });
    } else counts.productsUnchanged++;
  }

  if (parsed.products.length === 0 && errors.length === 0) errors.push({ where: "fichier", message: "aucun produit trouvé." });

  const fingerprint = createHash("sha256")
    .update(JSON.stringify({ changes: changes.map((c) => [c.slug, c.kind, c.all]) }))
    .digest("hex");
  // Erreurs dans l'ordre du fichier (celles de lecture et celles du contrôle en base sont mêlées)
  const line = (e: ImportIssue) => Number(/^ligne (\d+)/.exec(e.where)?.[1] ?? 0);
  errors.sort((a, b) => line(a) - line(b));
  const preview: ImportPreview = {
    format: parsed.format,
    rows: parsed.rows,
    errors: errors.slice(0, 200),
    warnings,
    counts,
    changes: changes.map(({ all, ...c }) => ({ ...c, details: all.slice(0, MAX_DETAILS), more: Math.max(0, all.length - MAX_DETAILS) })),
    fingerprint,
  };
  if (errors.length > 200) preview.errors.push({ where: "…", message: `et ${errors.length - 200} autres erreurs.` });
  return { preview, ops, touched: [...touched] };
}

/** Écrit le plan en une transaction : tout passe, ou rien. */
export async function applyImport(ops: Op[]) {
  await prisma.$transaction(
    async (tx) => {
      for (const op of ops) await op(tx);
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
}

function imageAlt(product: string, productEn: string | null | undefined, colorway: string, colorwayEn: string | null | undefined, index: number) {
  const n = index + 1;
  return {
    alt: `${product}, coloris ${colorway}${n > 1 ? `, vue ${n}` : ""}`,
    altEn: `${productEn || product} in ${colorwayEn || colorway}${n > 1 ? `, view ${n}` : ""}`,
  };
}

export type { Existing as ExistingCatalogProduct };
