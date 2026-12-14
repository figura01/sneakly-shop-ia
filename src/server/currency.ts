import "server-only";
import { cookies } from "next/headers";
import { CURRENCY_COOKIE, parseCurrency } from "@/lib/currency";

/** Devise choisie par le visiteur (cookie « devise »), euro par défaut. Rend la partie qui l'appelle dynamique. */
export async function getCurrency() {
  return parseCurrency((await cookies()).get(CURRENCY_COOKIE)?.value);
}
