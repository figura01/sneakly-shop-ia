import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import AdminNav from "@/components/admin/AdminNav";
import AdminSignOut from "@/components/admin/AdminSignOut";
import AdminThemeToggle from "@/components/admin/AdminThemeToggle";
import MobileNav from "@/components/admin/MobileNav";
import { requireAdmin } from "@/server/auth";
import { LogoFull, LogoMark } from "@/components/brand/Logo";
import RootDocument from "@/components/layout/RootDocument";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Administration · Sneakly", template: "%s · Admin Sneakly" },
  robots: { index: false, follow: false },
};

// Layout racine de l'administration (hors du système de langues, toujours en français).
// Back-office : composants shadcn/ui (src/components/admin/ui), couleurs dans globals.css (.admin-root).
//
// Accès : le proxy (src/proxy.ts) renvoie vers /connexion sans cookie de session ; ce layout n'affiche
// rien d'autre qu'un squelette tant que le rôle ADMIN n'est pas vérifié (un client connecté voit une 404,
// on ne signale pas l'existence de l'administration). CHAQUE page, Server Action et route API de /admin
// appelle aussi requireAdmin() : Next.js rend les pages en parallèle de leur layout, ce contrôle-ci
// ne les protégerait pas à lui seul.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootDocument lang="fr">
      <div className="admin-root min-h-screen bg-background text-foreground">
        <Suspense fallback={<div aria-busy="true" className="min-h-screen" />}>
          <AdminShell>{children}</AdminShell>
        </Suspense>
      </div>
    </RootDocument>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r bg-sidebar px-3 py-5 lg:flex">
        <Link href="/admin" aria-label="Sneakly Shop, administration" className="flex items-center gap-2 px-3 [--logo-fg:var(--foreground)]">
          <LogoFull className="h-9 w-auto" />
          <span className="text-sm font-semibold text-muted-foreground">Admin</span>
        </Link>
        <AdminNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur sm:px-6">
          <MobileNav />
          <Link href="/admin" aria-label="Sneakly Shop, administration" className="flex items-center gap-2 lg:hidden">
            <LogoMark className="h-8 w-auto" />
            <span className="font-semibold text-muted-foreground">Admin</span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{user.email}</span>
            <AdminThemeToggle />
            <AdminSignOut />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
