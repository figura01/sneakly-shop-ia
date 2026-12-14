"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { selectCount, useCart } from "@/stores/cart";
import { BagIcon } from "../Icons";

// Icône panier du header, avec le nombre d'articles (affiché une fois le panier relu du navigateur).
export default function CartButton({ className }: { className: string }) {
  const t = useTranslations("cart");
  const count = useCart(selectCount);
  const hydrated = useCart((s) => s.hydrated);
  const shown = hydrated && count > 0;
  return (
    <Link href="/panier" aria-label={shown ? t("buttonCount", { count }) : t("title")} className={`relative ${className}`}>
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
