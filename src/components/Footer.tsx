import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { footerColumns } from "@/data/catalog";
import { Link } from "@/i18n/navigation";
import CurrencySwitcherServer from "./nav/CurrencySwitcherServer";
import LanguageSwitcher from "./nav/LanguageSwitcher";
import { LogoFull } from "./brand/Logo";

async function CurrentYear() {
  "use cache";
  return new Date().getFullYear();
}

export default function Footer() {
  const t = useTranslations("footer");
  return (
    <footer className="bg-deeper text-footer-ink">
      <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-8">
        <Link href="/" aria-label={t("home")} className="inline-block">
          <LogoFull onDark className="h-14 w-auto sm:h-16" />
        </Link>
      </div>
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 px-4 pt-8 pb-6 text-sm sm:px-8">
        {footerColumns.map((col) => (
          <div key={col.key} className="flex flex-col gap-2.5">
            <span className="font-bold text-white">{t(`columns.${col.key}`)}</span>
            {col.links.map((l) => (
              <Link key={l.key} href={l.href ?? "#"} className="text-footer-ink hover:text-white hover:underline">
                {t(`links.${l.key}`)}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-3 border-t border-[#0D4040] px-4 pt-5 pb-9 text-xs sm:px-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span>© <CurrentYear /> Sneakly</span>
          <Suspense fallback={null}>
            <LanguageSwitcher variant="footer" />
          </Suspense>
          <Suspense fallback={null}>
            <CurrencySwitcherServer variant="footer" />
          </Suspense>
        </div>
        <nav aria-label={t("legalNav")} className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/mentions-legales" className="text-footer-ink hover:text-white hover:underline">
            {t("legal")}
          </Link>
          <Link href="/cgv" className="text-footer-ink hover:text-white hover:underline">
            {t("terms")}
          </Link>
          <Link href="/confidentialite" className="text-footer-ink hover:text-white hover:underline">
            {t("privacy")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
