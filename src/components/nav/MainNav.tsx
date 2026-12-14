"use client";

import { useTranslations } from "next-intl";
import { navLinks } from "@/data/catalog";
import { Link } from "@/i18n/navigation";
import { useActiveNav } from "./useActiveNav";

// Catégories du header, sur grand écran uniquement (le tiroir MobileMenu prend le relais en dessous).
export default function MainNav() {
  const active = useActiveNav();
  return <NavLinks active={active} />;
}

export function NavLinks({ active }: { active?: string }) {
  const t = useTranslations("nav");
  return (
    <nav aria-label={t("label")} className="hidden h-full items-stretch gap-5 text-base font-semibold lg:flex xl:gap-7">
      {navLinks.map((l) => {
        const current = l.href === active;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current ? "page" : undefined}
            className={`flex items-center border-b-[3px] pt-[3px] text-ink transition-colors hover:border-teal hover:text-link ${
              current ? "border-teal" : "border-transparent"
            }`}
          >
            {t(l.key)}
          </Link>
        );
      })}
    </nav>
  );
}
