"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

// Bascule FR / EN : même page, mêmes paramètres (filtres, recherche), dans l'autre langue.
// variant « compact » : header ; « row » : tiroir mobile et pied de page.
export default function LanguageSwitcher({ variant = "compact", className = "" }: { variant?: "compact" | "row" | "footer"; className?: string }) {
  const t = useTranslations("language");
  const locale = useLocale();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const href = search ? `${pathname}?${search}` : pathname;

  if (variant === "compact") {
    const other = locale === "fr" ? "en" : "fr";
    return (
      <Link
        href={href}
        locale={other}
        scroll={false}
        hrefLang={other}
        lang={other}
        aria-label={t(`switch.${other}`)}
        title={t(`switch.${other}`)}
        className={`flex h-11 min-w-11 items-center justify-center rounded-full border border-border px-2 text-sm font-bold text-ink uppercase transition-colors hover:bg-surface ${className}`}
      >
        {other}
      </Link>
    );
  }

  const linkClass =
    variant === "footer"
      ? (active: boolean) => (active ? "font-bold text-white" : "text-footer-ink hover:text-white hover:underline")
      : (active: boolean) => (active ? "font-bold text-link" : "text-ink hover:text-link");

  return (
    <nav aria-label={t("label")} className={`flex items-center gap-1 ${className}`}>
      {routing.locales.map((l, i) => (
        <span key={l} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden="true">·</span>}
          {l === locale ? (
            <span aria-current="true" className={linkClass(true)}>
              {t(`name.${l}`)}
            </span>
          ) : (
            <Link href={href} locale={l} scroll={false} hrefLang={l} lang={l} className={linkClass(false)}>
              {t(`name.${l}`)}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

/** Rendu avant lecture de l'URL (Suspense) : même encombrement que la version compacte. */
export function LanguageSwitcherFallback() {
  return <span aria-hidden="true" className="h-11 w-11" />;
}
