import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

// Donne (ou retire) le rôle ADMIN à un compte existant :
//   npm run admin:promote -- laurent@exemple.fr
//   npm run admin:promote -- laurent@exemple.fr --retirer
// Le compte doit d'abord exister (inscription sur le site). Effet à la prochaine page chargée.

const [email, flag] = process.argv.slice(2);
if (!email || (flag && flag !== "--retirer")) {
  console.error("Usage : npm run admin:promote -- <e-mail> [--retirer]");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const role = flag === "--retirer" ? "CUSTOMER" : "ADMIN";

async function main() {
  const { count } = await prisma.user.updateMany({
    where: { email: { equals: email.trim(), mode: "insensitive" } },
    data: { role },
  });
  if (count === 0) {
    console.error(`Aucun compte avec l'adresse ${email}. Inscrivez-vous d'abord sur le site.`);
    process.exitCode = 1;
  } else {
    console.log(`${email} a maintenant le rôle ${role}.`);
  }
}

main().finally(() => prisma.$disconnect());
