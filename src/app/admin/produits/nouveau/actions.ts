"use server";

import { redirect } from "next/navigation";
import type { Activity, Gender, ProductType, SizeSystem } from "@/generated/prisma/enums";
import { activities, isSlug, MAX_DESCRIPTION, MAX_NAME, parseCents, productTypes, sizeSystemsFor, slugify } from "@/lib/admin/products";
import { genderLabels } from "@/lib/catalog";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import type { ActionState } from "../[id]/actions";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

/**
 * Nouveau produit, créé HORS LIGNE : il n'apparaît sur la boutique qu'une fois un coloris, des tailles
 * (et idéalement des photos) ajoutés, puis « Mettre en ligne ». Prix en euros obligatoire, autres devises ensuite.
 */
export async function createProduct(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = text(form.get("name"));
  const description = text(form.get("description"));
  if (!name || name.length > MAX_NAME) return { status: "error", message: `Nom obligatoire, ${MAX_NAME} caractères au plus.` };
  if (description.length > MAX_DESCRIPTION) return { status: "error", message: `Description limitée à ${MAX_DESCRIPTION} caractères.` };
  // Version anglaise (site /en) : facultative, vide = texte français
  const nameEn = text(form.get("nameEn"));
  const descriptionEn = text(form.get("descriptionEn"));
  if (nameEn.length > MAX_NAME) return { status: "error", message: `Nom en anglais limité à ${MAX_NAME} caractères.` };
  if (descriptionEn.length > MAX_DESCRIPTION) return { status: "error", message: `Description en anglais limitée à ${MAX_DESCRIPTION} caractères.` };

  const type = productTypes.find((t) => t.value === text(form.get("type")))?.value as ProductType | undefined;
  const activity = activities.find((a) => a.value === text(form.get("activity")))?.value as Activity | undefined;
  const gender = text(form.get("gender")) in genderLabels ? (text(form.get("gender")) as Gender) : undefined;
  if (!type || !activity || !gender) return { status: "error", message: "Type, univers ou public invalide." };
  const allowed = sizeSystemsFor[type];
  const sizeSystem = (allowed.includes(text(form.get("sizeSystem")) as SizeSystem) ? text(form.get("sizeSystem")) : allowed[0]) as SizeSystem;

  const price = parseCents(text(form.get("priceEUR")));
  if (price === null || price === "invalid") return { status: "error", message: "Prix en euros obligatoire (ex. 149 ou 149,90)." };

  // Adresse : saisie, ou tirée du nom ; suffixe -2, -3… si elle est déjà prise par un autre produit
  const typed = text(form.get("slug"));
  if (typed && !isSlug(typed)) return { status: "error", message: "Adresse : lettres minuscules, chiffres et tirets uniquement." };
  const base = typed || slugify(name);
  if (!base) return { status: "error", message: "Impossible de tirer une adresse de ce nom : saisissez-la." };
  if (typed && (await prisma.product.findUnique({ where: { slug: typed }, select: { id: true } }))) {
    return { status: "error", message: `L'adresse /produit/${typed} est déjà prise.` };
  }
  let slug = base;
  for (let n = 2; await prisma.product.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`;

  const product = await prisma.product.create({
    data: {
      slug,
      name,
      description,
      nameEn: nameEn || null,
      descriptionEn: descriptionEn || null,
      type,
      sizeSystem,
      activity,
      gender,
      published: false,
      prices: { create: { currency: "EUR", amountCents: price } },
    },
    select: { id: true },
  });
  redirect(`/admin/produits/${product.id}?nouveau`);
}
