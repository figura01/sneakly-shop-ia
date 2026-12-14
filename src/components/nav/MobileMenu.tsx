"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navLinks } from "@/data/catalog";
import { authClient } from "@/lib/auth-client";
import { selectCount, useCart } from "@/stores/cart";
import { BagIcon, ChevronRightIcon, MenuIcon, MorphMenuIcon, SearchIcon, UserIcon } from "../Icons";
import ThemeToggle from "../ThemeToggle";
import { useActiveNav } from "./useActiveNav";
import Logo from "../brand/Logo";

const burger = "flex h-11 w-11 cursor-pointer items-center justify-center text-ink lg:hidden";

// Bouton burger + tiroir de navigation (à gauche), sous 1024 px.
// <dialog> modal comme le tiroir panier : focus piégé, fond inerte, Échap pour fermer.
export default function MobileMenu() {
  const ref = useRef<HTMLDialogElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const active = useActiveNav();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const { data: session, isPending } = authClient.useSession();
  const count = useCart(selectCount);
  const hydrated = useCart((s) => s.hydrated);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // Le tiroir commence à la hauteur du header (sous la barre promo s'il y en a une) : son bouton et son
      // logo se superposent exactement à ceux du header, et le burger se change en croix sur place.
      const top = Math.max(0, burgerRef.current?.closest("header")?.getBoundingClientRect().top ?? 0);
      dialog.style.setProperty("--drawer-top", `${top}px`);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
    // Page masquée par une navigation (Next.js garde les pages quittées, cachées, pour le retour arrière) :
    // une <dialog> modale restée ouverte y deviendrait un calque invisible qui bloque tout le site.
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  // Referme le tiroir après une navigation (y compris retour arrière)
  const [lastUrl, setLastUrl] = useState(`${pathname}?${search}`);
  if (lastUrl !== `${pathname}?${search}`) {
    setLastUrl(`${pathname}?${search}`);
    setOpen(false);
  }

  const close = () => setOpen(false);
  const user = session?.user as { name?: string; role?: string } | undefined;
  const row = "flex min-h-12 items-center gap-3 font-semibold text-ink hover:text-link";

  return (
    <>
      <button ref={burgerRef} type="button" aria-label="Ouvrir le menu" aria-haspopup="dialog" onClick={() => setOpen(true)} className={burger}>
        <MenuIcon />
      </button>
      <dialog
        ref={ref}
        aria-label="Menu"
        onClose={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // clic sur le fond
        }}
        className="mobile-drawer fixed top-(--drawer-top,0px) right-auto bottom-0 left-0 m-0 h-auto max-h-none w-[88vw] max-w-[400px] bg-bg p-0 text-ink shadow-2xl backdrop:bg-[#001f1f]/60"
      >
        <div className="flex h-full flex-col">
          {/* Même hauteur et mêmes positions que le header : le burger se change en croix sur place, le logo ne bouge pas. */}
          <div className="flex h-16 shrink-0 items-center gap-2 border-b border-line px-2 sm:px-6">
            <button type="button" onClick={close} aria-label="Fermer le menu" className="flex h-11 w-11 cursor-pointer items-center justify-center text-ink">
              <MorphMenuIcon />
            </button>
            <Link href="/" onClick={close} aria-label="Sneakly Shop, accueil" className="logo-on-page flex shrink-0 items-center">
              <Logo fullClassName="h-11 w-auto" markClassName="h-10 w-auto" />
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto">
            {/* Formulaire GET vers /recherche : le tiroir se referme tout seul au changement d'URL */}
            <Form action="/recherche" role="search" className="relative mx-5 mt-4">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
                <SearchIcon size={20} />
              </span>
              <input
                type="search"
                name="q"
                required
                minLength={2}
                maxLength={80}
                enterKeyHint="search"
                autoComplete="off"
                placeholder="Rechercher un produit"
                aria-label="Rechercher un produit"
                className="h-12 w-full rounded-full border border-border bg-chip pr-4 pl-11 font-semibold text-ink placeholder:font-normal placeholder:text-muted focus:border-teal focus:outline-none"
              />
            </Form>
            <nav aria-label="Catégories" className="px-5 py-3">
              <ul className="m-0 list-none p-0">
                {navLinks.map((l) => {
                  const current = l.href === active;
                  return (
                    <li key={l.href} className="border-b border-line last:border-b-0">
                      <Link
                        href={l.href}
                        onClick={close}
                        aria-current={current ? "page" : undefined}
                        className={`flex min-h-14 items-center justify-between text-[22px] font-bold tracking-[-0.01em] ${
                          current ? "text-link" : "text-ink"
                        }`}
                      >
                        <span className={current ? "border-b-[3px] border-teal" : ""}>{l.label}</span>
                        <ChevronRightIcon />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="mx-5 flex flex-col border-t-2 border-ink py-3">
              {isPending ? (
                <span className={`${row} text-muted`}>
                  <UserIcon /> Mon compte
                </span>
              ) : user ? (
                <>
                  <Link href="/compte" onClick={close} className={row}>
                    <UserIcon />
                    <span>
                      Mon compte
                      {user.name && <span className="block text-sm font-normal text-muted">{user.name}</span>}
                    </span>
                  </Link>
                  {user.role === "ADMIN" && (
                    <Link href="/admin" onClick={close} className={`${row} pl-[34px]`}>
                      Back-office
                    </Link>
                  )}
                </>
              ) : (
                <Link href="/connexion" onClick={close} className={row}>
                  <UserIcon /> Se connecter
                </Link>
              )}
              <Link href="/panier" onClick={close} className={row}>
                <BagIcon />
                Panier{hydrated && count > 0 && <span className="text-muted"> ({count})</span>}
              </Link>
              <ThemeToggle variant="row" />
            </div>
          </div>

          {!isPending && !user && (
            <div className="bg-deep px-5 py-5 text-white">
              <p className="m-0 font-bold">Livraison offerte et retours gratuits pour les membres</p>
              <Link
                href="/inscription"
                onClick={close}
                className="mt-3 inline-flex h-12 items-center rounded-full bg-signal px-6 font-bold text-[#002F2F] hover:opacity-90"
              >
                Devenir membre
              </Link>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

// Rendu avant lecture de l'URL (Suspense) : même bouton, tiroir pas encore disponible.
export function MobileMenuFallback() {
  return (
    <button type="button" aria-label="Ouvrir le menu" className={burger}>
      <MenuIcon />
    </button>
  );
}
