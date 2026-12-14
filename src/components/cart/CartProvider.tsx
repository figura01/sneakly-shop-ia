"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { STORAGE_KEY_CART, useCart } from "@/stores/cart";
import { useCurrency } from "@/stores/currency";
import CartDrawer from "./CartDrawer";
import { useCartCheck } from "./useCartCheck";

// Fournit TanStack Query (données client : vérification du panier…) et branche le panier sur le
// localStorage après le premier rendu. Le tiroir panier est monté une seule fois pour tout le site.
export default function CartProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }),
  );

  useEffect(() => {
    void useCart.persist.rehydrate();
    // Panier modifié dans un autre onglet : on relit le localStorage
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_CART) void useCart.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <CartDrawer />
      <CartCurrencySync />
    </QueryClientProvider>
  );
}

// Devise changée (ou panier rempli dans une autre devise) : les prix du panier sont relus dans la
// devise choisie, sans attendre l'ouverture du tiroir, pour ne jamais mélanger deux devises.
function CartCurrencySync() {
  const currency = useCurrency();
  const mismatch = useCart((s) => s.lines.some((l) => l.currency !== currency));
  useCartCheck({ enabled: mismatch });
  return null;
}
