import Link from "next/link";
import { footerColumns } from "@/data/catalog";
import { LogoFull } from "./brand/Logo";

// Liens déjà en place ; les autres attendront leur page
const hrefs: Record<string, string> = {
  Contact: "/mentions-legales#contact",
  Livraison: "/cgv#livraison",
  Retours: "/cgv#retractation",
  Suivi: "/compte",
};

async function CurrentYear() {
  "use cache";
  return new Date().getFullYear();
}

export default function Footer() {
  return (
    <footer className="bg-deeper text-footer-ink">
      <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-8">
        <Link href="/" aria-label="Sneakly Shop, accueil" className="inline-block">
          <LogoFull onDark className="h-14 w-auto sm:h-16" />
        </Link>
      </div>
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 px-4 pt-8 pb-6 text-sm sm:px-8">
        {footerColumns.map((col) => (
          <div key={col.title} className="flex flex-col gap-2.5">
            <span className="font-bold text-white">{col.title}</span>
            {col.links.map((l) => (
              <Link key={l} href={hrefs[l] ?? "#"} className="text-footer-ink hover:text-white hover:underline">
                {l}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-3 border-t border-[#0D4040] px-4 pt-5 pb-9 text-xs sm:px-8">
        <span>© <CurrentYear /> Sneakly</span>
        <nav aria-label="Informations légales" className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/mentions-legales" className="text-footer-ink hover:text-white hover:underline">
            Mentions légales
          </Link>
          <Link href="/cgv" className="text-footer-ink hover:text-white hover:underline">
            CGV
          </Link>
          <Link href="/confidentialite" className="text-footer-ink hover:text-white hover:underline">
            Confidentialité et cookies
          </Link>
        </nav>
      </div>
    </footer>
  );
}
