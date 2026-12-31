import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { takeOverAsAdmin } from "../prisma/seed-admin";

// Donne (ou retire) le rôle ADMIN à un compte existant :
//   npm run admin:promote -- laurent@exemple.fr
//   npm run admin:promote -- laurent@exemple.fr --retirer
// Le compte doit d'abord exister (inscription sur le site). Si son adresse n'est pas vérifiée, un nouveau mot
// de passe est généré et affiché : celui choisi à l'inscription ne fonctionne plus.

const [email, flag] = process.argv.slice(2);
if (!email || (flag && flag !== "--retirer")) {
  console.error("Usage : npm run admin:promote -- <e-mail> [--retirer]");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const role = flag === "--retirer" ? "CUSTOMER" : "ADMIN";

async function main() {
  const user = await prisma.user.findFirst({
    where: { email: { equals: email.trim(), mode: "insensitive" } },
    select: { id: true, role: true, emailVerified: true },
  });
  if (user && role === "ADMIN" && user.role !== "ADMIN" && !user.emailVerified) {
    // Adresse jamais vérifiée : quelqu'un d'autre a pu ouvrir ce compte. Nouveau mot de passe, sessions fermées.
    const password = randomBytes(18).toString("base64url");
    await takeOverAsAdmin(prisma, user.id, password);
    console.log(`${email} a maintenant le rôle ADMIN. Adresse non vérifiée : mot de passe remplacé, sessions fermées.`);
    console.log(`Nouveau mot de passe, affiché une seule fois : ${password}`);
    return;
  }
  if (user) await prisma.user.update({ where: { id: user.id }, data: { role } });
  if (!user) {
    console.error(`Aucun compte avec l'adresse ${email}. Inscrivez-vous d'abord sur le site.`);
    process.exitCode = 1;
  } else {
    console.log(`${email} a maintenant le rôle ${role}.`);
  }
}

main().finally(() => prisma.$disconnect());
