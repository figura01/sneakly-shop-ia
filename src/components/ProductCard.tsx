import { useLocale, useTranslations } from "next-intl";
import { catalogText } from "@/i18n/catalog-text";
import { Link } from "@/i18n/navigation";
import type { ProductSummary } from "@/lib/catalog";
import CloudinaryImage from "./CloudinaryImage";
import { HeartIcon } from "./Icons";
import ShoeSilhouette from "./ShoeSilhouette";

const pill = "rounded-[10px] border border-border px-2 py-0.5 text-xs font-semibold";

export default function ProductCard({ product: p }: { product: ProductSummary }) {
  const t = useTranslations("productCard");
  const c = catalogText(useTranslations("catalog"), useLocale());
  const href = p.href ?? `/produit/${p.slug}`;
  return (
    <article className="relative flex flex-col gap-1.5">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="group relative flex aspect-square items-center justify-center overflow-hidden bg-surface transition-colors hover:bg-surface-hover"
      >
        {p.badge && (
          <span className="absolute top-3 left-3 z-10 bg-chip px-2 py-1 text-xs font-bold text-ink">{c.badge(p.badge)}</span>
        )}
        {p.image ? (
          // Photo carrée, fond proche de Brume : elle couvre toute la tuile
          <CloudinaryImage
            src={p.image.url}
            alt={p.image.alt}
            fill
            sizes="(min-width: 1080px) 25vw, (min-width: 640px) 33vw, 80vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <ShoeSilhouette upper={p.upperColor} logo={p.logoColor} />
        )}
      </Link>
      <button
        type="button"
        aria-label={t("favorite", { name: p.name })}
        className="absolute top-1 right-1 flex h-11 w-11 cursor-pointer items-center justify-center text-ink"
      >
        <HeartIcon />
      </button>
      <div className="flex gap-1.5 pt-1.5">
        {p.terrain && <span className={pill}>{c.terrain(p.terrain)}</span>}
        {p.cushion && <span className={pill}>{c.cushion(p.cushion)}</span>}
      </div>
      <Link href={href} className="link-hover text-[17px] font-bold text-ink">
        {p.name}
      </Link>
      <span className="text-sm text-muted">
        {c.category(p.activity, p.gender)} · {c.colorCount(p.colorCount)}
      </span>
      {p.price && (
        <span className="flex gap-2 font-bold">
          {c.price(p.price.cents, p.price.currency)}
          {p.price.compareAtCents && (
            <s className="font-normal text-muted">{c.price(p.price.compareAtCents, p.price.currency)}</s>
          )}
        </span>
      )}
    </article>
  );
}
