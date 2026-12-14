import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { tech } from "@/data/catalog";

export default function TechBlocks() {
  const t = useTranslations("home.tech");
  return (
    <section className="mx-auto grid max-w-[1440px] grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-4 px-4 py-12 sm:px-8">
      {tech.map((key) => (
        <Link
          key={key}
          href={`/technologie#${t(`${key}.anchor`)}`}
          className="group flex min-h-[260px] flex-col justify-end gap-2.5 border-t-4 border-teal bg-warm p-8 text-ink"
        >
          <span className="text-[30px] font-extrabold tracking-[-0.02em]">{t(`${key}.title`)}</span>
          <span className="text-base leading-normal text-muted">{t(`${key}.text`)}</span>
          <span className="pt-1 font-semibold underline group-hover:text-link">{t("more")}</span>
        </Link>
      ))}
    </section>
  );
}
