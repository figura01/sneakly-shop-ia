import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { terrains } from "@/lib/catalog";

export default function ShoeFinder() {
  const t = useTranslations("home.finder");
  const tc = useTranslations("catalog");
  return (
    <section className="bg-warm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-4 px-4 py-10 sm:px-8">
        <h2 className="m-0 text-[26px] font-bold">{t("title")}</h2>
        <div className="flex flex-[1_1_520px] flex-wrap gap-2">
          {terrains.map((terrain) => (
            <Link
              key={terrain.value}
              href={`/running?terrain=${terrain.slug}`}
              className="rounded-full border border-border bg-chip px-5 py-3 font-semibold text-ink transition-colors hover:bg-surface"
            >
              {tc(`terrain.${terrain.value}`)}
            </Link>
          ))}
        </div>
        <Link href="/quiz" className="rounded-full bg-teal px-[26px] py-3.5 font-bold text-white transition-opacity hover:opacity-90">
          {t("quiz")} →
        </Link>
      </div>
    </section>
  );
}
