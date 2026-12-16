import { useLocale, useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { catalogText, type CatalogText, type Translate } from "@/i18n/catalog-text";
import { terrains, type Currency } from "@/lib/catalog";
import {
  activeCount,
  applyFilters,
  cushionOptions,
  emptyFilters,
  facetCounts,
  genderOptions,
  hrefFor,
  isIndexable,
  parseFilters,
  priceOptions,
  sortOptions,
  toggle,
  type Filters,
} from "@/lib/listing";
import { getCurrency } from "@/server/currency";
import { getRunningShoes } from "@/server/products";
import ProductCard from "../ProductCard";
import { ActiveFilterChips, CheckOption, FilterAnchor, Group, ListingSkeleton, PillNav, SizeCell } from "./FilterControls";
import FiltersDrawer from "./FiltersDrawer";
import SortSelect from "./SortSelect";

export const BASE = "/running";

const target = (f: Filters) => ({ href: hrefFor(BASE, f), indexable: isIndexable(f) });

type Items = Awaited<ReturnType<typeof getRunningShoes>>;

function Facets({ items, f, c, t, currency }: { items: Items; f: Filters; c: CatalogText; t: Translate; currency: Currency }) {
  const cushions = facetCounts(items, f, "amorti", cushionOptions.map((o) => o.slug));
  const genders = facetCounts(items, f, "genre", genderOptions.map((o) => o.slug));
  const prices = facetCounts(items, f, "prix", priceOptions.map((o) => o.slug));
  const allSizes = [...new Set(items.flatMap((it) => it.sizes))].sort((a, b) => Number(a) - Number(b));
  const sizes = facetCounts(items, f, "taille", allSizes);

  return (
    <>
      <Group title={t("gender")}>
        {genderOptions.map((o) => (
          <CheckOption key={o.slug} to={target(toggle(f, "genre", o.slug))} active={f.genre.includes(o.slug)} count={genders[o.slug]} label={c.genderFilter(o.slug)} />
        ))}
      </Group>
      <Group title={t("cushioning")}>
        {cushionOptions.map((o) => (
          <CheckOption
            key={o.slug}
            to={target(toggle(f, "amorti", o.slug))}
            active={f.amorti.includes(o.slug)}
            count={cushions[o.slug]}
            label={c.cushion(o.value)}
            hint={c.cushionHint(o.slug)}
          />
        ))}
      </Group>
      <Group title={t("shoeSize")}>
        <div className="grid grid-cols-4 gap-1.5">
          {allSizes.map((s) => (
            <SizeCell key={s} to={target(toggle(f, "taille", s))} active={f.taille.includes(s)} count={sizes[s]} label={s} ariaLabel={c.shoeSize(s)} />
          ))}
        </div>
        <p className="mt-2 mb-0 text-sm text-muted">{t("shoeSizeHint")}</p>
      </Group>
      <Group title={t("price")}>
        {priceOptions.map((o) => (
          <CheckOption key={o.slug} to={target(toggle(f, "prix", o.slug))} active={f.prix.includes(o.slug)} count={prices[o.slug]} label={c.priceRange(o, currency)} />
        ))}
      </Group>
    </>
  );
}

/** Filtres actifs, chacun retirable d'un clic. */
function ActiveFilters({ f, c, currency }: { f: Filters; c: CatalogText; currency: Currency }) {
  const chips = [
    ...f.terrain.map((v) => ({ key: "terrain" as const, v, label: c.terrainSlug(v) })),
    ...f.genre.map((v) => ({ key: "genre" as const, v, label: c.genderFilter(v) })),
    ...f.amorti.map((v) => ({ key: "amorti" as const, v, label: c.cushion(cushionOptions.find((o) => o.slug === v)!.value) })),
    ...f.taille.map((v) => ({ key: "taille" as const, v, label: c.shoeSize(v) })),
    ...f.prix.map((v) => ({ key: "prix" as const, v, label: c.priceRange(priceOptions.find((o) => o.slug === v)!, currency) })),
  ];
  return (
    <ActiveFilterChips
      chips={chips.map((c) => ({ id: `${c.key}-${c.v}`, label: c.label, to: target(toggle(f, c.key, c.v)) }))}
      clear={target({ ...emptyFilters, tri: f.tri })}
    />
  );
}

export default async function ShoeListing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = parseFilters(await searchParams);
  const locale = await getLocale();
  const c = catalogText(await getTranslations("catalog"), locale);
  const t = await getTranslations("listing");
  const currency = await getCurrency();
  let items: Items;
  try {
    items = await getRunningShoes({ currency, locale });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Liste des chaussures indisponible :", error);
    return (
      <>
        <h1 className="mt-2 mb-6 text-[40px] font-bold tracking-[-0.02em]">{c.shoeHeading(f)}</h1>
        <p className="bg-warm p-6">{t("unavailable")}</p>
      </>
    );
  }

  const results = applyFilters(items, f);
  const terrainCounts = facetCounts(items, f, "terrain", terrains.map((t) => t.slug));
  const n = activeCount(f);
  const sort = <SortSelect value={f.tri} options={sortOptions.map((o) => ({ slug: o.slug, label: c.sort(o.slug), href: hrefFor(BASE, { ...f, tri: o.slug }) }))} />;

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="m-0 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">{c.shoeHeading(f)}</h1>
        <span className="text-muted" aria-live="polite">
          {c.modelCount(results.length)}
        </span>
      </div>

      {/* Terrains : le même choix que « Trouvez votre chaussure » sur l'accueil */}
      <PillNav
        label={t("terrain")}
        pills={terrains.map((terrain) => ({
          id: terrain.slug,
          label: c.terrain(terrain.value),
          count: terrainCounts[terrain.slug],
          active: f.terrain.includes(terrain.slug),
          to: target(toggle(f, "terrain", terrain.slug)),
        }))}
      />

      <div className="mt-6 flex flex-col gap-5 lg:mt-8 lg:flex-row lg:gap-10">
        <FiltersDrawer activeCount={n - f.terrain.length} resultCount={results.length} toolbar={sort}>
          <Facets items={items} f={f} c={c} t={t} currency={currency} />
        </FiltersDrawer>

        <section aria-label={t("results")} className="flex min-w-0 flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ActiveFilters f={f} c={c} currency={currency} />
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
              <p className="m-0 text-xl font-bold">{t("noShoes")}</p>
              <p className="m-0 text-muted">{t("noShoesHint")}</p>
              <FilterAnchor {...target(emptyFilters)} className="rounded-full bg-teal px-6 py-3 font-bold text-white hover:opacity-90">
                {t("allShoes")}
              </FilterAnchor>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export function ShoeListingSkeleton() {
  const c = catalogText(useTranslations("catalog"), useLocale());
  return <ListingSkeleton heading={c.shoeHeading({ terrain: [] })} pills={terrains.length} />;
}
