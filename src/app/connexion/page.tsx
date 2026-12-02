import type { Metadata } from "next";
import AuthPage from "@/components/account/AuthPage";

export const metadata: Metadata = {
  title: "Connexion · Sneakly",
  robots: { index: false },
};

// Typé à la main (voir /running) : PageProps<…> n'est généré qu'au build.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function Page({ searchParams }: Props) {
  return <AuthPage mode="connexion" searchParams={searchParams} />;
}
