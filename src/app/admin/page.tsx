import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/server/auth";

// Accueil de l'administration : provisoire, le back-office (shadcn/ui) viendra ensuite.
export default function AdminPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[960px] flex-col gap-6 px-4 py-14 sm:px-8">
      <Suspense fallback={<div aria-busy="true" className="h-48 animate-pulse bg-surface" />}>
        <AdminHome />
      </Suspense>
    </main>
  );
}

// Tout le contenu réservé est rendu ici, après requireAdmin() : rien ne part dans la page statique.
async function AdminHome() {
  const { user } = await requireAdmin();
  return (
    <>
      <p className="m-0 text-sm font-bold tracking-[0.08em] text-link uppercase">Administration</p>
      <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">Back-office Sneakly</h1>
      <p className="m-0 max-w-[60ch] text-lg text-muted">
        Connecté en tant que {user.email}. Les tableaux des commandes, produits et factures arrivent bientôt ici.
      </p>
      <Link href="/" className="font-semibold text-link underline underline-offset-4">
        Retour au site
      </Link>
    </>
  );
}
