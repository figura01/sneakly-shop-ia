"use client";

import Link from "next/link";
import { navLinks } from "@/data/catalog";
import { useActiveNav } from "./useActiveNav";

// Catégories du header, sur grand écran uniquement (le tiroir MobileMenu prend le relais en dessous).
export default function MainNav() {
  const active = useActiveNav();
  return <NavLinks active={active} />;
}

export function NavLinks({ active }: { active?: string }) {
  return (
    <nav aria-label="Catégories" className="hidden h-full items-stretch gap-5 text-base font-semibold lg:flex xl:gap-7">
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
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
