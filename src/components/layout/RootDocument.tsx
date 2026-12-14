import { Barlow } from "next/font/google";
import "@/app/globals.css";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
});

// Applique le thème avant le premier rendu pour éviter un flash clair/sombre.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})();`;

// <html> et <body> communs aux deux layouts racines : la boutique (src/app/[locale]) et
// l'administration (src/app/admin, toujours en français).
export default function RootDocument({ lang, children }: { lang: string; children: React.ReactNode }) {
  return (
    <html lang={lang} suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element -- composant partagé par les deux layouts racines */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${barlow.variable} antialiased`}>{children}</body>
    </html>
  );
}
