import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function RunClubBanner() {
  const t = useTranslations("home.club");
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-4 pb-12 sm:px-8">
      <Link
        href="/club"
        className="group relative flex min-h-[440px] items-end overflow-hidden bg-[linear-gradient(120deg,#002F2F_0%,#046380_100%)] p-[clamp(24px,4vw,56px)] text-white"
      >
        <Image
          src="/images/club-marathon.jpg"
          alt={t("imageAlt")}
          fill
          sizes="(min-width: 1440px) 1376px, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,47,47,.88)_0%,rgba(0,47,47,.55)_45%,rgba(0,47,47,0)_75%)]"
        />
        <span className="relative flex max-w-[620px] flex-col gap-3">
          <span className="text-sm font-semibold tracking-[0.12em] text-signal uppercase">{t("eyebrow")}</span>
          <span className="text-[clamp(36px,4.5vw,64px)] leading-none font-extrabold tracking-[-0.03em]">
            {t("title")}
          </span>
          <span className="mt-2 self-start rounded-full bg-white px-[26px] py-3.5 font-bold text-[#002F2F]">
            {t("cta")}
          </span>
        </span>
      </Link>
    </section>
  );
}
