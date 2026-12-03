import "server-only";
import type { AddressInput, AddressKind } from "@/lib/addresses";
import { isShippingCountry } from "@/lib/addresses";
import { prisma } from "./db";

const addressSelect = {
  kind: true,
  name: true,
  line1: true,
  line2: true,
  postalCode: true,
  city: true,
  country: true,
  phone: true,
  updatedAt: true,
} as const;

/** Adresses du client : domicile et livraison (null si non renseignées). */
export async function getCustomerAddresses(userId: string) {
  const rows = await prisma.customerAddress.findMany({ where: { userId }, select: addressSelect });
  return {
    home: rows.find((r) => r.kind === "HOME") ?? null,
    shipping: rows.find((r) => r.kind === "SHIPPING") ?? null,
  };
}

export type CustomerAddresses = Awaited<ReturnType<typeof getCustomerAddresses>>;
export type SavedAddress = NonNullable<CustomerAddresses["home"]>;

export async function saveCustomerAddress(userId: string, kind: AddressKind, address: AddressInput) {
  await prisma.customerAddress.upsert({
    where: { userId_kind: { userId, kind } },
    create: { userId, kind, ...address },
    update: address,
  });
}

export async function deleteCustomerAddress(userId: string, kind: AddressKind) {
  await prisma.customerAddress.deleteMany({ where: { userId, kind } });
}

/**
 * Adresse où livrer une commande : l'adresse de livraison si le client en a une, sinon son domicile.
 * Null si aucune n'est utilisable (le client la saisit alors au paiement).
 */
export function deliveryAddress(addresses: CustomerAddresses): (SavedAddress & { source: AddressKind }) | null {
  for (const a of [addresses.shipping, addresses.home]) {
    if (a && isShippingCountry(a.country)) return { ...a, source: a.kind };
  }
  return null;
}
