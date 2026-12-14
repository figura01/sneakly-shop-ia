"use client";

import { useLocale, useTranslations } from "next-intl";
import { catalogText } from "@/i18n/catalog-text";
import { Link } from "@/i18n/navigation";
import { type CartLine, maxQuantity, productHref } from "@/lib/cart";
import { LOW_STOCK } from "@/lib/catalog";
import { useCart } from "@/stores/cart";
import CloudinaryImage from "../CloudinaryImage";
import { MinusIcon, PlusIcon } from "../Icons";

type Props = {
  line: CartLine;
  notice?: string;
  /** Version tiroir : vignette plus petite */
  compact?: boolean;
  onNavigate?: () => void;
};

// Une ligne du panier : photo, nom, coloris, taille, quantité (bornée par le stock de la taille), prix.
export default function CartLineItem({ line, notice, compact, onNavigate }: Props) {
  const t = useTranslations("cart");
  const c = catalogText(useTranslations("catalog"), useLocale());
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const unavailable = line.stock === 0;
  const max = maxQuantity(line.stock);
  const href = productHref(line);
  const thumb = compact ? "w-24" : "w-28 sm:w-36";

  return (
    <li className="flex gap-4 border-b border-line py-5 first:pt-0">
      <Link
        href={href}
        onClick={onNavigate}
        tabIndex={-1}
        aria-hidden="true"
        className={`relative aspect-square shrink-0 overflow-hidden bg-surface ${thumb} ${unavailable ? "opacity-50" : ""}`}
      >
        {line.image && <CloudinaryImage src={line.image} alt="" fill sizes="144px" className="object-cover" />}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <Link href={href} onClick={onNavigate} className="link-hover text-lg leading-tight font-bold text-ink">
            {line.name}
          </Link>
          <span className="shrink-0 text-base font-bold">
            {unavailable ? "—" : c.price(line.priceCents * line.quantity, line.currency)}
          </span>
        </div>
        <span className="text-sm text-muted">{line.colorway}</span>
        <span className="text-sm text-muted">{line.sizeSystem ? c.size(line.sizeSystem, line.size) : line.sizeLabel}</span>
        {!unavailable && line.quantity > 1 && (
          <span className="text-sm text-muted">{t("unitPrice", { price: c.price(line.priceCents, line.currency) })}</span>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
          {unavailable ? (
            <span className="text-sm font-semibold text-[#B3261E] dark:text-[#FF8A80]">{t("unavailableSize")}</span>
          ) : (
            <div className="flex items-center border border-border" role="group" aria-label={t("quantityOf", { name: line.name })}>
              <button
                type="button"
                aria-label={t("removeOne")}
                disabled={line.quantity <= 1}
                onClick={() => setQuantity(line.sku, line.quantity - 1)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center text-ink disabled:cursor-not-allowed disabled:opacity-35"
              >
                <MinusIcon />
              </button>
              <output aria-live="polite" className="w-8 text-center text-base font-bold">
                {line.quantity}
              </output>
              <button
                type="button"
                aria-label={t("addOne")}
                disabled={line.quantity >= max}
                onClick={() => setQuantity(line.sku, line.quantity + 1)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center text-ink disabled:cursor-not-allowed disabled:opacity-35"
              >
                <PlusIcon />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => remove(line.sku)}
            className="cursor-pointer text-sm font-semibold text-ink underline underline-offset-4 hover:text-link"
          >
            {t("remove")}<span className="sr-only"> {line.name}</span>
          </button>
        </div>

        {notice ? (
          <p role="status" className="m-0 text-sm font-semibold text-[#8A5A00] dark:text-signal">
            {notice === "price" ? t("noticePrice") : notice.startsWith("stock:") ? t("noticeStock", { count: Number(notice.slice(6)) }) : notice}
          </p>
        ) : (
          !unavailable &&
          line.stock <= LOW_STOCK && (
            <p className="m-0 text-sm font-semibold text-[#8A5A00] dark:text-signal">{t("lowStock", { count: line.stock })}</p>
          )
        )}
      </div>
    </li>
  );
}
