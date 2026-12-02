// Ancienne adresse de retour de Stripe (sessions de paiement ouvertes avant le passage à la modale) :
// la confirmation s'affiche désormais dans une modale sur le catalogue, /running?paiement=cs_…
export function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id");
  const location = sessionId ? `/running?paiement=${encodeURIComponent(sessionId)}` : "/running";
  // Adresse relative : correcte derrière le proxy (Caddy), quel que soit l'hôte vu par Node
  return new Response(null, { status: 307, headers: { Location: location } });
}
