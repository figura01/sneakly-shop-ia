import { connection } from "next/server";
import { prisma } from "@/server/db";

// Utilisé par le healthcheck Docker : vérifie que l'app répond et que la base est joignable.
export async function GET() {
  await connection();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", db: "ok" });
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
}
