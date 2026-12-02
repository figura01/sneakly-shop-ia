import { cn } from "@/lib/utils";

export type FormState = { status: "idle" | "ok" | "error"; message?: string };

/** Message de retour d'un formulaire de l'administration (succès en vert, erreur en rouge). */
export default function FormFeedback({ state }: { state: FormState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p role="status" className={cn("m-0 text-sm", state.status === "error" ? "text-destructive" : "text-success")}>
      {state.message}
    </p>
  );
}
