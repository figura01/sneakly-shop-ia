"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "./Icons";

type Theme = "light" | "dark";

// Le thème vit sur <html data-theme>, posé avant l'hydratation par le script du layout.
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
};
const getTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const getServerTheme = (): Theme | null => null;

// variant « row » : ligne pleine largeur avec libellé, pour le tiroir menu mobile.
export default function ThemeToggle({ variant = "icon" }: { variant?: "icon" | "row" }) {
  const t = useTranslations("theme");
  const theme = useSyncExternalStore<Theme | null>(subscribe, getTheme, getServerTheme);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  };

  const label = theme === "dark" ? t("toLight") : t("toDark");

  if (variant === "row") {
    return (
      <button
        type="button"
        onClick={toggle}
        className="flex min-h-12 w-full cursor-pointer items-center gap-3 text-left font-semibold text-ink hover:text-link"
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        {theme === "dark" ? t("light") : t("dark")}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border text-ink transition-colors hover:bg-surface"
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
