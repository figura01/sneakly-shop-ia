import { unstable_rethrow } from "next/navigation";
import { DEFAULT_CURRENCY, terrains } from "@/lib/catalog";
import {
  activeCount,
  applyFilters,
  cushionOptions,
  emptyFilters,
  facetCounts,
  genderOptions,
  headingFor,
  hrefFor,
  isIndexable,
  parseFilters,
  priceLabel,
  priceOptions,
  sortOptions,
  toggle,
  type Filters,
} from "@/lib/listing";
import { getRunningShoes } from "@/server/products";
import ProductCard from "../ProductCard";
import { ActiveFilterChips, CheckOption, FilterAnchor, Group, ListingSkeleton, PillNav, SizeCell } from "./FilterControls";
import FiltersDrawer from "./FiltersDrawer";
import SortSelect from "./SortSelect";

export const BASE = "/running";
const currency = DEFAULT_CURRENCY; // le sélecteur de devise viendra plus tard (cookie)

const target = (f: Filters) => ({ href: hrefFor(BASE, f), indexable: isIndexable(f) });

type Items = Awaited<ReturnType<typeof getRunningShoes>>;

function Facets({ items, f }: { items: Items; f: Filters }) {
  const cushions = facetCounts(items, f, "amorti", cushionOptions.map((o) => o.slug));
  const genders = facetCounts(items, f, "genre", genderOptions.map((o) => o.slug));
  const prices = facetCounts(items, f, "prix", priceOptions.map((o) => o.slug));
  const allSizes = [...new Set(items.flatMap((it) => it.sizes))].sort((a, b) => Number(a) - Number(b));
  const sizes = facetCounts(items, f, "taille", allSizes);

  return (
    <>
      <Group title="Genre">
        {genderOptions.map((o) => (
          <CheckOption key={o.slug} to={target(toggle(f, "genre", o.slug))} active={f.genre.includes(o.slug)} count={genders[o.slug]} label={o.label} />
        ))}
      </Group>
      <Group title="Amorti">
        {cushionOptions.map((o) => (
          <CheckOption
            key={o.slug}
            to={target(toggle(f, "amorti", o.slug))}
            active={f.amorti.includes(o.slug)}
            count={cushions[o.slug]}
            label={o.label}
            hint={o.hint}
          />
        ))}
      </Group>
      <Group title="Pointure (EU)">
        <div className="grid grid-cols-4 gap-1.5">
          {allSizes.map((s) => (
            <SizeCell key={s} to={target(toggle(f, "taille", s))} active={f.taille.includes(s)} count={sizes[s]} label={s} ariaLabel={`Pointure ${s}`} />
          ))}
        </div>
        <p className="mt-2 mb-0 text-sm text-muted">Seules les pointures en stock sont prises en compte.</p>
      </Group>
      <Group title="Prix">
        {priceOptions.map((o) => (
          <CheckOption key={o.slug} to={target(toggle(f, "prix", o.slug))} active={f.prix.includes(o.slug)} count={prices[o.slug]} label={priceLabel(o, currency)} />
        ))}
      </Group>
    </>
  );
}

/** Filtres actifs, chacun retirable d'un clic. */
function ActiveFilters({ f }: { f: Filters }) {
  const chips = [
    ...f.terrain.map((v) => ({ key: "terrain" as const, v, label: terrains.find((t) => t.slug === v)!.label })),
    ...f.genre.map((v) => ({ key: "genre" as const, v, label: genderOptions.find((o) => o.slug === v)!.label })),
    ...f.amorti.map((v) => ({ key: "amorti" as const, v, label: cushionOptions.find((o) => o.slug === v)!.label })),
    ...f.taille.map((v) => ({ key: "taille" as const, v, label: `Pointure ${v}` })),
    ...f.prix.map((v) => ({ key: "prix" as const, v, label: priceLabel(priceOptions.find((o) => o.slug === v)!, currency) })),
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
  let items: Items;
  try {
    items = await getRunningShoes({ currency });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Liste des chaussures indisponible :", error);
    return (
      <>
        <h1 className="mt-2 mb-6 text-[40px] font-bold tracking-[-0.02em]">{headingFor(f)}</h1>
        <p className="bg-warm p-6">Le catalogue est momentanément indisponible. Réessayez dans quelques instants.</p>
      </>
    );
  }

  const results = applyFilters(items, f);
  const terrainCounts = facetCounts(items, f, "terrain", terrains.map((t) => t.slug));
  const n = activeCount(f);
  const sort = <SortSelect value={f.tri} options={sortOptions.map((o) => ({ ...o, href: hrefFor(BASE, { ...f, tri: o.slug }) }))} />;

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="m-0 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">{headingFor(f)}</h1>
        <span className="text-muted" aria-live="polite">
          {results.length} {results.length > 1 ? "modèles" : "modèle"}
        </span>
      </div>

      {/* Terrains : le même choix que « Trouvez votre chaussure » sur l'accueil */}
      <PillNav
        label="Terrain"
        pills={terrains.map((t) => ({
          id: t.slug,
          label: t.label,
          count: terrainCounts[t.slug],
          active: f.terrain.includes(t.slug),
          to: target(toggle(f, "terrain", t.slug)),
        }))}
      />

      <div className="mt-6 flex flex-col gap-5 lg:mt-8 lg:flex-row lg:gap-10">
        <FiltersDrawer activeCount={n - f.terrain.length} resultCount={results.length} toolbar={sort}>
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
              <p className="m-0 text-xl font-bold">Aucune chaussure ne correspond à ces filtres.</p>
              <p className="m-0 text-muted">Retirez un filtre ou élargissez la pointure ou le prix.</p>
              <FilterAnchor {...target(emptyFilters)} className="rounded-full bg-teal px-6 py-3 font-bold text-white hover:opacity-90">
                Voir toutes les chaussures
              </FilterAnchor>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export function ShoeListingSkeleton() {
  return <ListingSkeleton heading="Chaussures de running" pills={terrains.length} />;
}
