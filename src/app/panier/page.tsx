import type { Metadata } from "next";
import CartPage from "@/components/cart/CartPage";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";

export const metadata: Metadata = {
  title: "Panier · Sneakly",
  robots: { index: false },
};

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
