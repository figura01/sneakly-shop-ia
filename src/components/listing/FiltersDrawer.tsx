"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { CloseIcon, FilterIcon } from "../Icons";

// Panneau de filtres : colonne fixe sur grand écran, tiroir plein écran sur mobile.
// Les filtres eux-mêmes sont des liens rendus côté serveur ; ce composant ne fait qu'ouvrir et fermer.
export default function FiltersDrawer({
  activeCount,
  resultCount,
  toolbar,
  children,
}: {
  activeCount: number;
  resultCount: number;
  /** Affiché à droite du bouton « Filtrer » sous 1024 px (le tri). */
  toolbar?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations("listing");
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex items-center justify-between gap-3 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="filtres"
          className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-ink px-5 font-semibold text-ink"
        >
          <FilterIcon />
          {t("filter")}{activeCount > 0 && ` (${activeCount})`}
        </button>
        {toolbar}
      </div>
      <aside
        id="filtres"
        aria-label={t("filters")}
        className={`${open ? "fixed inset-0 z-50 flex flex-col bg-bg" : "hidden"} lg:static lg:z-auto lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:bg-transparent`}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
          <span className="text-xl font-bold">{t("filters")}</span>
          <button type="button" aria-label={t("closeFilters")} onClick={() => setOpen(false)} className="flex h-11 w-11 cursor-pointer items-center justify-center text-ink">
            <CloseIcon />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 lg:overflow-visible lg:px-0">{children}</div>
        <div className="border-t border-line p-4 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-12 w-full cursor-pointer rounded-full bg-teal font-bold text-white"
          >
            {t("showResults", { count: resultCount })}
          </button>
        </div>
      </aside>
    </>
  );
}
