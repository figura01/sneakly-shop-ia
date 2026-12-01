import Link from "next/link";
import Footer from "@/components/Footer";
import Header from "@/components/Header";

export default function ProductNotFound() {
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[720px] flex-col items-center gap-5 px-4 py-24 text-center">
        <h1 className="m-0 text-[36px] font-extrabold tracking-[-0.02em]">Ce produit est introuvable</h1>
        <p className="m-0 text-muted">Il n&apos;existe pas ou n&apos;est plus en vente.</p>
        <Link href="/running" className="rounded-full bg-signal px-[30px] py-4 font-bold text-[#002F2F] transition-opacity hover:opacity-90">
          Voir les chaussures running
        </Link>
      </main>
      <Footer />
    </>
  );
}
