"use server";

import { refresh, updateTag } from "next/cache";
import { parseCatalog } from "@/lib/admin/catalog-format";
import { requireAdmin } from "@/server/auth";
import { applyImport, type ImportPreview, planImport } from "@/server/admin/catalog";
import { PRODUCTS_TAG } from "@/server/products";

/** Taille maximale d'un fichier importé (le catalogue complet en CSV pèse quelques centaines de Ko). */
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type ImportState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "preview"; preview: ImportPreview; message?: string }
  | { status: "done"; preview: ImportPreview };

/**
 * Aperçu (intent=preview) puis écriture (intent=apply) d'un fichier CSV ou XML. Le navigateur renvoie le
 * même fichier avec l'empreinte de l'aperçu : le plan est recalculé, et n'est écrit que s'il n'a pas changé.
 */
export async function importCatalog(_prev: ImportState, form: FormData): Promise<ImportState> {
  await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: "Choisissez un fichier .csv ou .xml." };
  if (file.size > MAX_FILE_BYTES) return { status: "error", message: "Fichier trop lourd (5 Mo au plus)." };
  const text = await file.text();
  const { preview, ops, touched } = await planImport(parseCatalog(file.name, text));

  if (form.get("intent") !== "apply") return { status: "preview", preview };
  if (preview.errors.length) return { status: "preview", preview, message: "Corrigez les erreurs avant d'importer." };
  if (preview.fingerprint !== form.get("fingerprint")) {
    return { status: "preview", preview, message: "Le catalogue a changé depuis l'aperçu : vérifiez ce nouvel aperçu, puis validez à nouveau." };
  }
  if (ops.length === 0) return { status: "done", preview };
  try {
    await applyImport(ops);
  } catch (error) {
    console.error("Import du catalogue :", error);
    return { status: "error", message: "L'import a échoué, rien n'a été modifié. Réessayez, ou vérifiez le fichier." };
  }
  updateTag(PRODUCTS_TAG);
  for (const slug of touched) updateTag(`product:${slug}`);
  refresh();
  return { status: "done", preview };
}
