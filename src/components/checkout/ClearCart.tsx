"use client";

import { useEffect } from "react";
import { useCart } from "@/stores/cart";

// Vide le panier une fois la commande passée. Attend que le panier ait été relu depuis le
// localStorage : vidé avant, il serait aussitôt restauré par la relecture.
export default function ClearCart() {
  const hydrated = useCart((s) => s.hydrated);
  const clear = useCart((s) => s.clear);
  useEffect(() => {
    if (hydrated) clear();
  }, [hydrated, clear]);
  return null;
}
