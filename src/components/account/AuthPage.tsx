import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { getPathname } from "@/i18n/navigation";
import { oauthErrorKey, safeRedirect } from "@/lib/auth-redirect";
import { enabledSocialProviders, getSession, isAdmin } from "@/server/auth";
import AuthForm from "./AuthForm";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Page /connexion ou /inscription : formulaire à gauche, avantages du compte à droite.
export default function AuthPage({ mode, searchParams }: { mode: "connexion" | "inscription"; searchParams: SearchParams }) {
  const t = useTranslations("auth.aside");
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto grid min-h-[60vh] max-w-[1440px] gap-12 px-4 pt-10 pb-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Suspense fallback={<div aria-busy="true" className="h-[520px] w-full max-w-[480px] animate-pulse bg-surface" />}>
          <Form mode={mode} searchParams={searchParams} />
        </Suspense>
        <aside className="hidden flex-col justify-center gap-6 bg-deep p-12 text-white lg:flex">
          <p className="m-0 text-sm font-bold tracking-[0.08em] text-signal uppercase">{t("eyebrow")}</p>
          <h2 className="m-0 text-[36px] leading-tight font-extrabold">{t("title")}</h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0 text-lg text-on-deep-muted">
            <li>{t("perk1")}</li>
            <li>{t("perk2")}</li>
            <li>{t("perk3")}</li>
          </ul>
        </aside>
      </main>
      <Footer />
    </>
  );
}

async function Form({ mode, searchParams }: { mode: "connexion" | "inscription"; searchParams: SearchParams }) {
  const params = await searchParams;
  const locale = await getLocale();
  const t = await getTranslations("auth.oauthError");
  // Chemins complets, préfixe de langue compris (« /en/compte ») : ils servent tels quels aux redirections.
  // Sans ?retour= explicite, la connexion passe par /connexion/suite, qui envoie un administrateur sur
  // /admin et un client sur son compte.
  const landingPath = getPathname({ href: "/connexion/suite", locale });
  const redirectTo = safeRedirect(params.retour, landingPath);
  // Déjà connecté : direction la page demandée (ou /admin pour un administrateur, son compte pour un client)
  const session = await getSession();
  if (session) {
    redirect(redirectTo !== landingPath ? redirectTo : isAdmin(session.user) ? "/admin" : getPathname({ href: "/compte", locale }));
  }
  const errorKey = oauthErrorKey(typeof params.error === "string" ? params.error : undefined);
  return (
    <AuthForm
      mode={mode}
      providers={enabledSocialProviders}
      redirectTo={redirectTo}
      landingPath={landingPath}
      initialError={errorKey ? t(errorKey) : null}
    />
  );
}
