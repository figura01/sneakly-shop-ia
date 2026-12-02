"use client";

import { FileText, LayoutDashboard, Package, ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/commandes", label: "Commandes", icon: ShoppingBag },
  { href: "/admin/produits", label: "Produits", icon: Package },
  { href: null, label: "Factures", icon: FileText },
] as const;

/** Menu de l'administration (barre latérale sur ordinateur, tiroir sur mobile). */
export default function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="flex flex-col gap-1">
      {items.map(({ href, label, icon: Icon, ...rest }) => {
        if (!href) {
          return (
            <span key={label} className="flex h-9 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground/70">
              <Icon className="size-4" aria-hidden="true" />
              {label}
              <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold">Bientôt</span>
            </span>
          );
        }
        const active = "exact" in rest ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent",
              active && "bg-accent font-semibold",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
      <Link
        href="/"
        className="mt-4 flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Store className="size-4" aria-hidden="true" />
        Voir la boutique
      </Link>
    </nav>
  );
}
