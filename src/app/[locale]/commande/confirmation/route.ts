// Ancienne adresse de retour de Stripe (sessions de paiement ouvertes avant le passage à la modale) :
// la confirmation s'affiche désormais dans une modale sur le catalogue, /running?paiement=cs_…
export async function GET(request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const prefix = locale === "en" ? "/en" : "";
  const sessionId = new URL(request.url).searchParams.get("session_id");
  const location = sessionId ? `${prefix}/running?paiement=${encodeURIComponent(sessionId)}` : `${prefix}/running`;
  // Adresse relative : correcte derrière le proxy (Caddy), quel que soit l'hôte vu par Node
  return new Response(null, { status: 307, headers: { Location: location } });
}
