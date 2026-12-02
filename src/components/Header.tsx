import Link from "next/link";
import { Suspense } from "react";
import CartButton from "./cart/CartButton";
import { UserIcon } from "./Icons";
import MainNav, { NavLinks } from "./nav/MainNav";
import MobileMenu, { MobileMenuFallback } from "./nav/MobileMenu";
import ThemeToggle from "./ThemeToggle";

const iconBtn = "flex h-11 w-11 cursor-pointer items-center justify-center text-ink";

// Une seule ligne à toutes les tailles, collée en haut de l'écran au défilement.
// < 1024 px : burger, logo, compte, panier (catégories et mode sombre dans le tiroir).
// ≥ 1024 px : logo, catégories, mode sombre, compte, panier.
export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-2 sm:px-6 lg:h-[72px] lg:gap-10 lg:px-8">
        <Suspense fallback={<MobileMenuFallback />}>
          <MobileMenu />
        </Suspense>
        <Link href="/" className="text-[26px] font-extrabold italic tracking-[-0.03em] text-ink lg:text-[30px]">
          sneakly<span className="text-signal">.</span>
        </Link>
        <Suspense fallback={<NavLinks />}>
          <MainNav />
        </Suspense>
        <div className="ml-auto flex items-center gap-1">
          <div className="hidden lg:block">
            <ThemeToggle />
          </div>
          <Link href="/compte" aria-label="Mon compte" className={iconBtn}>
            <UserIcon />
          </Link>
          <CartButton className={iconBtn} />
        </div>
      </div>
    </header>
  );
}
