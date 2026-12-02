import Link from "next/link";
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
import { CheckIcon, CloseIcon } from "../Icons";
import ProductCard from "../ProductCard";
import FiltersDrawer from "./FiltersDrawer";
import SortSelect from "./SortSelect";

export const BASE = "/running";
const currency = DEFAULT_CURRENCY; // le sélecteur de devise viendra plus tard (cookie)

// Lien de filtre : les combinaisons non indexées sont en nofollow pour que les robots ne les explorent pas.
function FilterLink({ to, className, children, ...rest }: { to: Filters; className: string; children: React.ReactNode } & React.AriaAttributes) {
  return (
    <Link href={hrefFor(BASE, to)} scroll={false} rel={isIndexable(to) ? undefined : "nofollow"} className={className} {...rest}>
      {children}
    </Link>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-b border-line py-5 first:pt-0">
      <legend className="float-left mb-3 w-full text-base font-bold">{title}</legend>
      <div className="clear-left">{children}</div>
    </fieldset>
  );
}

function CheckOption({ to, active, count, label, hint }: { to: Filters; active: boolean; count: number; label: string; hint?: string }) {
  const box = (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center border ${active ? "border-teal bg-teal text-white" : "border-border bg-chip"}`}
    >
      {active && <CheckIcon />}
    </span>
  );
  const text = (
    <span className="flex flex-1 items-baseline justify-between gap-2">
      <span>
        {label}
        {hint && <span className="ml-1.5 text-sm text-muted">{hint}</span>}
        {active && <span className="sr-only"> (sélectionné)</span>}
      </span>
      <span className="text-sm text-muted">{count}</span>
    </span>
  );
  if (count === 0 && !active) {
    return (
      <span className="flex min-h-10 items-center gap-3 opacity-45" aria-disabled="true">
        {box}
        {text}
      </span>
    );
  }
  return (
    <FilterLink to={to} className="group flex min-h-10 items-center gap-3 text-ink hover:text-link">
      {box}
      {text}
    </FilterLink>
  );
}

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
          <CheckOption key={o.slug} to={toggle(f, "genre", o.slug)} active={f.genre.includes(o.slug)} count={genders[o.slug]} label={o.label} />
        ))}
      </Group>
      <Group title="Amorti">
        {cushionOptions.map((o) => (
          <CheckOption
            key={o.slug}
            to={toggle(f, "amorti", o.slug)}
            active={f.amorti.includes(o.slug)}
            count={cushions[o.slug]}
            label={o.label}
            hint={o.hint}
          />
        ))}
      </Group>
      <Group title="Pointure (EU)">
        <div className="grid grid-cols-4 gap-1.5">
          {allSizes.map((s) => {
            const active = f.taille.includes(s);
            const cell = "flex h-10 items-center justify-center border text-sm font-semibold";
            if (sizes[s] === 0 && !active)
              return (
                <span key={s} aria-disabled="true" className={`${cell} border-line text-muted line-through opacity-60`}>
                  {s}
                </span>
              );
            return (
              <FilterLink
                key={s}
                to={toggle(f, "taille", s)}
                aria-label={`Pointure ${s}${active ? " (sélectionnée)" : ""}`}
                className={`${cell} ${active ? "border-teal bg-teal text-white" : "border-border bg-chip text-ink hover:border-teal"}`}
              >
                {s}
              </FilterLink>
            );
          })}
        </div>
        <p className="mt-2 mb-0 text-sm text-muted">Seules les pointures en stock sont prises en compte.</p>
      </Group>
      <Group title="Prix">
        {priceOptions.map((o) => (
          <CheckOption key={o.slug} to={toggle(f, "prix", o.slug)} active={f.prix.includes(o.slug)} count={prices[o.slug]} label={priceLabel(o, currency)} />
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
  if (chips.length === 0) return null;
  return (
    <ul aria-label="Filtres actifs" className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
      {chips.map((c) => (
        <li key={`${c.key}-${c.v}`}>
          <FilterLink
            to={toggle(f, c.key, c.v)}
            aria-label={`Retirer le filtre ${c.label}`}
            className="flex items-center gap-1.5 rounded-full bg-surface py-1.5 pr-2.5 pl-3.5 text-sm font-semibold text-ink hover:bg-surface-hover"
          >
            {c.label}
            <CloseIcon size={14} />
          </FilterLink>
        </li>
      ))}
      <li>
        <FilterLink to={{ ...emptyFilters, tri: f.tri }} className="link-hover px-2 text-sm font-semibold text-ink underline">
          Tout effacer
        </FilterLink>
      </li>
    </ul>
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
      <nav aria-label="Terrain" className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {terrains.map((t) => {
          const active = f.terrain.includes(t.slug);
  return (
            <FilterLink
              key={t.slug}
              to={toggle(f, "terrain", t.slug)}
              aria-current={active ? "true" : undefined}
              className={`shrink-0 rounded-full border px-5 py-2.5 font-semibold transition-colors ${
                active ? "border-deep bg-deep text-white" : "border-border bg-chip text-ink hover:bg-surface"
              }`}
            >
              {t.label}
              <span className={`ml-1.5 text-sm ${active ? "text-on-deep-muted" : "text-muted"}`}>{terrainCounts[t.slug]}</span>
            </FilterLink>
          );
        })}
      </nav>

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
              <FilterLink to={emptyFilters} className="rounded-full bg-teal px-6 py-3 font-bold text-white hover:opacity-90">
                Voir toutes les chaussures
              </FilterLink>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

// Même gabarit que la liste pendant le chargement, sans saut de mise en page.
export function ShoeListingSkeleton() {
  return (
    <div aria-busy="true">
      <h1 className="m-0 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">Chaussures de running</h1>
      <div className="mt-5 flex gap-2">
        {terrains.map((t) => (
          <span key={t.slug} className="h-[46px] w-28 shrink-0 animate-pulse rounded-full bg-surface" />
        ))}
      </div>
      <div className="mt-8 flex gap-10">
        <div className="hidden w-64 shrink-0 flex-col gap-3 lg:flex">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-8 animate-pulse bg-surface" />
          ))}
        </div>
        <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <div className="aspect-square animate-pulse bg-surface" />
              <div className="h-[110px]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
