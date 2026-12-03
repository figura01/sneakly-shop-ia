"use server";

import { revalidatePath } from "next/cache";
import { parseAddress, type AddressField, type AddressKind } from "@/lib/addresses";
import { deleteCustomerAddress, saveCustomerAddress } from "@/server/addresses";
import { getSession } from "@/server/auth";

export type AddressFormState =
  | { status: "idle" }
  | { status: "ok"; message: string }
  | { status: "error"; message: string; errors?: Partial<Record<AddressField, string>> };

const kinds: readonly AddressKind[] = ["HOME", "SHIPPING"];

/** Enregistre l'adresse de domicile ou de livraison du client connecté. */
export async function saveAddress(kind: AddressKind, _prev: AddressFormState, form: FormData): Promise<AddressFormState> {
  if (!kinds.includes(kind)) return { status: "error", message: "Adresse inconnue." };
  const session = await getSession();
  if (!session) return { status: "error", message: "Votre session a expiré : reconnectez-vous." };
  const parsed = parseAddress(form);
  if (!parsed.ok) return { status: "error", message: "Vérifiez les champs en rouge.", errors: parsed.errors };
  await saveCustomerAddress(session.user.id, kind, parsed.address);
  revalidatePath("/compte/profil");
  return { status: "ok", message: "Adresse enregistrée." };
}

/** Supprime l'adresse de livraison : les commandes partent alors au domicile. */
export async function removeShippingAddress(): Promise<AddressFormState> {
  const session = await getSession();
  if (!session) return { status: "error", message: "Votre session a expiré : reconnectez-vous." };
  await deleteCustomerAddress(session.user.id, "SHIPPING");
  revalidatePath("/compte/profil");
  return { status: "ok", message: "Adresse de livraison supprimée : vos commandes seront livrées à votre domicile." };
}
