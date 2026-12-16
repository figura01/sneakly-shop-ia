"use server";

import { refresh, updateTag } from "next/cache";
import type { Activity, Cushion, Gender, Terrain } from "@/generated/prisma/enums";
import { activities, CURRENCIES, MAX_BADGE, MAX_DESCRIPTION, MAX_NAME, MAX_STOCK, parseCents } from "@/lib/admin/products";
import { cushionLabels, genderLabels, terrainLabels } from "@/lib/catalog";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import { PRODUCTS_TAG } from "@/server/products";

// Actions de la fiche produit. Chacune vérifie d'abord le rôle ADMIN (une Server Action est une route
// publique), puis vide le cache du catalogue pour que la boutique affiche tout de suite la modification.

export type ActionState = { status: "idle" | "ok" | "error"; message?: string };

const isId = (id: string) => /^[a-z0-9]{20,40}$/.test(id);
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const oneOf = <T extends string>(v: string, values: Record<T, unknown>): T | null => (v in values ? (v as T) : null);

function optionalInt(v: string, max: number): number | null | "invalid" {
  if (v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : "invalid";
}


/** Un produit ne peut être en ligne qu'avec un prix en euros et au moins un coloris doté de tailles. */
async function publishBlocker(productId: string): Promise<string | null> {
  const [eur, sized] = await Promise.all([
    prisma.price.count({ where: { productId, currency: "EUR" } }),
    prisma.colorway.count({ where: { productId, variants: { some: {} } } }),
  ]);
  if (!eur) return "Ajoutez un prix en euros avant de mettre le produit en ligne.";
  if (!sized) return "Ajoutez un coloris avec ses tailles avant de mettre le produit en ligne.";
  return null;
}

function done(slug: string, message: string): ActionState {
  updateTag(PRODUCTS_TAG);
  updateTag(`product:${slug}`);
  refresh();
  return { status: "ok", message };
}

/** Informations du produit (le slug, qui fait l'adresse de la fiche, ne change pas ici). */
export async function saveProductInfo(productId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isId(productId)) return { status: "error", message: "Produit inconnu." };
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { slug: true, type: true } });
  if (!product) return { status: "error", message: "Produit introuvable." };

  const name = text(form.get("name"));
  const description = text(form.get("description"));
  const badge = text(form.get("badge"));
  // Version anglaise (site /en) : facultative, vide = texte français
  const nameEn = text(form.get("nameEn"));
  const descriptionEn = text(form.get("descriptionEn"));
  if (!name || name.length > MAX_NAME) return { status: "error", message: `Nom obligatoire, ${MAX_NAME} caractères au plus.` };
  if (description.length > MAX_DESCRIPTION) return { status: "error", message: `Description limitée à ${MAX_DESCRIPTION} caractères.` };
  if (nameEn.length > MAX_NAME) return { status: "error", message: `Nom en anglais limité à ${MAX_NAME} caractères.` };
  if (descriptionEn.length > MAX_DESCRIPTION) return { status: "error", message: `Description en anglais limitée à ${MAX_DESCRIPTION} caractères.` };
  if (badge.length > MAX_BADGE) return { status: "error", message: `Badge limité à ${MAX_BADGE} caractères.` };

  const activity = activities.find((a) => a.value === text(form.get("activity")))?.value as Activity | undefined;
  const gender = oneOf<Gender>(text(form.get("gender")), genderLabels);
  if (!activity || !gender) return { status: "error", message: "Univers ou public invalide." };

  // Caractéristiques techniques : chaussures uniquement
  const shoes = product.type === "SHOES";
  const terrain = shoes ? oneOf<Terrain>(text(form.get("terrain")), terrainLabels) : null;
  const cushion = shoes ? oneOf<Cushion>(text(form.get("cushion")), cushionLabels) : null;
  const dropMm = shoes ? optionalInt(text(form.get("dropMm")), 20) : null;
  const weightGrams = shoes ? optionalInt(text(form.get("weightGrams")), 2000) : null;
  if (dropMm === "invalid") return { status: "error", message: "Drop : nombre entier de 0 à 20 mm." };
  if (weightGrams === "invalid") return { status: "error", message: "Poids : nombre entier de 0 à 2000 g." };

  const published = form.get("published") === "on";
  const blocker = published ? await publishBlocker(productId) : null;
  if (blocker) return { status: "error", message: blocker };

  await prisma.product.update({
    where: { id: productId },
    data: {
      name,
      description,
      nameEn: nameEn || null,
      descriptionEn: descriptionEn || null,
      badge: badge || null,
      activity,
      gender,
      terrain,
      cushion,
      dropMm,
      weightGrams,
      bestSeller: form.get("bestSeller") === "on",
      published,
    },
  });
  return done(product.slug, "Produit enregistré.");
}

/** Mise en ligne / hors ligne rapide (en-tête de la fiche). */
export async function setPublished(productId: string, published: boolean): Promise<ActionState> {
  await requireAdmin();
  if (!isId(productId)) return { status: "error", message: "Produit inconnu." };
  const blocker = published ? await publishBlocker(productId) : null;
  if (blocker) return { status: "error", message: blocker };
  const product = await prisma.product.update({ where: { id: productId }, data: { published }, select: { slug: true } }).catch(() => null);
  if (!product) return { status: "error", message: "Produit introuvable." };
  return done(product.slug, published ? "Produit en ligne." : "Produit retiré de la boutique.");
}

/** Prix fixes par devise (prix barré facultatif, forcément supérieur au prix). */
export async function savePrices(productId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isId(productId)) return { status: "error", message: "Produit inconnu." };
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { slug: true } });
  if (!product) return { status: "error", message: "Produit introuvable." };

  const prices = [];
  for (const currency of CURRENCIES) {
    const amount = parseCents(text(form.get(`amount-${currency}`)));
    const compareAt = parseCents(text(form.get(`compareAt-${currency}`)));
    if (amount === "invalid" || compareAt === "invalid") return { status: "error", message: `${currency} : montant invalide (ex. 149 ou 149,90).` };
    if (amount === null) {
      if (currency === "EUR") return { status: "error", message: "Le prix en euros est obligatoire." };
      if (compareAt !== null) return { status: "error", message: `${currency} : prix barré sans prix.` };
    }
    if (amount !== null && compareAt !== null && compareAt <= amount) {
      return { status: "error", message: `${currency} : le prix barré doit être supérieur au prix.` };
    }
    prices.push({ currency, amount, compareAt });
  }

  await prisma.$transaction(
    prices.map(({ currency, amount, compareAt }) =>
      amount === null
        ? // Devise sans prix : le produit n'y est plus vendu (masqué dans cette devise)
          prisma.price.deleteMany({ where: { productId, currency } })
        : prisma.price.upsert({
            where: { productId_currency: { productId, currency } },
            update: { amountCents: amount, compareAtCents: compareAt },
            create: { productId, currency, amountCents: amount, compareAtCents: compareAt },
          }),
    ),
  );
  return done(product.slug, "Prix enregistrés.");
}

/**
 * Stock d'un coloris. Le formulaire envoie, pour chaque taille, la valeur affichée au chargement
 * (orig-…) et la nouvelle (stock-…). On applique la DIFFÉRENCE (+3, −2) et non la valeur saisie :
 * une commande passée entre-temps a déjà retiré son exemplaire, il ne faut pas le lui rendre.
 */
export async function saveStock(colorwayId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isId(colorwayId)) return { status: "error", message: "Coloris inconnu." };
  const colorway = await prisma.colorway.findUnique({
    where: { id: colorwayId },
    select: { product: { select: { slug: true } }, variants: { select: { id: true } } },
  });
  if (!colorway) return { status: "error", message: "Coloris introuvable." };

  const changes: { id: string; delta: number }[] = [];
  for (const { id } of colorway.variants) {
    const next = text(form.get(`stock-${id}`));
    const orig = text(form.get(`orig-${id}`));
    if (next === "" && orig === "") continue;
    const n = Number(next);
    const o = Number(orig);
    if (!Number.isInteger(n) || n < 0 || n > MAX_STOCK || !Number.isInteger(o)) {
      return { status: "error", message: `Stock : nombre entier de 0 à ${MAX_STOCK}.` };
    }
    if (n !== o) changes.push({ id, delta: n - o });
  }
  if (changes.length === 0) return { status: "ok", message: "Aucun changement." };

  let clamped = 0;
  await prisma.$transaction(async (tx) => {
    for (const { id, delta } of changes.sort((a, b) => a.id.localeCompare(b.id))) {
      if (delta > 0) {
        await tx.variant.update({ where: { id }, data: { stock: { increment: delta } } });
        continue;
      }
      // Baisse : jamais sous zéro (des exemplaires ont pu partir pendant la saisie)
      const { count } = await tx.variant.updateMany({ where: { id, stock: { gte: -delta } }, data: { stock: { increment: delta } } });
      if (count === 0) {
        await tx.variant.update({ where: { id }, data: { stock: 0 } });
        clamped += 1;
      }
    }
  });
  const sizes = `${changes.length} taille${changes.length > 1 ? "s" : ""}`;
  return done(
    colorway.product.slug,
    clamped ? `Stock mis à jour (${sizes}) ; ${clamped} taille(s) vendue(s) entre-temps, mise(s) à 0.` : `Stock mis à jour (${sizes}).`,
  );
}
