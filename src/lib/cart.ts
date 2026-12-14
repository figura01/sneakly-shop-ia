import type { Currency, SizeSystem } from "./catalog";

// Ligne de panier : un article (SKU = coloris + taille) et sa quantité.
// Le panier vit dans le navigateur (store Zustand persistant, src/stores/cart.ts) ; prix, stock et
// libellés sont rafraîchis depuis la base à l'affichage (GET /api/panier) et seront revérifiés
// côté serveur au paiement.
export type CartLine = {
  sku: string;
  slug: string;
  name: string;
  colorway: string; // nom du coloris, ex. « Sable / Pétrole »
  colorwayCode: string; // pour revenir sur la fiche dans le bon coloris
  size: string;
  sizeSystem?: SizeSystem; // pour afficher la taille dans la langue du site (absent des paniers enregistrés avant)
  sizeLabel: string; // « Pointure 42.5 », « Taille M », « Taille unique » (voir formatSize), en français
  priceCents: number;
  currency: Currency;
  image: string | null; // public_id Cloudinary
  quantity: number;
  stock: number; // dernier stock connu ; 0 = épuisé ou retiré de la vente
};

/** Plafond par article, même si le stock est plus élevé. */
export const MAX_QUANTITY = 10;

export const maxQuantity = (stock: number) => Math.max(0, Math.min(stock, MAX_QUANTITY));

/** Ce que renvoie GET /api/panier pour chaque SKU encore en vente. */
export type CartItemInfo = {
  sku: string;
  slug: string;
  name: string;
  colorway: string;
  colorwayCode: string;
  size: string;
  sizeSystem: SizeSystem;
  sizeLabel: string;
  image: string | null;
  stock: number;
  priceCents: number | null; // null : pas de prix dans cette devise
  currency: Currency;
};

export const productHref = (line: Pick<CartLine, "slug" | "colorwayCode">) =>
  `/produit/${line.slug}?coloris=${encodeURIComponent(line.colorwayCode)}`;

/** Lignes commandables : en stock (les articles épuisés restent affichés, hors total). */
export const availableLines = (lines: CartLine[]) => lines.filter((l) => l.stock > 0);

export const subtotalCents = (lines: CartLine[]) =>
  availableLines(lines).reduce((sum, l) => sum + l.priceCents * l.quantity, 0);
