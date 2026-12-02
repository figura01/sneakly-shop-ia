import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Administration · Sneakly",
  robots: { index: false, follow: false },
};

// Accès : le proxy (src/proxy.ts) renvoie vers /connexion sans cookie de session, puis CHAQUE page,
// Server Action et route API de /admin appelle requireAdmin() (src/server/auth.ts).
// Pas de contrôle ici : Next.js rend les pages en parallèle de leur layout, il ne les protégerait pas.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
