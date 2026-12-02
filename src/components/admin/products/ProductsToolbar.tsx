"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import {
  activities,
  defaultProductListParams,
  productListHref,
  productTypes,
  publishFilters,
  stockFilters,
  type ProductListParams,
} from "@/lib/admin/products";

const ALL = "tous";

/** Filtre à liste déroulante : la valeur affichée est le slug d'URL, « tous » sans filtre. */
function FilterSelect<T>({
  label,
  all,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  all: string;
  options: readonly { value: T; slug: string; label: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
  className?: string;
}) {
  return (
    <Select
      value={options.find((o) => o.value === value)?.slug ?? ALL}
      onValueChange={(v) => onChange(options.find((o) => o.slug === v)?.value ?? null)}
    >
      <SelectTrigger aria-label={label} className={className ?? "w-full sm:w-44"}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{all}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.slug} value={o.slug}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function ProductsToolbar({ params }: { params: ProductListParams }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [prevQ, setPrevQ] = useState(params.q);
  if (params.q !== prevQ) {
    setPrevQ(params.q);
    setQ(params.q);
  }

  const go = (next: Partial<ProductListParams>) =>
    startTransition(() => router.replace(productListHref({ ...params, ...next, page: 1 }), { scroll: false }));

  useEffect(() => () => clearTimeout(timer.current), []);

  const filtered = params.q || params.activity || params.type || params.published != null || params.stock;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" aria-busy={pending}>
      <form
        role="search"
        className="relative w-full sm:w-72"
        onSubmit={(e) => {
          e.preventDefault();
          clearTimeout(timer.current);
          go({ q: q.trim() });
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            clearTimeout(timer.current);
            const value = e.target.value.trim();
            timer.current = setTimeout(() => go({ q: value }), 350);
          }}
          placeholder="Nom, slug ou SKU"
          aria-label="Rechercher un produit"
          className="pl-9"
        />
      </form>
      <FilterSelect label="Univers" all="Tous les univers" options={activities} value={params.activity} onChange={(activity) => go({ activity })} className="w-full sm:w-40" />
      <FilterSelect label="Type" all="Tous les types" options={productTypes} value={params.type} onChange={(type) => go({ type })} className="w-full sm:w-40" />
      <FilterSelect label="Mise en ligne" all="En ligne ou non" options={publishFilters} value={params.published} onChange={(published) => go({ published })} />
      <FilterSelect label="Stock" all="Tous les stocks" options={stockFilters} value={params.stock} onChange={(stock) => go({ stock })} className="w-full sm:w-52" />
      {filtered && (
        <Button
          variant="ghost"
          onClick={() => {
            setQ("");
            go({ ...defaultProductListParams, sort: params.sort, dir: params.dir, perPage: params.perPage });
          }}
        >
          Effacer les filtres <X />
        </Button>
      )}
      {pending && <span className="text-sm text-muted-foreground">Chargement…</span>}
    </div>
  );
}
