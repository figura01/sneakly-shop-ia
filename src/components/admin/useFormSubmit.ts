"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import type { FormState } from "./FormFeedback";

/**
 * Formulaire branché sur une Server Action, envoyé par onSubmit plutôt que `action={…}` : avec `action`,
 * React vide le formulaire après chaque envoi, même en cas d'erreur (la saisie est perdue), et les Select
 * Radix reviennent à leur valeur de départ (un 2e enregistrement remettait l'ancienne valeur).
 */
export function useFormSubmit(fn: (prev: FormState, form: FormData) => Promise<FormState>, { resetOnSuccess = false } = {}) {
  const [state, dispatch, pending] = useActionState(fn, { status: "idle" } as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state.status === "ok") ref.current?.reset();
  }, [state, resetOnSuccess]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };
  return { state, pending, ref, onSubmit };
}
