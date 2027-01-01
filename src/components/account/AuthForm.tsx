"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { getPathname, Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type Provider = "google" | "facebook";
type Mode = "connexion" | "inscription";

type Props = {
  mode: Mode;
  /** Fournisseurs configurés côté serveur (les autres boutons ne sont pas affichés). */
  providers: Provider[];
  /** Page où revenir une fois connecté (chemin complet, préfixe de langue compris). */
  redirectTo: string;
  /** Page d'arrivée par défaut (/connexion/suite : /admin ou le compte selon le rôle), omise de l'URL. */
  landingPath: string;
  /** Erreur d'une connexion Google / Facebook (déjà traduite). */
  initialError?: string | null;
};

const field =
  "h-[52px] w-full rounded-full border border-border bg-bg px-5 text-base text-ink placeholder:text-muted focus:outline-2 focus:outline-offset-2 focus:outline-link";
const label = "text-sm font-bold";

// Formulaire de connexion ou d'inscription : Google, Facebook, ou e-mail + mot de passe.
export default function AuthForm({ mode, providers, redirectTo, landingPath, initialError }: Props) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [pending, setPending] = useState<Provider | "email" | null>(null);
  const isSignUp = mode === "inscription";
  const retour = redirectTo === landingPath ? "" : `?retour=${encodeURIComponent(redirectTo)}`;
  const message = (error: { code?: string; status?: number }) => t(`error.${errorKey(error)}`);

  async function social(provider: Provider) {
    setError(null);
    setPending(provider);
    // Redirige vers Google / Facebook puis revient sur redirectTo (ou /connexion?error=… si échec)
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: redirectTo,
      errorCallbackURL: `${getPathname({ href: "/connexion", locale })}${retour}`,
    });
    if (error) {
      setError(message(error));
      setPending(null);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setError(null);
    setPending("email");
    const { error } = isSignUp
      ? await authClient.signUp.email({ name: String(data.get("name") ?? "").trim(), email, password })
      : await authClient.signIn.email({ email, password, rememberMe: true });
    if (error) {
      setError(message(error));
      setPending(null);
      return;
    }
    // Chargement complet plutôt qu'une navigation du routeur : le cache du routeur garde encore les pages
    // vues déconnecté (redirections vers /connexion), ce qui faisait boucler /connexion?retour=/compte.
    // Fonctionne aussi pour la page d'arrivée par défaut, /connexion/suite (une route, pas une page).
    window.location.replace(redirectTo);
  }

  return (
    <div className="flex w-full max-w-[480px] flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">
          {isSignUp ? t("signUpTitle") : t("signInTitle")}
        </h1>
        <p className="m-0 text-lg text-muted">
          {isSignUp ? t("signUpText") : t("signInText")}
        </p>
      </div>

      {error && (
        <p role="alert" className="m-0 bg-warm px-4 py-3 text-sm font-semibold">
          {error}
        </p>
      )}

      {providers.length > 0 && (
        <>
          <div className="flex flex-col gap-3">
            {providers.includes("google") && (
              <SocialButton onClick={() => social("google")} disabled={pending !== null} busy={pending === "google"}>
                <GoogleLogo /> {t("google")}
              </SocialButton>
            )}
            {providers.includes("facebook") && (
              <SocialButton onClick={() => social("facebook")} disabled={pending !== null} busy={pending === "facebook"}>
                <FacebookLogo /> {t("facebook")}
              </SocialButton>
            )}
          </div>
          <div className="flex items-center gap-4 text-sm font-semibold text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            {t("orEmail")}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      {/* method="post" : envoyé avant le chargement de JavaScript, le mot de passe ne doit pas finir dans l'adresse */}
      <form method="post" onSubmit={submit} className="flex flex-col gap-4">
        {isSignUp && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-name" className={label}>
              {t("name")}
            </label>
            <input id="auth-name" name="name" required maxLength={100} autoComplete="name" className={field} />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="auth-email" className={label}>
            {t("email")}
          </label>
          <input id="auth-email" name="email" type="email" required autoComplete="email" className={field} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="auth-password" className={label}>
            {t("password")}
          </label>
          <input
            id="auth-password"
            name="password"
            type="password"
            required
            minLength={isSignUp ? 8 : undefined}
            maxLength={128}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            aria-describedby={isSignUp ? "auth-password-hint" : undefined}
            className={field}
          />
          {isSignUp && (
            <p id="auth-password-hint" className="m-0 px-5 text-sm text-muted">
              {t("passwordHint")}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={pending !== null}
          className="mt-2 h-14 cursor-pointer rounded-full bg-ink text-lg font-bold text-bg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending === "email" ? t("wait") : isSignUp ? t("signUpSubmit") : t("signInSubmit")}
        </button>
      </form>

      <p className="m-0 text-base">
        {isSignUp ? t("haveAccount") : t("noAccount")}{" "}
        <Link
          href={`/${isSignUp ? "connexion" : "inscription"}${retour}`}
          className="font-semibold text-link underline underline-offset-4"
        >
          {isSignUp ? t("signInTitle") : t("signUpTitle")}
        </Link>
      </p>
    </div>
  );
}

function SocialButton({
  children,
  onClick,
  disabled,
  busy,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  busy: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy}
      className="flex h-14 cursor-pointer items-center justify-center gap-3 rounded-full border border-ink bg-bg text-lg font-bold text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** Clé du message (espace « auth.error ») d'une erreur de Better Auth. */
function errorKey(error: { code?: string; status?: number }) {
  if (error.status === 429) return "tooMany";
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
    case "USER_NOT_FOUND":
      return "invalid";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "exists";
    case "PASSWORD_TOO_SHORT":
      return "tooShort";
    case "PASSWORD_TOO_LONG":
      return "tooLong";
    case "INVALID_EMAIL":
      return "invalidEmail";
    case "BANNED_USER":
      return "banned";
    default:
      return "default";
  }
}

function GoogleLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.5 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z" />
      <path fill="#FBBC05" d="M10.6 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.2-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path fill="#fff" d="M15.1 15.5l.5-3.5h-3.3V9.8c0-1 .5-1.9 2-1.9h1.5V5c0 0-1.4-.2-2.7-.2-2.8 0-4.5 1.7-4.5 4.7V12H5.6v3.5h3v8.4c.6.1 1.2.1 1.9.1s1.2 0 1.8-.1v-8.4h2.8z" />
    </svg>
  );
}
