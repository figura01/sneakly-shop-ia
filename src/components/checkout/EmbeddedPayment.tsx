"use client";

import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useState } from "react";

type Props = { publishableKey: string; clientSecret: string };

// Formulaire de paiement Stripe affiché dans la page /paiement du site (iframe sécurisée de Stripe :
// les données de carte ne passent jamais par le serveur Sneakly). Une fois le paiement validé, Stripe
// renvoie le client sur /running?paiement=cs_…, où la modale de confirmation s'affiche.
export default function EmbeddedPayment({ publishableKey, clientSecret }: Props) {
  const [failed, setFailed] = useState(false);
  // Stripe.js chargé une seule fois ; bloqué (réseau, bloqueur de publicité) : message au lieu d'un cadre vide
  const [stripe] = useState(() =>
    loadStripe(publishableKey, { locale: "fr" }).catch((error) => {
      console.error("Chargement de Stripe.js impossible :", error);
      setFailed(true);
      return null;
    }),
  );

  if (failed) {
    return (
      <p role="alert" className="m-0 px-6 py-10 text-center text-lg text-[#002F2F]">
        Le formulaire de paiement n&apos;a pas pu se charger. Vérifiez votre connexion (ou désactivez un éventuel bloqueur de
        publicité pour ce site), puis rechargez la page : vos articles restent réservés.
      </p>
    );
  }

  return (
    <div className="relative min-h-[640px]">
      <p aria-hidden className="absolute inset-x-0 top-16 m-0 text-center text-[#5b6b68]">
        Chargement du paiement sécurisé…
      </p>
      <div className="relative">
        <EmbeddedCheckoutProvider stripe={stripe} options={{ clientSecret }}>
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
    </div>
  );
}
