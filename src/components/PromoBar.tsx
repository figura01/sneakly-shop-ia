"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { CloseIcon } from "./Icons";

export default function PromoBar() {
  const t = useTranslations("promo");
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="relative bg-deep px-12 py-2.5 text-center text-[13px] sm:text-sm text-white">
      {t("text")} ·{" "}
      <Link href="/inscription" className="text-white underline">
        {t("join")}
      </Link>
      <button
        type="button"
        aria-label={t("close")}
        onClick={() => setOpen(false)}
        className="absolute top-1/2 right-2 flex h-9 w-11 -translate-y-1/2 cursor-pointer items-center justify-center text-white"
      >
        <CloseIcon size={18} />
      </button>
    </div>
  );
}
