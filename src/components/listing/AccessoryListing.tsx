import { useLocale, useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { catalogText, type CatalogText, type Translate } from "@/i18n/catalog-text";
import {
  accessoryActiveCount,
  accessoryFacetCounts,
  accessoryHref,
  accessoryPriceOptions,
  accessorySizeOrder,
  applyAccessoryFilters,
  emptyAccessoryFilters,
  isAccessoryIndexable,
  kindOptions,
  parseAccessoryFilters,
  toggleAccessory,
  type AccessoryFilters,
} from "@/lib/accessories";
import type { Currency } from "@/lib/catalog";
import { genderOptions, sortOptions } from "@/lib/listing";
import { getCurrency } from "@/server/currency";
import { getAccessories } from "@/server/products";
import ProductCard from "../ProductCard";
import { ActiveFilterChips, CheckOption, FilterAnchor, Group, ListingSkeleton, PillNav, SizeCell } from "./FilterControls";
import FiltersDrawer from "./FiltersDrawer";
import SortSelect from "./SortSelect";


const target = (f: AccessoryFilters) => ({ href: accessoryHref(f), indexable: isAccessoryIndexable(f) });

type Items = Awaited<ReturnType<typeof getAccessories>>;

function Facets({ items, f, c, t, currency }: { items: Items; f: AccessoryFilters; c: CatalogText; t: Translate; currency: Currency }) {
  const genders = accessoryFacetCounts(items, f, "genre", genderOptions.map((o) => o.slug));
  const prices = accessoryFacetCounts(items, f, "prix", accessoryPriceOptions.map((o) => o.slug));
  const allSizes = [...new Set(items.flatMap((it) => it.sizes))].sort(accessorySizeOrder);
  const sizes = accessoryFacetCounts(items, f, "taille", allSizes);

  return (
    <>
      <Group title={t("gender")}>
        {genderOptions.map((o) => (
          <CheckOption key={o.slug} to={target(toggleAccessory(f, "genre", o.slug))} active={f.genre.includes(o.slug)} count={genders[o.slug]} label={c.genderFilter(o.slug)} />
        ))}
      </Group>
      {allSizes.length > 0 && (
        <Group title={t("size")}>
          <div className="grid grid-cols-3 gap-1.5">
            {allSizes.map((s) => (
              <SizeCell
                key={s}
                to={target(toggleAccessory(f, "taille", s))}
                active={f.taille.includes(s)}
                count={sizes[s]}
                label={s === "tu" ? t("oneSizeShort") : c.accessorySize(s)}
                ariaLabel={s === "tu" ? c.accessorySize(s) : t("sizeAria", { size: c.accessorySize(s) })}
              />
            ))}
          </div>
          <p className="mt-2 mb-0 text-sm text-muted">{t("accessorySizeHint")}</p>
        </Group>
      )}
      <Group title={t("price")}>
        {accessoryPriceOptions.map((o) => (
          <CheckOption
            key={o.slug}
            to={target(toggleAccessory(f, "prix", o.slug))}
            active={f.prix.includes(o.slug)}
            count={prices[o.slug]}
            label={c.priceRange(o, currency)}
          />
        ))}
      </Group>
    </>
  );
}

function ActiveFilters({ f, c, t, currency }: { f: AccessoryFilters; c: CatalogText; t: Translate; currency: Currency }) {
  const chips = [
    ...f.type.map((v) => ({ key: "type" as const, v, label: c.kind(v) })),
    ...f.genre.map((v) => ({ key: "genre" as const, v, label: c.genderFilter(v) })),
    ...f.taille.map((v) => ({ key: "taille" as const, v, label: v === "tu" ? c.accessorySize(v) : t("sizeAria", { size: c.accessorySize(v) }) })),
    ...f.prix.map((v) => ({ key: "prix" as const, v, label: c.priceRange(accessoryPriceOptions.find((o) => o.slug === v)!, currency) })),
  ];
  return (
    <ActiveFilterChips
      chips={chips.map((c) => ({ id: `${c.key}-${c.v}`, label: c.label, to: target(toggleAccessory(f, c.key, c.v)) }))}
      clear={target({ ...emptyAccessoryFilters, tri: f.tri })}
    />
  );
}

export default async function AccessoryListing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = parseAccessoryFilters(await searchParams);
  const locale = await getLocale();
  const c = catalogText(await getTranslations("catalog"), locale);
  const t = await getTranslations("listing");
  const currency = await getCurrency();
  let items: Items;
  try {
    items = await getAccessories({ currency, locale });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Liste des accessoires indisponible :", error);
    return (
      <>
        <h1 className="mt-2 mb-6 text-[40px] font-bold tracking-[-0.02em]">{c.accessoryHeading(f)}</h1>
        <p className="bg-warm p-6">{t("unavailable")}</p>
      </>
    );
  }

  const results = applyAccessoryFilters(items, f);
  const kindCounts = accessoryFacetCounts(items, f, "type", kindOptions.map((o) => o.slug));
  const n = accessoryActiveCount(f);
  const sort = <SortSelect value={f.tri} options={sortOptions.map((o) => ({ slug: o.slug, label: c.sort(o.slug), href: accessoryHref({ ...f, tri: o.slug }) }))} />;

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="m-0 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">{c.accessoryHeading(f)}</h1>
        <span className="text-muted" aria-live="polite">
          {t("itemCount", { count: results.length })}
        </span>
      </div>

      <PillNav
        label={t("department")}
        pills={kindOptions.map((o) => ({
          id: o.slug,
          label: c.kind(o.slug),
          count: kindCounts[o.slug],
          active: f.type.includes(o.slug),
          to: target(toggleAccessory(f, "type", o.slug)),
        }))}
      />

      <div className="mt-6 flex flex-col gap-5 lg:mt-8 lg:flex-row lg:gap-10">
        <FiltersDrawer activeCount={n - f.type.length} resultCount={results.length} toolbar={sort}>
          <Facets items={items} f={f} c={c} t={t} currency={currency} />
        </FiltersDrawer>

        <section aria-label={t("results")} className="flex min-w-0 flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ActiveFilters f={f} c={c} t={t} currency={currency} />
            <div className="ml-auto hidden lg:block">{sort}</div>
          </div>

          {results.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 2xl:grid-cols-4">
              {results.map((it) => (
                <ProductCard key={it.summary.slug} product={it.summary} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-4 bg-warm p-8">
              <p className="m-0 text-xl font-bold">{t("noItems")}</p>
              <p className="m-0 text-muted">{t("noItemsHint")}</p>
              <FilterAnchor {...target(emptyAccessoryFilters)} className="rounded-full bg-teal px-6 py-3 font-bold text-white hover:opacity-90">
                {t("allAccessories")}
              </FilterAnchor>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export function AccessoryListingSkeleton() {
  const c = catalogText(useTranslations("catalog"), useLocale());
  return <ListingSkeleton heading={c.accessoryHeading({ type: [] })} pills={kindOptions.length} />;
}
