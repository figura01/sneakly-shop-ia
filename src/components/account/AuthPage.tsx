import { redirect } from "next/navigation";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { oauthErrorMessage, safeRedirect } from "@/lib/auth-redirect";
import { enabledSocialProviders, getSession } from "@/server/auth";
import AuthForm from "./AuthForm";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Page /connexion ou /inscription : formulaire à gauche, avantages du compte à droite.
export default function AuthPage({ mode, searchParams }: { mode: "connexion" | "inscription"; searchParams: SearchParams }) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto grid min-h-[60vh] max-w-[1440px] gap-12 px-4 pt-10 pb-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Suspense fallback={<div aria-busy="true" className="h-[520px] w-full max-w-[480px] animate-pulse bg-surface" />}>
          <Form mode={mode} searchParams={searchParams} />
        </Suspense>
        <aside className="hidden flex-col justify-center gap-6 bg-deep p-12 text-white lg:flex">
          <p className="m-0 text-sm font-bold tracking-[0.08em] text-signal uppercase">Compte Sneakly</p>
          <h2 className="m-0 text-[36px] leading-tight font-extrabold">Votre foulée, vos commandes, au même endroit.</h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0 text-lg text-on-deep-muted">
            <li>Suivi de toutes vos commandes</li>
            <li>Paiement plus rapide : votre e-mail est déjà rempli</li>
            <li>Commande sans compte toujours possible</li>
          </ul>
        </aside>
      </main>
      <Footer />
    </>
  );
}

async function Form({ mode, searchParams }: { mode: "connexion" | "inscription"; searchParams: SearchParams }) {
  const params = await searchParams;
  const redirectTo = safeRedirect(params.retour);
  // Déjà connecté : direction la page demandée
  if (await getSession()) redirect(redirectTo);
  const error = oauthErrorMessage(typeof params.error === "string" ? params.error : undefined);
  return <AuthForm mode={mode} providers={enabledSocialProviders} redirectTo={redirectTo} initialError={error} />;
}
