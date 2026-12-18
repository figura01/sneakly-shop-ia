import { getSession, isAdmin } from "@/server/auth";

// Arrivée après une connexion (e-mail, Google ou Facebook) sans page de retour demandée (?retour=…) :
// un administrateur va directement sur /admin, un client sur son compte (dans sa langue).
// Avec un ?retour= explicite, le formulaire renvoie directement vers cette page et ne passe pas ici.
export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const prefix = locale === "en" ? "/en" : "";
  const session = await getSession();
  const location = !session ? `${prefix}/connexion` : isAdmin(session.user) ? "/admin" : `${prefix}/compte`;
  // Adresse relative : correcte derrière le proxy (Caddy), quel que soit l'hôte vu par Node
  return new Response(null, { status: 307, headers: { Location: location, "Cache-Control": "no-store" } });
}
