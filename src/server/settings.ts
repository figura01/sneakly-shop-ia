import "server-only";
import { prisma } from "./db";

/** Paramètres de la boutique (ligne unique, créée par la migration « factures »). */
export async function getShopSettings() {
  const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
  if (!settings) throw new Error("Paramètres de la boutique absents : lancer les migrations (npm run db:deploy).");
  return settings;
}

export type ShopSettings = Awaited<ReturnType<typeof getShopSettings>>;
