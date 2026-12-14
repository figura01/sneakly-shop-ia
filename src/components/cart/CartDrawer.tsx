"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";
import { subtotalCents } from "@/lib/cart";
import { DEFAULT_CURRENCY, formatPrice } from "@/lib/catalog";
import { selectCount, useCart } from "@/stores/cart";
import { CheckIcon, CloseIcon } from "../Icons";
import CartLineItem from "./CartLineItem";
import { useCartCheck } from "./useCartCheck";

// Tiroir panier (à droite), ouvert après « Ajouter au panier ».
// <dialog> modal : focus piégé, fond inerte, Échap pour fermer, sans dépendance.
// Le reste du site étant inerte pendant l'ouverture, seuls les liens du tiroir naviguent : ils le referment.
export default function CartDrawer() {
  const t = useTranslations("cart");
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const open = useCart((s) => s.drawerOpen);
  const close = useCart((s) => s.closeDrawer);
  const lines = useCart((s) => s.lines);
  const notices = useCart((s) => s.notices);
  const lastAddedSku = useCart((s) => s.lastAddedSku);
  const count = useCart(selectCount);
  useCartCheck({ enabled: open });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    // Page masquée par une navigation (Next.js garde les pages quittées, cachées, pour le retour arrière) :
    // une <dialog> modale restée ouverte y deviendrait un calque invisible qui bloque tout le site.
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  const added = lastAddedSku ? lines.find((l) => l.sku === lastAddedSku) : undefined;
  const currency = lines[0]?.currency ?? DEFAULT_CURRENCY;

  return (
    <dialog
      ref={ref}
      aria-labelledby="cart-drawer-title"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close(); // clic sur le fond
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[460px] bg-bg p-0 text-ink shadow-2xl backdrop:bg-[#001f1f]/60"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 id="cart-drawer-title" className="m-0 text-2xl font-extrabold">
            {t("title")}{count > 0 && <span className="font-semibold text-muted"> ({count})</span>}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label={t("close")}
            className="flex h-11 w-11 cursor-pointer items-center justify-center text-ink"
          >
            <CloseIcon size={22} />
          </button>
        </div>

        {added && (
          <p role="status" className="m-0 flex items-center gap-2 bg-surface px-6 py-3 font-semibold">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal text-white">
              <CheckIcon />
            </span>
            {t("added")}
          </p>
        )}

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-start gap-4 px-6 py-8">
            <p className="m-0 text-lg">{t("emptyShort")}</p>
            <Link href="/running" onClick={close} className="rounded-full bg-ink px-6 py-3 font-bold text-bg">
              {t("viewShoes")}
            </Link>
          </div>
        ) : (
          <>
            <ul className="m-0 flex-1 list-none overflow-y-auto px-6 py-5">
              {/* Dernier article ajouté en premier */}
              {[...lines]
                .sort((a, b) => Number(b.sku === lastAddedSku) - Number(a.sku === lastAddedSku))
                .map((line) => (
                  <CartLineItem key={line.sku} line={line} notice={notices[line.sku]} compact onNavigate={close} />
                ))}
            </ul>
            <div className="flex flex-col gap-3 border-t border-line px-6 py-5">
              <p className="m-0 flex justify-between text-lg font-bold">
                <span>{t("subtotal")}</span>
                <span>{formatPrice(subtotalCents(lines), currency, { locale })}</span>
              </p>
              <p className="m-0 text-sm text-muted">{t("shippingNext")}</p>
              <Link
                href="/panier"
                onClick={close}
                className="flex h-14 items-center justify-center rounded-full bg-signal text-lg font-bold text-[#002F2F] transition-opacity hover:opacity-90"
              >
                {t("viewCart")}
              </Link>
              <button
                type="button"
                onClick={close}
                className="h-12 cursor-pointer rounded-full border border-ink font-bold text-ink transition-colors hover:bg-surface"
              >
                {t("continue")}
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
