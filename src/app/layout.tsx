import type { Metadata } from "next";
import { Barlow } from "next/font/google";
import CartProvider from "@/components/cart/CartProvider";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  // Base des URL absolues (balises canonical, Open Graph). SITE_URL permet de la changer sans toucher au code.
  metadataBase: new URL(siteUrl()),
  title: "Sneakly · Sneakers et chaussures de running",
  description:
    "Sneakers urbaines et chaussures de running : trouvez la paire adaptée à votre terrain.",
  // Valeurs par défaut des aperçus de partage (chaque page peut les compléter)
  openGraph: { siteName: "Sneakly", locale: "fr_FR", type: "website" },
  twitter: { card: "summary_large_image" },
};

// Applique le thème avant le premier rendu pour éviter un flash clair/sombre.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${barlow.variable} antialiased`}>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
