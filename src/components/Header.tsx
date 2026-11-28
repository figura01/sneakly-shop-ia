import Link from "next/link";
import { navLinks } from "@/data/catalog";
import { BagIcon, MenuIcon, SearchIcon, UserIcon } from "./Icons";
import ThemeToggle from "./ThemeToggle";

const iconBtn = "flex h-11 w-11 cursor-pointer items-center justify-center text-ink";

export default function Header() {
  return (
    <header className="border-b border-line bg-bg">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3.5 sm:px-8">
        <button type="button" aria-label="Ouvrir le menu" className={iconBtn}>
          <MenuIcon />
        </button>
        <Link href="/" className="text-[30px] font-extrabold italic tracking-[-0.03em] text-ink">
          sneakly<span className="text-signal">.</span>
        </Link>
        <nav
          aria-label="Catégories"
          className="order-last flex basis-full flex-wrap gap-x-6 gap-y-1.5 text-base font-semibold md:order-none md:flex-[1_1_520px] md:basis-auto"
        >
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={l.active ? "page" : undefined}
              className={`link-hover text-ink ${l.active ? "border-b-[3px] border-teal pb-0.5" : ""}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex gap-1 md:ml-0">
          <ThemeToggle />
          <button type="button" aria-label="Rechercher" className={iconBtn}>
            <SearchIcon />
          </button>
          <Link href="/compte" aria-label="Mon compte" className={iconBtn}>
            <UserIcon />
          </Link>
          <Link href="/panier" aria-label="Panier" className={iconBtn}>
            <BagIcon />
          </Link>
        </div>
      </div>
    </header>
  );
}
