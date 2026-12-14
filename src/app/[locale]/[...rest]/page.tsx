import { notFound } from "next/navigation";

// Toute adresse inconnue de la boutique : page 404 de la langue (src/app/[locale]/not-found.tsx)
export default function CatchAll() {
  notFound();
}
