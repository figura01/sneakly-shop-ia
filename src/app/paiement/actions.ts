"use server";

import { redirect } from "next/navigation";
import { isOrderId } from "@/lib/checkout";
import { abandonCheckout } from "@/server/orders";

/** « Modifier mon panier » depuis /paiement : la session est fermée et le stock réservé rendu tout de suite. */
export async function backToCart(orderId: string) {
  if (isOrderId(orderId)) {
    try {
      await abandonCheckout(orderId);
    } catch (error) {
      // Stripe injoignable : la session expirera seule et le stock sera rendu à ce moment-là
      console.error(`Abandon du paiement ${orderId} :`, error);
    }
  }
  redirect("/panier");
}
