"use client";

import Link from "next/link";
import { useRef } from "react";
import type { ProductSummary } from "@/lib/catalog";
import ProductCard from "./ProductCard";

const arrow =
  "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border bg-chip text-xl text-ink transition-colors hover:bg-surface";

export default function ProductCarousel({ title, products, href }: { title: string; products: ProductSummary[]; href?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-16 pb-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-[32px] font-bold tracking-[-0.02em]">{title}</h2>
        <div className="flex items-center gap-2">
          {href && (
            <Link href={href} className="link-hover pr-2 font-semibold text-ink underline">
              Voir tout
            </Link>
          )}
          <button type="button" aria-label="Précédent" onClick={() => scroll(-1)} className={`${arrow} border-border`}>
            ‹
          </button>
          <button type="button" aria-label="Suivant" onClick={() => scroll(1)} className={`${arrow} border-ink`}>
            ›
          </button>
        </div>
      </div>
      <div
        ref={track}
        className="no-scrollbar grid snap-x snap-mandatory auto-cols-[minmax(240px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-2 sm:auto-cols-[minmax(260px,1fr)]"
      >
        {products.map((p) => (
          <div key={p.slug} className="snap-start">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
