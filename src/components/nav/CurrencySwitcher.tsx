"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Currency } from "@/lib/catalog";
import { CURRENCIES, currencySymbol, isCurrency } from "@/lib/currency";
import { setCurrency, useCurrency } from "@/stores/currency";

// Choix de la devise : écrit le cookie puis relance le rendu serveur de la page (mêmes URL, autres prix).
// variant « compact » : liste déroulante du header ; « row » : tiroir mobile ; « footer » : pied de page.
export default function CurrencySwitcher({
  variant = "compact",
  initial,
  className = "",
}: {
  variant?: "compact" | "row" | "footer";
  /** Devise lue par le serveur, pour un premier rendu identique. */
  initial?: Currency;
  className?: string;
}) {
  const t = useTranslations("currency");
  const current = useCurrency(initial);
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const choose = (next: Currency) => {
    if (next === current) return;
    setCurrency(next);
    startTransition(() => router.refresh());
  };

  if (variant === "compact") {
    return (
      <label className={`relative flex h-11 items-center ${className}`} title={t("label")}>
        <span className="sr-only">{t("label")}</span>
        <select
          value={current}
          onChange={(e) => isCurrency(e.target.value) && choose(e.target.value)}
          aria-busy={pending}
          className="h-11 cursor-pointer appearance-none rounded-full border border-border bg-transparent pr-7 pl-3 text-sm font-bold text-ink transition-colors hover:bg-surface"
        >
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c === "CHF" ? c : `${currencySymbol[c]} ${c}`}
            </option>
          ))}
        </select>
        <svg aria-hidden="true" viewBox="0 0 12 12" className="pointer-events-none absolute right-2.5 h-3 w-3 text-ink">
          <path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </label>
    );
  }

  const itemClass =
    variant === "footer"
      ? (active: boolean) => (active ? "font-bold text-white" : "cursor-pointer text-footer-ink hover:text-white hover:underline")
      : (active: boolean) => (active ? "font-bold text-link" : "cursor-pointer text-ink hover:text-link");

  return (
    <div role="group" aria-label={t("label")} aria-busy={pending} className={`flex flex-wrap items-center gap-1 ${className}`}>
      {CURRENCIES.map((c, i) => (
        <span key={c} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden="true">·</span>}
          <button
            type="button"
            onClick={() => choose(c)}
            aria-pressed={c === current}
            title={t(`name.${c}`)}
            className={`bg-transparent p-0 text-inherit ${itemClass(c === current)}`}
          >
            {c === "CHF" ? c : `${currencySymbol[c]} ${c}`}
          </button>
        </span>
      ))}
    </div>
  );
}

/** Rendu avant lecture du cookie (Suspense) : même encombrement que la liste compacte. */
export function CurrencySwitcherFallback() {
  return <span aria-hidden="true" className="h-11 w-[84px]" />;
}
