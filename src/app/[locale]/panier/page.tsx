import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import CartPage from "@/components/cart/CartPage";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cart");
  return { title: t("metaTitle"), robots: { index: false } };
}

// Le panier est lu dans le navigateur (localStorage) : la page serveur n'est qu'une coquille statique.
export default function PanierPage() {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <CartPage />
      </main>
      <Footer />
    </>
  );
}
