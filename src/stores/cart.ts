"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { type CartItemInfo, type CartLine, maxQuantity } from "@/lib/cart";

// Panier invité : vit dans le navigateur (localStorage), partagé par tous les onglets.
// Seules les lignes sont enregistrées ; l'ouverture du tiroir et les messages restent en mémoire.
//
// `skipHydration` : le serveur rend toujours un panier vide ; <CartProvider> relit le localStorage
// après le premier rendu, ce qui évite un écart d'hydratation React (compteur du header…).

export type AddResult =
  | { status: "added"; quantity: number; added: number } // added < demandé : complété jusqu'au stock
  | { status: "capped"; quantity: number } // le stock (ou le plafond) est déjà atteint
  | { status: "out" };

type CartState = {
  lines: CartLine[];
  /** Messages à afficher sous une ligne après une vérification : « stock:3 » (quantité ramenée à 3) ou « price »
   *  (prix modifié), traduits à l'affichage (CartLineItem). */
  notices: Record<string, string>;
  hydrated: boolean;
  drawerOpen: boolean;
  lastAddedSku: string | null;

  add: (line: CartLine) => AddResult;
  setQuantity: (sku: string, quantity: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
  /** Applique l'état serveur (GET /api/panier) : prix, stock et libellés, quantités ramenées au stock. */
  reconcile: (items: CartItemInfo[]) => void;
  openDrawer: (lastAddedSku?: string | null) => void;
  closeDrawer: () => void;
};

const STORAGE_KEY = "sneakly-cart";

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      notices: {},
      hydrated: false,
      drawerOpen: false,
      lastAddedSku: null,

      add(line) {
        const max = maxQuantity(line.stock);
        if (max === 0) return { status: "out" };
        const existing = get().lines.find((l) => l.sku === line.sku);
        const current = existing?.quantity ?? 0;
        if (current >= max) return { status: "capped", quantity: current };
        const quantity = Math.min(current + line.quantity, max);
        set((s) => ({
          lines: existing
            ? s.lines.map((l) => (l.sku === line.sku ? { ...line, quantity } : l))
            : [...s.lines, { ...line, quantity }],
          notices: withoutKey(s.notices, line.sku),
        }));
        return { status: "added", quantity, added: quantity - current };
      },

      setQuantity(sku, quantity) {
        set((s) => ({
          lines: s.lines.map((l) =>
            l.sku === sku ? { ...l, quantity: Math.max(1, Math.min(Math.round(quantity), maxQuantity(l.stock) || 1)) } : l,
          ),
          notices: withoutKey(s.notices, sku),
        }));
      },

      remove(sku) {
        set((s) => ({ lines: s.lines.filter((l) => l.sku !== sku), notices: withoutKey(s.notices, sku) }));
      },

      clear: () => set({ lines: [], notices: {} }),

      reconcile(items) {
        const bySku = new Map(items.map((i) => [i.sku, i]));
        const notices = { ...get().notices };
        let changed = false;
        const lines = get().lines.map((line) => {
          const info = bySku.get(line.sku);
          // Article retiré de la vente (ou sans prix dans la devise) : stock 0, affiché comme indisponible
          if (!info || info.priceCents == null) {
            if (line.stock === 0) return line;
            changed = true;
            return { ...line, stock: 0 };
          }
          const max = maxQuantity(info.stock);
          const quantity = max > 0 && line.quantity > max ? max : line.quantity;
          if (quantity < line.quantity) {
            notices[line.sku] = `stock:${info.stock}`;
          } else if (info.priceCents !== line.priceCents && info.currency === line.currency) {
            notices[line.sku] = "price";
          }
          const next: CartLine = {
            ...line,
            slug: info.slug,
            name: info.name,
            colorway: info.colorway,
            colorwayCode: info.colorwayCode,
            size: info.size,
            sizeSystem: info.sizeSystem,
            sizeLabel: info.sizeLabel,
            image: info.image,
            stock: info.stock,
            priceCents: info.priceCents,
            currency: info.currency,
            quantity,
          };
          if (sameLine(line, next)) return line;
          changed = true;
          return next;
        });
        if (changed) set({ lines, notices });
      },

      openDrawer: (lastAddedSku = null) => set({ drawerOpen: true, lastAddedSku }),
      closeDrawer: () => set({ drawerOpen: false }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ lines: s.lines }),
      skipHydration: true,
      onRehydrateStorage: () => () => useCart.setState({ hydrated: true }),
    },
  ),
);

function withoutKey(record: Record<string, string>, key: string) {
  if (!(key in record)) return record;
  const { [key]: _removed, ...rest } = record;
  void _removed;
  return rest;
}

function sameLine(a: CartLine, b: CartLine) {
  return (Object.keys(a) as (keyof CartLine)[]).every((k) => a[k] === b[k]);
}

/** Nombre d'articles (somme des quantités), hors articles indisponibles. */
export const selectCount = (s: CartState) => s.lines.reduce((n, l) => n + (l.stock > 0 ? l.quantity : 0), 0);

export const STORAGE_KEY_CART = STORAGE_KEY;
