"use server";

import { redirect } from "@/i18n/navigation";
import { isLocale, routing } from "@/i18n/routing";
import { isOrderId } from "@/lib/checkout";
import { canAccessCheckout } from "@/server/checkout-access";
import { abandonCheckout } from "@/server/orders";

/** « Modifier mon panier » depuis /paiement : la session est fermée et le stock réservé rendu tout de suite. */
export async function backToCart(orderId: string, locale: string) {
  if (isOrderId(orderId)) {
    try {
      if (await canAccessCheckout(orderId)) await abandonCheckout(orderId);
    } catch (error) {
      // Stripe injoignable : la session expirera seule et le stock sera rendu à ce moment-là
      console.error(`Abandon du paiement ${orderId} :`, error);
    }
  }
  redirect({ href: "/panier", locale: isLocale(locale) ? locale : routing.defaultLocale });
}
