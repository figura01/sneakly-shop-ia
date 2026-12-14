import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import AuthPage from "@/components/account/AuthPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("signUpMeta"), robots: { index: false } };
}

// Typé à la main (voir /running) : PageProps<…> n'est généré qu'au build.
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function Page({ searchParams }: Props) {
  return <AuthPage mode="inscription" searchParams={searchParams} />;
}
