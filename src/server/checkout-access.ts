import "server-only";
import { cookies } from "next/headers";
import { addCheckoutToken, readCheckoutTokens } from "@/lib/checkout-tokens";
import { siteUrl } from "@/lib/site";
import { getSession } from "./auth";
import { prisma } from "./db";

// ---------------------------------------------------------------------------
// Qui peut ouvrir la page de paiement d'une commande, ou l'abandonner : le navigateur qui l'a passée
// (cookie signé) ou le compte auquel elle est rattachée. L'id de commande ne suffit pas : il figure
// dans l'adresse de la page, donc dans l'historique et les liens copiés.
// ---------------------------------------------------------------------------

const COOKIE = "commande";
/** Plus long que la session de paiement (35 min), pour pouvoir afficher « session expirée ». */
const MAX_AGE_SECONDS = 2 * 60 * 60;

const secret = () => process.env.BETTER_AUTH_SECRET || (process.env.NODE_ENV === "production" ? null : "dev-only-checkout-access");

/** Retient dans le navigateur la commande qui vient d'être passée (route API ou Server Action). */
export async function rememberCheckout(orderId: string) {
  const key = secret();
  if (!key) return;
  const jar = await cookies();
  jar.set(COOKIE, addCheckoutToken(jar.get(COOKIE)?.value, orderId, key), {
    httpOnly: true,
    sameSite: "lax", // envoyé au retour depuis la page hébergée par Stripe
    secure: process.env.NODE_ENV === "production" && siteUrl().startsWith("https://"),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function canAccessCheckout(orderId: string): Promise<boolean> {
  const key = secret();
  if (key && readCheckoutTokens((await cookies()).get(COOKIE)?.value, key).includes(orderId)) return true;
  const session = await getSession();
  if (!session) return false;
  return (await prisma.order.count({ where: { id: orderId, userId: session.user.id } })) > 0;
}
