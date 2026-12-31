import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

// Pages réservées aux comptes (dans les deux langues) et administration
const PRIVATE = /^(?:\/en)?\/compte(?:\/|$)|^\/admin(?:\/|$)/;

// 1. Pages réservées : sans cookie de session, redirection immédiate vers /connexion (dans la langue
//    de la page). Simple contrôle de présence du cookie (rapide, sans base) : la session et le rôle sont
//    vérifiés pour de vrai dans les pages elles-mêmes (src/app/[locale]/compte, src/app/admin).
// 2. Langue : /en/... en anglais, le reste en français (réécrit vers /fr/... en interne), voir src/i18n.
//    L'administration reste en français et hors du système de langues.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PRIVATE.test(pathname) && !getSessionCookie(request)) {
    const url = new URL(pathname.startsWith("/en/") ? "/en/connexion" : "/connexion", request.url);
    url.searchParams.set("retour", pathname + search);
    return NextResponse.redirect(url);
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return NextResponse.next();
  return intl(request);
}

export const config = {
  // Tout sauf l'API, les fichiers internes de Next.js et les fichiers statiques (avec une extension).
  // Les fichiers de métadonnées sans extension (sitemap, robots…) sont aussi exclus.
  matcher: [
    "/((?!api|_next|_vercel|.*\\..*|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest).*)",
    // Liens de suivi des e-mails : leur jeton contient un point, la règle ci-dessus les prendrait pour des fichiers
    "/suivi/:path*",
    "/en/suivi/:path*",
  ],
};
