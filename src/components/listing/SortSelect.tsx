"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useTransition } from "react";

// Le tri change l'URL (?tri=…) : la page serveur relit la liste déjà en cache.
export default function SortSelect({ value, options }: { value: string; options: { slug: string; label: string; href: string }[] }) {
  const t = useTranslations("listing");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      <span className="text-muted max-sm:sr-only">{t("sortBy")}</span>
      <select
        value={value}
        aria-busy={pending}
        onChange={(e) => {
          const target = options.find((o) => o.slug === e.target.value);
          if (target) startTransition(() => router.push(target.href, { scroll: false }));
        }}
        className={`h-11 cursor-pointer rounded-full border border-border bg-chip px-4 font-semibold text-ink ${pending ? "opacity-60" : ""}`}
      >
        {options.map((o) => (
          <option key={o.slug} value={o.slug}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
