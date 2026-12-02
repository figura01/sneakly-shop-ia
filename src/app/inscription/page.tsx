import type { Metadata } from "next";
import AuthPage from "@/components/account/AuthPage";

export const metadata: Metadata = {
  title: "Créer un compte · Sneakly",
  robots: { index: false },
};

// Typé à la main (voir /running) : PageProps<…> n'est généré qu'au build.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function Page({ searchParams }: Props) {
  return <AuthPage mode="inscription" searchParams={searchParams} />;
}
