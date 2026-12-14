"use server";

import { revalidatePath } from "next/cache";
import { parseAddress, type AddressField, type AddressKind } from "@/lib/addresses";
import { deleteCustomerAddress, saveCustomerAddress } from "@/server/addresses";
import { getSession } from "@/server/auth";

// `message` et `errors` sont des clés de message (espace « address »), traduites par le formulaire
export type AddressFormState =
  | { status: "idle" }
  | { status: "ok"; message: string }
  | { status: "error"; message: string; errors?: Partial<Record<AddressField, string>> };

const kinds: readonly AddressKind[] = ["HOME", "SHIPPING"];

/** Enregistre l'adresse de domicile ou de livraison du client connecté. */
export async function saveAddress(kind: AddressKind, _prev: AddressFormState, form: FormData): Promise<AddressFormState> {
  if (!kinds.includes(kind)) return { status: "error", message: "unknown" };
  const session = await getSession();
  if (!session) return { status: "error", message: "expired" };
  const parsed = parseAddress(form);
  if (!parsed.ok) return { status: "error", message: "checkFields", errors: parsed.errors };
  await saveCustomerAddress(session.user.id, kind, parsed.address);
  revalidatePath("/[locale]/compte/profil", "page");
  return { status: "ok", message: "saved" };
}

/** Supprime l'adresse de livraison : les commandes partent alors au domicile. */
export async function removeShippingAddress(): Promise<AddressFormState> {
  const session = await getSession();
  if (!session) return { status: "error", message: "expired" };
  await deleteCustomerAddress(session.user.id, "SHIPPING");
  revalidatePath("/[locale]/compte/profil", "page");
  return { status: "ok", message: "shippingRemoved" };
}
