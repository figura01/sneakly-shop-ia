import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import CartButton from "./cart/CartButton";
import { UserIcon } from "./Icons";
import MainNav, { NavLinks } from "./nav/MainNav";
import { CurrencySwitcherFallback } from "./nav/CurrencySwitcher";
import CurrencySwitcherServer from "./nav/CurrencySwitcherServer";
import LanguageSwitcher, { LanguageSwitcherFallback } from "./nav/LanguageSwitcher";
import MobileMenu, { MobileMenuFallback } from "./nav/MobileMenu";
import SearchOverlay from "./search/SearchOverlay";
import ThemeToggle from "./ThemeToggle";
import Logo from "./brand/Logo";

const iconBtn = "flex h-11 w-11 cursor-pointer items-center justify-center text-ink";

// Une seule ligne à toutes les tailles, collée en haut de l'écran au défilement.
// < 1024 px : burger, logo, recherche, compte, panier (catégories, langue, devise et mode sombre dans le tiroir).
// ≥ 1024 px : logo, catégories, recherche, langue, devise, mode sombre, compte, panier.
export default function Header() {
  const t = useTranslations("header");
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-2 sm:px-6 lg:h-[72px] lg:gap-6 lg:px-8 xl:gap-10">
        <Suspense fallback={<MobileMenuFallback />}>
          <MobileMenu />
        </Suspense>
        <Link href="/" aria-label={t("home")} className="logo-on-page flex shrink-0 items-center">
          <Logo fullClassName="h-11 w-auto lg:h-12" markClassName="h-10 w-auto" />
        </Link>
        <Suspense fallback={<NavLinks />}>
          <MainNav />
        </Suspense>
        <div className="ml-auto flex items-center gap-1">
          <SearchOverlay />
          <div className="hidden items-center gap-1 lg:flex">
            <Suspense fallback={<LanguageSwitcherFallback />}>
              <LanguageSwitcher />
            </Suspense>
            <Suspense fallback={<CurrencySwitcherFallback />}>
              <CurrencySwitcherServer />
            </Suspense>
            <ThemeToggle />
          </div>
          <Link href="/compte" aria-label={t("account")} className={iconBtn}>
            <UserIcon />
          </Link>
          <CartButton className={iconBtn} />
        </div>
      </div>
    </header>
  );
}
