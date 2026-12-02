import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "./db";

/** Paramètres de la boutique (ligne unique, créée par la migration « factures »). */
export async function getShopSettings() {
  const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
  if (!settings) throw new Error("Paramètres de la boutique absents : lancer les migrations (npm run db:deploy).");
  return settings;
}

export type ShopSettings = Awaited<ReturnType<typeof getShopSettings>>;

export const SETTINGS_TAG = "shop-settings";

/** Paramètres pour les pages publiques (mentions légales, CGV) : mis en cache, vidé à l'enregistrement. */
export async function getCachedShopSettings() {
  "use cache";
  cacheLife("hours");
  cacheTag(SETTINGS_TAG);
  return getShopSettings();
}
