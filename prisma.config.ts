import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // process.env (et non env()) pour que `prisma generate` marche sans base, pendant le build Docker.
    url: process.env["DATABASE_URL"],
  },
});
