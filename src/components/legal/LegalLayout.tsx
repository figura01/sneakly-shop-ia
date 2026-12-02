import Link from "next/link";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";

export const legalPages = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/cgv", label: "Conditions générales de vente" },
  { href: "/confidentialite", label: "Confidentialité et cookies" },
];

/** Date de la dernière révision des textes (à changer à chaque modification de fond). */
export const LEGAL_UPDATED = "2 décembre 2026";

/** Gabarit des pages légales : sommaire des trois pages à gauche, texte à droite. */
export default function LegalLayout({ current, title, children }: { current: string; title: string; children: React.ReactNode }) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto grid max-w-[1440px] gap-10 px-4 pt-8 pb-20 sm:px-8 lg:grid-cols-[240px_minmax(0,760px)]">
        <nav aria-label="Informations légales" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm lg:flex-col">
            {legalPages.map((p) => (
              <li key={p.href}>
                <Link
                  href={p.href}
                  aria-current={p.href === current ? "page" : undefined}
                  className={p.href === current ? "font-bold text-ink" : "link-hover text-muted"}
                >
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article className="legal-text">
          <h1>{title}</h1>
          <p className="legal-updated">Dernière mise à jour : {LEGAL_UPDATED}</p>
          <Suspense fallback={<div className="h-96 animate-pulse bg-surface" />}>{children}</Suspense>
        </article>
      </main>
      <Footer />
    </>
  );
}

/** Adresse sur plusieurs lignes (paramètres de la boutique). */
export function MultilineAddress({ value }: { value: string }) {
  return (
    <>
      {value.split("\n").map((line, i) => (
        <span key={i}>
          {i > 0 && <br />}
          {line}
        </span>
      ))}
    </>
  );
}
