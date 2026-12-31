import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { PrismaClient } from "../src/generated/prisma/client";

// ---------------------------------------------------------------------------
// Compte administrateur créé par le seed (connexion e-mail + mot de passe sur /connexion)
//
// - ADMIN_EMAIL et ADMIN_PASSWORD renseignés : ce compte-là (à utiliser en production).
// - Sinon, hors production uniquement : compte de développement admin@admin.com / admin1234.
// - En production (NODE_ENV=production, image Docker « migrate » comprise) sans ces variables :
//   rien n'est créé. Un mot de passe connu de tous ne doit jamais exister sur le site public.
//
// Rejouable : un compte déjà ADMIN n'est jamais modifié. Un compte client existant à cette adresse reçoit le
// rôle ADMIN ; si son adresse n'a pas été vérifiée, n'importe qui a pu l'ouvrir : on en reprend d'abord le
// contrôle (mot de passe remplacé par ADMIN_PASSWORD, sessions fermées, connexions Google / Facebook retirées).
// ---------------------------------------------------------------------------

const DEV_ADMIN = { email: "admin@admin.com", password: "admin1234", name: "Admin Sneakly" };

/** Donne le rôle ADMIN à un compte dont l'adresse n'est pas vérifiée, en évinçant qui l'aurait ouvert avant. */
export async function takeOverAsAdmin(prisma: PrismaClient, userId: string, password: string) {
  const hash = await hashPassword(password);
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { userId } }),
    prisma.account.deleteMany({ where: { userId } }),
    prisma.account.create({ data: { id: randomUUID(), providerId: "credential", accountId: userId, userId, password: hash } }),
    prisma.user.update({ where: { id: userId }, data: { role: "ADMIN", emailVerified: true } }),
  ]);
}

export async function seedAdmin(prisma: PrismaClient) {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD;
  let admin: { email: string; password: string; name: string };
  if (envEmail && envPassword) {
    // Pas d'erreur bloquante : le seed tourne avant le démarrage du site, qui doit démarrer quand même
    if (envPassword.length < 8) {
      console.error("Seed : ADMIN_PASSWORD trop court (8 caractères minimum), compte admin non créé.");
      return;
    }
    admin = { email: envEmail, password: envPassword, name: process.env.ADMIN_NAME?.trim() || "Administrateur" };
  } else if (process.env.NODE_ENV !== "production") {
    admin = DEV_ADMIN;
  } else {
    console.log("Seed : pas de compte admin créé (ADMIN_EMAIL / ADMIN_PASSWORD absents en production).");
    return;
  }

  const existing = await prisma.user.findFirst({
    where: { email: { equals: admin.email, mode: "insensitive" } },
    select: { id: true, role: true, emailVerified: true },
  });
  if (existing) {
    if (existing.role !== "ADMIN" && !existing.emailVerified) {
      await takeOverAsAdmin(prisma, existing.id, admin.password);
      console.log(`Seed : ${admin.email} existait sans adresse vérifiée : rôle ADMIN, mot de passe remplacé, sessions fermées.`);
      return;
    }
    if (existing.role !== "ADMIN") await prisma.user.update({ where: { id: existing.id }, data: { role: "ADMIN" } });
    console.log(`Seed : ${admin.email} existe déjà, rôle ADMIN vérifié (mot de passe inchangé).`);
    return;
  }

  // Même format que Better Auth à l'inscription : compte « credential » avec le mot de passe haché (scrypt)
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: admin.email,
      name: admin.name,
      emailVerified: true,
      role: "ADMIN",
      accounts: { create: { id: randomUUID(), providerId: "credential", accountId: id, password: await hashPassword(admin.password) } },
    },
  });
  console.log(`Seed : compte administrateur ${admin.email} créé.`);
}
