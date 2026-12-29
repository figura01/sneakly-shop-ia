import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import CartProvider from "@/components/cart/CartProvider";
import RootDocument from "@/components/layout/RootDocument";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/site";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("meta");
  // Image de partage : déclarée ici, et non en fichier src/app/opengraph-image.png, pour que son texte suive la langue
  const shareImage = { url: "/opengraph-image.png", width: 1200, height: 630, alt: t("shareImageAlt") };
  return {
    // Base des URL absolues (balises canonical, Open Graph). SITE_URL permet de la changer sans toucher au code.
    metadataBase: new URL(siteUrl()),
    title: t("title"),
    description: t("description"),
    // Valeurs par défaut des aperçus de partage (chaque page peut les compléter)
    openGraph: { siteName: "Sneakly", locale: locale === "en" ? "en_GB" : "fr_FR", type: "website", images: [shareImage] },
    twitter: { card: "summary_large_image", images: [shareImage] },
  };
}

// Layout racine de la boutique, une fois par langue (/… en français, /en/… en anglais).
// Typé à la main (voir /running) : LayoutProps n'est généré qu'au build, après la vérification des types en CI.
export default async function LocaleLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  return (
    <RootDocument lang={locale}>
      <NextIntlClientProvider>
        <CartProvider>{children}</CartProvider>
      </NextIntlClientProvider>
    </RootDocument>
  );
}
