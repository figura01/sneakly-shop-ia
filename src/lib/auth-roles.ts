import { adminAc, userAc } from "better-auth/plugins/admin/access";

// ---------------------------------------------------------------------------
// Rôles des comptes (enum Role du schéma Prisma) et droits associés pour le plugin admin de Better Auth.
// Partagé entre le serveur (src/server/auth.ts) et le navigateur (src/lib/auth-client.ts).
// ---------------------------------------------------------------------------

export const ROLES = ["ADMIN", "CUSTOMER"] as const;
export type Role = (typeof ROLES)[number];

export const roles = {
  // Administration : gestion des comptes (lister, changer le rôle, suspendre…)
  ADMIN: adminAc,
  // Client : aucun droit d'administration
  CUSTOMER: userAc,
};
