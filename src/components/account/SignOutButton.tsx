"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await authClient.signOut();
        router.replace("/");
        router.refresh();
      }}
      className="cursor-pointer rounded-full border border-ink px-6 py-3 font-bold text-ink transition-colors hover:bg-surface disabled:opacity-50"
    >
      {pending ? "Déconnexion…" : "Se déconnecter"}
    </button>
  );
}
