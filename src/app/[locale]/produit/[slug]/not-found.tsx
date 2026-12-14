import { useTranslations } from "next-intl";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { Link } from "@/i18n/navigation";

export default function ProductNotFound() {
  const t = useTranslations("product.notFound");
  return (
    <>
      <Header />
      <main className="mx-auto flex max-w-[720px] flex-col items-center gap-5 px-4 py-24 text-center">
        <h1 className="m-0 text-[36px] font-extrabold tracking-[-0.02em]">{t("title")}</h1>
        <p className="m-0 text-muted">{t("text")}</p>
        <Link href="/running" className="rounded-full bg-signal px-[30px] py-4 font-bold text-[#002F2F] transition-opacity hover:opacity-90">
          {t("cta")}
        </Link>
      </main>
      <Footer />
    </>
  );
}
