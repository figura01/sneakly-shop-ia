import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Pages réservées aux comptes : sans cookie de session, redirection immédiate vers /connexion.
// Simple contrôle de présence du cookie (rapide, sans base) : la session et le rôle sont vérifiés
// pour de vrai dans les pages elles-mêmes (src/app/compte, src/app/admin).
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const url = new URL("/connexion", request.url);
  url.searchParams.set("retour", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/compte/:path*", "/admin/:path*"],
};
