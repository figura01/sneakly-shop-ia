"use server";

import { randomBytes } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { PRODUCT_IMAGE_FOLDER } from "@/lib/cloudinary";
import { isHexColor, MAX_COLORWAY_NAME, MAX_IMAGES, sizeGrids, skuFor } from "@/lib/admin/products";
import { photoAlt } from "@/lib/catalog";
import { requireAdmin } from "@/server/auth";
import { signUpload, type SignedUpload } from "@/server/cloudinary";
import { prisma } from "@/server/db";
import { PRODUCTS_TAG } from "@/server/products";
import type { ActionState } from "./actions";

// Coloris, tailles et photos d'un produit. Chaque action vérifie le rôle ADMIN (une Server Action
// est une route publique) et vide le cache du catalogue pour que la boutique suive aussitôt.

const isId = (id: string) => /^[a-z0-9]{20,40}$/.test(id);
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

function done(slug: string, message: string): ActionState {
  updateTag(PRODUCTS_TAG);
  updateTag(`product:${slug}`);
  refresh();
  return { status: "ok", message };
}

function colorwayFields(form: FormData) {
  const name = text(form.get("name"));
  const nameEn = text(form.get("nameEn")); // facultatif : vide = nom français sur le site anglais
  const upperColor = text(form.get("upperColor"));
  const logoColor = text(form.get("logoColor"));
  if (!name || name.length > MAX_COLORWAY_NAME) return { error: `Nom du coloris obligatoire, ${MAX_COLORWAY_NAME} caractères au plus.` };
  if (nameEn.length > MAX_COLORWAY_NAME) return { error: `Nom anglais du coloris : ${MAX_COLORWAY_NAME} caractères au plus.` };
  if (!isHexColor(upperColor) || !isHexColor(logoColor)) return { error: "Couleurs invalides." };
  return { name, nameEn: nameEn || null, upperColor: upperColor.toLowerCase(), logoColor: logoColor.toLowerCase() };
}

/** Tailles cochées, dans l'ordre de la grille du produit (les valeurs inconnues sont ignorées). */
function checkedSizes(form: FormData, grid: string[]) {
  const picked = new Set(form.getAll("sizes").map(String));
  return grid.filter((s) => picked.has(s));
}

/** Nouveau coloris : code suivant (001, 002…), tailles cochées avec un stock de 0. */
export async function createColorway(productId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isId(productId)) return { status: "error", message: "Produit inconnu." };
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { slug: true, sizeSystem: true, colorways: { select: { code: true, position: true } } },
  });
  if (!product) return { status: "error", message: "Produit introuvable." };
  const fields = colorwayFields(form);
  if ("error" in fields) return { status: "error", message: fields.error };
  const sizes = checkedSizes(form, sizeGrids[product.sizeSystem]);
  if (sizes.length === 0) return { status: "error", message: "Cochez au moins une taille." };

  const maxCode = Math.max(0, ...product.colorways.map((c) => Number.parseInt(c.code, 10) || 0));
  const code = String(maxCode + 1).padStart(3, "0");
  const grid = sizeGrids[product.sizeSystem];
  try {
    await prisma.colorway.create({
      data: {
        productId,
        code,
        ...fields,
        position: Math.max(-1, ...product.colorways.map((c) => c.position)) + 1,
        variants: {
          create: sizes.map((size) => ({ size, sku: skuFor(product.slug, code, size), position: grid.indexOf(size), stock: 0 })),
        },
      },
    });
  } catch (error) {
    // Deux créations simultanées (même code) ou SKU déjà pris par un autre produit
    console.error("Création de coloris :", error);
    return { status: "error", message: "Ce coloris n'a pas pu être créé (code ou référence déjà pris), réessayez." };
  }
  return done(product.slug, `Coloris ${code} créé. Renseignez son stock et ajoutez ses photos.`);
}

/** Nom et couleurs de la silhouette (affichée tant qu'il n'y a pas de photo). */
export async function updateColorway(colorwayId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isId(colorwayId)) return { status: "error", message: "Coloris inconnu." };
  const fields = colorwayFields(form);
  if ("error" in fields) return { status: "error", message: fields.error };
  const cw = await prisma.colorway.update({ where: { id: colorwayId }, data: fields, select: { product: { select: { slug: true } } } }).catch(() => null);
  if (!cw) return { status: "error", message: "Coloris introuvable." };
  return done(cw.product.slug, "Coloris enregistré.");
}

/**
 * Tailles proposées pour un coloris. Une taille ajoutée démarre à 0 en stock. Une taille retirée doit être
 * à 0 et sans commande en attente de paiement (les commandes passées gardent leur copie du libellé).
 */
export async function saveSizes(colorwayId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  if (!isId(colorwayId)) return { status: "error", message: "Coloris inconnu." };
  const cw = await prisma.colorway.findUnique({
    where: { id: colorwayId },
    select: {
      code: true,
      product: { select: { slug: true, sizeSystem: true } },
      variants: { select: { id: true, size: true, stock: true, _count: { select: { orderItems: { where: { order: { status: "PENDING" } } } } } } },
    },
  });
  if (!cw) return { status: "error", message: "Coloris introuvable." };
  const grid = sizeGrids[cw.product.sizeSystem];
  const wanted = checkedSizes(form, grid);
  if (wanted.length === 0) return { status: "error", message: "Gardez au moins une taille." };

  const current = new Map(cw.variants.map((v) => [v.size, v]));
  const removed = cw.variants.filter((v) => !wanted.includes(v.size));
  const blocked = removed.filter((v) => v.stock > 0 || v._count.orderItems > 0);
  if (blocked.length) {
    return {
      status: "error",
      message: `Impossible de retirer ${blocked.map((v) => v.size).join(", ")} : mettez d'abord le stock à 0 (et attendez la fin des paiements en cours).`,
    };
  }
  const added = wanted.filter((s) => !current.has(s));
  if (!added.length && !removed.length) return { status: "ok", message: "Aucun changement." };

  await prisma.$transaction([
    prisma.variant.deleteMany({ where: { id: { in: removed.map((v) => v.id) }, stock: { lte: 0 } } }),
    prisma.variant.createMany({
      data: added.map((size) => ({ colorwayId, size, sku: skuFor(cw.product.slug, cw.code, size), position: grid.indexOf(size), stock: 0 })),
      skipDuplicates: true,
    }),
  ]);
  const parts = [added.length && `${added.length} ajoutée${added.length > 1 ? "s" : ""}`, removed.length && `${removed.length} retirée${removed.length > 1 ? "s" : ""}`];
  return done(cw.product.slug, `Tailles : ${parts.filter(Boolean).join(", ")}.`);
}

/** Supprime un coloris jamais commandé (sinon : retirer le produit de la boutique ou mettre son stock à 0). */
export async function deleteColorway(colorwayId: string): Promise<ActionState> {
  await requireAdmin();
  if (!isId(colorwayId)) return { status: "error", message: "Coloris inconnu." };
  const cw = await prisma.colorway.findUnique({
    where: { id: colorwayId },
    select: { productId: true, product: { select: { slug: true, published: true } }, variants: { select: { _count: { select: { orderItems: true } } } } },
  });
  if (!cw) return { status: "error", message: "Coloris introuvable." };
  if (cw.variants.some((v) => v._count.orderItems > 0)) {
    return { status: "error", message: "Ce coloris a déjà été commandé : mettez son stock à 0 plutôt que de le supprimer." };
  }
  if (cw.product.published && (await prisma.colorway.count({ where: { productId: cw.productId, variants: { some: {} } } })) <= 1) {
    return { status: "error", message: "C'est le dernier coloris d'un produit en ligne : retirez d'abord le produit de la boutique." };
  }
  await prisma.colorway.delete({ where: { id: colorwayId } });
  return done(cw.product.slug, "Coloris supprimé.");
}

// --- Photos ---

/**
 * Prépare l'envoi d'une photo : identifiant Cloudinary unique (sneakly/products/<produit>-<coloris>-<aléa>)
 * et signature. Le navigateur envoie ensuite le fichier directement à Cloudinary.
 */
export async function prepareImageUpload(colorwayId: string): Promise<{ ok: true; upload: SignedUpload } | { ok: false; message: string }> {
  await requireAdmin();
  if (!isId(colorwayId)) return { ok: false, message: "Coloris inconnu." };
  const cw = await prisma.colorway.findUnique({ where: { id: colorwayId }, select: { code: true, product: { select: { slug: true } }, _count: { select: { images: true } } } });
  if (!cw) return { ok: false, message: "Coloris introuvable." };
  if (cw._count.images >= MAX_IMAGES) return { ok: false, message: `${MAX_IMAGES} photos au plus par coloris.` };
  const upload = signUpload(`${PRODUCT_IMAGE_FOLDER}/${cw.product.slug}-${cw.code}-${randomBytes(4).toString("hex")}`);
  if (!upload) return { ok: false, message: "Envoi de photos désactivé : CLOUDINARY_API_KEY et CLOUDINARY_API_SECRET ne sont pas configurés." };
  return { ok: true, upload };
}

const isPublicId = (s: string) => s.length <= 200 && new RegExp(`^${PRODUCT_IMAGE_FOLDER}/[A-Za-z0-9_-]+$`).test(s);

/** Enregistre une photo déjà présente sur Cloudinary (après un envoi, ou par son identifiant). */
export async function addColorwayImage(colorwayId: string, publicId: string): Promise<ActionState> {
  await requireAdmin();
  if (!isId(colorwayId)) return { status: "error", message: "Coloris inconnu." };
  const id = publicId.trim().replace(/\.(jpe?g|png|webp|avif)$/i, "");
  if (!isPublicId(id)) return { status: "error", message: `Identifiant attendu : ${PRODUCT_IMAGE_FOLDER}/nom-de-l-image (lettres, chiffres, - et _).` };
  const cw = await prisma.colorway.findUnique({
    where: { id: colorwayId },
    select: { name: true, nameEn: true, product: { select: { slug: true, name: true, nameEn: true } }, images: { select: { url: true, position: true } } },
  });
  if (!cw) return { status: "error", message: "Coloris introuvable." };
  if (cw.images.some((i) => i.url === id)) return { status: "error", message: "Cette photo est déjà dans le coloris." };
  if (cw.images.length >= MAX_IMAGES) return { status: "error", message: `${MAX_IMAGES} photos au plus par coloris.` };
  const index = cw.images.length;
  await prisma.productImage.create({
    data: {
      colorwayId,
      url: id,
      alt: photoAlt("fr", cw.product.name, cw.name, index),
      altEn: photoAlt("en", cw.product.nameEn || cw.product.name, cw.nameEn || cw.name, index),
      position: Math.max(-1, ...cw.images.map((i) => i.position)) + 1,
    },
  });
  return done(cw.product.slug, "Photo ajoutée.");
}

/** Retire une photo du coloris (le fichier reste sur Cloudinary, il peut être ré-ajouté par son identifiant). */
export async function removeColorwayImage(imageId: string): Promise<ActionState> {
  await requireAdmin();
  if (!isId(imageId)) return { status: "error", message: "Photo inconnue." };
  const image = await prisma.productImage
    .delete({ where: { id: imageId }, select: { colorway: { select: { product: { select: { slug: true } } } } } })
    .catch(() => null);
  if (!image) return { status: "error", message: "Photo introuvable." };
  return done(image.colorway.product.slug, "Photo retirée.");
}

/** Déplace une photo d'un cran ; la première est la photo principale (listes, panier, commande). */
export async function moveColorwayImage(imageId: string, direction: -1 | 1): Promise<ActionState> {
  await requireAdmin();
  if (!isId(imageId) || (direction !== -1 && direction !== 1)) return { status: "error", message: "Photo inconnue." };
  const image = await prisma.productImage.findUnique({
    where: { id: imageId },
    select: { colorwayId: true, colorway: { select: { product: { select: { slug: true } } } } },
  });
  if (!image) return { status: "error", message: "Photo introuvable." };
  const images = await prisma.productImage.findMany({ where: { colorwayId: image.colorwayId }, orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true } });
  const from = images.findIndex((i) => i.id === imageId);
  const to = from + direction;
  if (to < 0 || to >= images.length) return { status: "ok", message: "" };
  [images[from], images[to]] = [images[to], images[from]];
  // Positions renumérotées 0, 1, 2… (les anciennes pouvaient être égales)
  await prisma.$transaction(images.map((img, position) => prisma.productImage.update({ where: { id: img.id }, data: { position } })));
  return done(image.colorway.product.slug, "Ordre des photos enregistré.");
}
