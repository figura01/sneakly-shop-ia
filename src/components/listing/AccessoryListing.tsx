import { unstable_rethrow } from "next/navigation";
import {
  accessoryActiveCount,
  accessoryFacetCounts,
  accessoryHeading,
  accessoryHref,
  accessoryPriceOptions,
  accessorySizeLabel,
  accessorySizeOrder,
  applyAccessoryFilters,
  emptyAccessoryFilters,
  isAccessoryIndexable,
  kindOptions,
  parseAccessoryFilters,
  toggleAccessory,
  type AccessoryFilters,
} from "@/lib/accessories";
import { DEFAULT_CURRENCY } from "@/lib/catalog";
import { genderOptions, priceLabel, sortOptions } from "@/lib/listing";
import { getAccessories } from "@/server/products";
import ProductCard from "../ProductCard";
import { ActiveFilterChips, CheckOption, FilterAnchor, Group, ListingSkeleton, PillNav, SizeCell } from "./FilterControls";
import FiltersDrawer from "./FiltersDrawer";
import SortSelect from "./SortSelect";

const currency = DEFAULT_CURRENCY; // le sélecteur de devise viendra plus tard (cookie)

const target = (f: AccessoryFilters) => ({ href: accessoryHref(f), indexable: isAccessoryIndexable(f) });

type Items = Awaited<ReturnType<typeof getAccessories>>;

function Facets({ items, f }: { items: Items; f: AccessoryFilters }) {
  const genders = accessoryFacetCounts(items, f, "genre", genderOptions.map((o) => o.slug));
  const prices = accessoryFacetCounts(items, f, "prix", accessoryPriceOptions.map((o) => o.slug));
  const allSizes = [...new Set(items.flatMap((it) => it.sizes))].sort(accessorySizeOrder);
  const sizes = accessoryFacetCounts(items, f, "taille", allSizes);

  return (
    <>
      <Group title="Genre">
        {genderOptions.map((o) => (
          <CheckOption key={o.slug} to={target(toggleAccessory(f, "genre", o.slug))} active={f.genre.includes(o.slug)} count={genders[o.slug]} label={o.label} />
        ))}
      </Group>
      {allSizes.length > 0 && (
        <Group title="Taille">
          <div className="grid grid-cols-3 gap-1.5">
            {allSizes.map((s) => (
              <SizeCell
                key={s}
                to={target(toggleAccessory(f, "taille", s))}
                active={f.taille.includes(s)}
                count={sizes[s]}
                label={s === "tu" ? "Unique" : accessorySizeLabel(s)}
                ariaLabel={s === "tu" ? "Taille unique" : `Taille ${accessorySizeLabel(s)}`}
              />
            ))}
          </div>
          <p className="mt-2 mb-0 text-sm text-muted">Vêtements de XS à XXL, chaussettes par pointure. Seules les tailles en stock sont prises en compte.</p>
        </Group>
      )}
      <Group title="Prix">
        {accessoryPriceOptions.map((o) => (
          <CheckOption
            key={o.slug}
            to={target(toggleAccessory(f, "prix", o.slug))}
            active={f.prix.includes(o.slug)}
            count={prices[o.slug]}
            label={priceLabel(o, currency)}
          />
        ))}
      </Group>
    </>
  );
}

function ActiveFilters({ f }: { f: AccessoryFilters }) {
  const chips = [
    ...f.type.map((v) => ({ key: "type" as const, v, label: kindOptions.find((o) => o.slug === v)!.label })),
    ...f.genre.map((v) => ({ key: "genre" as const, v, label: genderOptions.find((o) => o.slug === v)!.label })),
    ...f.taille.map((v) => ({ key: "taille" as const, v, label: v === "tu" ? "Taille unique" : `Taille ${accessorySizeLabel(v)}` })),
    ...f.prix.map((v) => ({ key: "prix" as const, v, label: priceLabel(accessoryPriceOptions.find((o) => o.slug === v)!, currency) })),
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
  let items: Items;
  try {
    items = await getAccessories({ currency });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Liste des accessoires indisponible :", error);
    return (
      <>
        <h1 className="mt-2 mb-6 text-[40px] font-bold tracking-[-0.02em]">{accessoryHeading(f)}</h1>
        <p className="bg-warm p-6">Le catalogue est momentanément indisponible. Réessayez dans quelques instants.</p>
      </>
    );
  }

  const results = applyAccessoryFilters(items, f);
  const kindCounts = accessoryFacetCounts(items, f, "type", kindOptions.map((o) => o.slug));
  const n = accessoryActiveCount(f);
  const sort = <SortSelect value={f.tri} options={sortOptions.map((o) => ({ ...o, href: accessoryHref({ ...f, tri: o.slug }) }))} />;

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="m-0 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">{accessoryHeading(f)}</h1>
        <span className="text-muted" aria-live="polite">
          {results.length} {results.length > 1 ? "articles" : "article"}
        </span>
      </div>

      <PillNav
        label="Rayon"
        pills={kindOptions.map((o) => ({
          id: o.slug,
          label: o.label,
          count: kindCounts[o.slug],
          active: f.type.includes(o.slug),
          to: target(toggleAccessory(f, "type", o.slug)),
        }))}
      />

      <div className="mt-6 flex flex-col gap-5 lg:mt-8 lg:flex-row lg:gap-10">
        <FiltersDrawer activeCount={n - f.type.length} resultCount={results.length} toolbar={sort}>
          <Facets items={items} f={f} />
        </FiltersDrawer>

        <section aria-label="Résultats" className="flex min-w-0 flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ActiveFilters f={f} />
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
              <p className="m-0 text-xl font-bold">Aucun article ne correspond à ces filtres.</p>
              <p className="m-0 text-muted">Retirez un filtre ou élargissez la taille ou le prix.</p>
              <FilterAnchor {...target(emptyAccessoryFilters)} className="rounded-full bg-teal px-6 py-3 font-bold text-white hover:opacity-90">
                Voir tous les accessoires
              </FilterAnchor>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export function AccessoryListingSkeleton() {
  return <ListingSkeleton heading="Vêtements et accessoires de running" pills={kindOptions.length} />;
}
