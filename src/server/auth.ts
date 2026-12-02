import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { roles } from "@/lib/auth-roles";
import { prisma } from "./db";

// ---------------------------------------------------------------------------
// Comptes clients avec Better Auth (https://www.better-auth.com)
//
// - Connexion par e-mail + mot de passe, Google et Facebook. Google et Facebook ne s'affichent que si
//   leurs identifiants sont renseignés (GOOGLE_CLIENT_ID… dans .env).
// - Rôle ADMIN ou CUSTOMER (plugin admin) : tout nouveau compte est CUSTOMER ; un compte devient
//   ADMIN avec `npm run admin:promote -- <e-mail>` (voir scripts/promote-admin.ts).
// - Sessions en base (table session), cookie httpOnly valable 30 jours, prolongé à chaque visite.
// - Un compte Google / Facebook n'est rattaché automatiquement à un compte e-mail existant que si
//   l'adresse de ce compte a été vérifiée (protège contre la prise de compte par une adresse usurpée).
// ---------------------------------------------------------------------------

/** Fournisseurs de connexion configurés (les boutons des autres ne sont pas affichés). */
export type SocialProvider = "google" | "facebook";

const socialProviders: BetterAuthOptions["socialProviders"] = {};
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    prompt: "select_account",
  };
}
if (process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET) {
  socialProviders.facebook = {
    clientId: process.env.FACEBOOK_CLIENT_ID,
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
  };
}

export const enabledSocialProviders = Object.keys(socialProviders) as SocialProvider[];

export const auth = betterAuth({
  appName: "Sneakly",
  // Adresse publique du site : retours Google / Facebook et protection CSRF (origine des requêtes)
  baseURL: process.env.SITE_URL || process.env.BETTER_AUTH_URL || undefined,
  // Clé des sessions, obligatoire en production. Pendant `next build` (image Docker, CI), aucune
  // requête n'est servie : une valeur provisoire évite l'erreur « secret manquant » au chargement.
  secret:
    process.env.BETTER_AUTH_SECRET ||
    (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD ? "build-only-placeholder-never-used-for-requests" : undefined),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // Pas encore d'envoi d'e-mails depuis le site : la vérification d'adresse viendra avec eux
    requireEmailVerification: false,
  },
  socialProviders,
  account: {
    accountLinking: { enabled: true, trustedProviders: ["google"] },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 jours
    updateAge: 60 * 60 * 24, // prolongée au plus une fois par jour
  },
  advanced: {
    // Derrière Caddy : l'adresse IP du client (limitation des tentatives) est dans X-Forwarded-For
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
  },
  // Erreur pendant une connexion Google / Facebook : retour sur la page de connexion (?error=…)
  onAPIError: { errorURL: "/connexion" },
  plugins: [
    admin({ roles, defaultRole: "CUSTOMER", adminRoles: ["ADMIN"] }),
    // Toujours en dernier : pose les cookies quand l'API est appelée depuis une Server Action
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;

/** Session de la requête en cours (une seule lecture en base par rendu). */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export function isAdmin(user: { role?: string | null } | null | undefined) {
  return user?.role === "ADMIN";
}

/**
 * À appeler en tête de chaque page, Server Action et route API de l'administration : renvoie la
 * session d'un administrateur, sinon redirige vers /connexion (pas connecté) ou affiche une 404
 * (client connecté : on ne signale pas l'existence de l'administration).
 *
 * Un contrôle dans app/admin/layout.tsx ne suffirait pas : Next.js rend la page en parallèle de son
 * layout, le contenu d'une page partirait donc même si le layout refuse l'accès.
 */
export async function requireAdmin(retour = "/admin") {
  const session = await getSession();
  if (!session) redirect(`/connexion?retour=${encodeURIComponent(retour)}`);
  if (!isAdmin(session.user)) notFound();
  return session;
}
