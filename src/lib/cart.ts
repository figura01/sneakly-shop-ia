import type { Currency } from "./catalog";

// Ligne de panier : ce que la fiche produit transmet au panier quand on clique « Ajouter au panier ».
// Le store Zustand (étape 4 de la feuille de route) partira de ce type ; le stock et le prix
// seront revérifiés côté serveur au paiement.
export type CartLine = {
  sku: string;
  slug: string;
  name: string;
  colorway: string; // nom du coloris, ex. « Sable / Pétrole »
  size: string;
  priceCents: number;
  currency: Currency;
  image: string | null; // public_id Cloudinary
  quantity: number;
};
