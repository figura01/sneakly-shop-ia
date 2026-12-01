"use client";

import Link from "next/link";
import { selectCount, useCart } from "@/stores/cart";
import { BagIcon } from "../Icons";

// Icône panier du header, avec le nombre d'articles (affiché une fois le panier relu du navigateur).
export default function CartButton({ className }: { className: string }) {
  const count = useCart(selectCount);
  const hydrated = useCart((s) => s.hydrated);
  const shown = hydrated && count > 0;
  return (
    <Link href="/panier" aria-label={shown ? `Panier, ${count} article${count > 1 ? "s" : ""}` : "Panier"} className={`relative ${className}`}>
      <BagIcon />
      {shown && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-signal px-1 text-xs font-bold text-[#002F2F]"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
