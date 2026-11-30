import Image from "next/image";
import Link from "next/link";
import { formatPrice, type ProductSummary } from "@/lib/catalog";
import { HeartIcon } from "./Icons";
import ShoeSilhouette from "./ShoeSilhouette";

const pill = "rounded-[10px] border border-border px-2 py-0.5 text-xs font-semibold";

export default function ProductCard({ product: p }: { product: ProductSummary }) {
  const href = `/produit/${p.slug}`;
  return (
    <article className="relative flex flex-col gap-1.5">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="relative flex aspect-square items-center justify-center bg-surface transition-colors hover:bg-surface-hover"
      >
        {p.badge && (
          <span className="absolute top-3 left-3 bg-chip px-2 py-1 text-xs font-bold text-ink">{p.badge}</span>
        )}
        {p.image ? (
          <Image src={p.image.url} alt={p.image.alt} fill sizes="(min-width: 640px) 260px, 240px" className="object-contain p-6" />
        ) : (
          <ShoeSilhouette upper={p.upperColor} logo={p.logoColor} />
        )}
      </Link>
      <button
        type="button"
        aria-label={`Ajouter ${p.name} aux favoris`}
        className="absolute top-1 right-1 flex h-11 w-11 cursor-pointer items-center justify-center text-ink"
      >
        <HeartIcon />
      </button>
      <div className="flex gap-1.5 pt-1.5">
        {p.terrain && <span className={pill}>{p.terrain}</span>}
        {p.cushion && <span className={pill}>Amorti {p.cushion}</span>}
      </div>
      <Link href={href} className="link-hover text-[17px] font-bold text-ink">
        {p.name}
      </Link>
      <span className="text-sm text-muted">
        {p.category} · {p.colorCount} {p.colorCount > 1 ? "couleurs" : "couleur"}
      </span>
      {p.price && (
        <span className="flex gap-2 font-bold">
          {formatPrice(p.price.cents, p.price.currency)}
          {p.price.compareAtCents && (
            <s className="font-normal text-muted">{formatPrice(p.price.compareAtCents, p.price.currency)}</s>
          )}
        </span>
      )}
    </article>
  );
}
