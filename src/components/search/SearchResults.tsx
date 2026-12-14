import Form from "next/form";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { DEFAULT_CURRENCY } from "@/lib/catalog";
import { sortOptions } from "@/lib/listing";
import { matchRayonLinks, parseSearchParams, popularSearches, rayonOptions, runSearch, searchHref, summaryForQuery, type SearchParams } from "@/lib/search";
import { getSearchCatalog } from "@/server/products";
import { ChevronRightIcon, SearchIcon } from "../Icons";
import { PillNav } from "../listing/FilterControls";
import SortSelect from "../listing/SortSelect";
import ProductCard from "../ProductCard";

const currency = DEFAULT_CURRENCY; // le sélecteur de devise viendra plus tard (cookie)

// Les combinaisons de recherche ne sont jamais indexées : liens en nofollow.
const target = (p: SearchParams) => ({ href: searchHref(p), indexable: false });

function SearchForm({ q }: { q: string }) {
  return (
    <Form action="/recherche" role="search" className="flex max-w-[720px] gap-2">
      <div className="relative flex-1">
        <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
          <SearchIcon />
        </span>
        {/* key : le champ reprend la requête de l'URL après chaque recherche */}
        <input
          key={q}
          type="search"
          name="q"
          defaultValue={q}
          required
          minLength={2}
          maxLength={80}
          enterKeyHint="search"
          autoComplete="off"
          placeholder="Modèle, terrain, couleur…"
          aria-label="Rechercher un produit"
          className="h-14 w-full rounded-full border-2 border-ink bg-chip pr-4 pl-12 text-lg font-semibold text-ink placeholder:font-normal placeholder:text-muted focus:border-teal focus:outline-none"
        />
      </div>
      <button type="submit" className="h-14 shrink-0 cursor-pointer rounded-full bg-teal px-6 font-bold text-white hover:opacity-90">
        Rechercher
      </button>
    </Form>
  );
}

function PopularSearches({ title }: { title: string }) {
  return (
    <section className="mt-8">
      <h2 className="m-0 mb-3 text-sm font-bold tracking-[0.08em] text-muted uppercase">{title}</h2>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {popularSearches.map((s) => (
          <li key={s}>
            <Link href={searchHref({ q: s })} rel="nofollow" className="inline-flex rounded-full border border-border bg-chip px-4 py-2 font-semibold text-ink hover:bg-surface">
              {s}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function SearchResults({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = parseSearchParams(await searchParams);
  const { q } = params;

  if (!q) {
    return (
      <>
        <h1 className="mt-2 mb-6 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">Rechercher</h1>
        <SearchForm q="" />
        <PopularSearches title="Recherches populaires" />
      </>
    );
  }

  let catalog: Awaited<ReturnType<typeof getSearchCatalog>>;
  try {
    catalog = await getSearchCatalog({ currency });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Recherche indisponible :", error);
    return (
      <>
        <h1 className="mt-2 mb-6 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">Résultats pour « {q} »</h1>
        <p className="bg-warm p-6">Le catalogue est momentanément indisponible. Réessayez dans quelques instants.</p>
      </>
    );
  }

  const { tokens, results, total, rayonCounts } = runSearch(catalog, params);
  const links = matchRayonLinks(tokens);
  const sort = <SortSelect value={params.tri} options={sortOptions.map((o) => ({ ...o, href: searchHref({ ...params, tri: o.slug }) }))} />;

  return (
    <>
      <SearchForm q={q} />

      <div className="mt-8 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="m-0 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">Résultats pour « {q} »</h1>
        <span className="text-muted" aria-live="polite">
          {results.length} {results.length > 1 ? "produits" : "produit"}
        </span>
      </div>

      {links.length > 0 && (
        <nav aria-label="Rayons correspondants" className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="text-sm font-semibold text-muted">Voir aussi le rayon</span>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex items-center gap-1 font-semibold text-link underline-offset-4 hover:underline">
              {l.label}
              <ChevronRightIcon size={16} />
            </Link>
          ))}
        </nav>
      )}

      {total === 0 ? (
        <div className="mt-8 bg-surface p-8">
          <p className="m-0 text-xl font-bold">Aucun produit ne correspond à votre recherche.</p>
          <p className="mt-1 mb-5 text-muted">Vérifiez l&apos;orthographe, essayez un mot plus court ou un terrain (route, trail…).</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/running" className="rounded-full bg-teal px-6 py-3 font-bold text-white hover:opacity-90">
              Voir les chaussures
            </Link>
            <Link href="/accessoires" className="rounded-full border border-border bg-chip px-6 py-3 font-bold text-ink hover:bg-surface-hover">
              Voir les accessoires
            </Link>
          </div>
          <PopularSearches title="Recherches populaires" />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <PillNav
              label="Rayon"
              pills={[
                { id: "tout", label: "Tout", count: total, active: params.rayon === null, to: target({ ...params, rayon: null }) },
                ...rayonOptions
                  .filter((r) => rayonCounts[r.slug] > 0 || params.rayon === r.slug)
                  .map((r) => ({
                    id: r.slug,
                    label: r.label,
                    count: rayonCounts[r.slug],
                    active: params.rayon === r.slug,
                    to: target({ ...params, rayon: params.rayon === r.slug ? null : r.slug }),
                  })),
              ]}
            />
            {sort}
          </div>

          {results.length > 0 ? (
            <section aria-label="Résultats" className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
              {results.map((r) => (
                <ProductCard key={r.summary.slug} product={summaryForQuery(r.summary, r.colorways, tokens)} />
              ))}
            </section>
          ) : (
            <p className="mt-8">
              Rien dans ce rayon.{" "}
              <Link href={searchHref({ ...params, rayon: null })} rel="nofollow" className="font-semibold text-link underline">
                Voir les {total} résultats
              </Link>
            </p>
          )}
        </>
      )}
    </>
  );
}

export function SearchResultsSkeleton() {
  return (
    <div aria-busy="true">
      <div className="h-14 max-w-[720px] animate-pulse rounded-full bg-surface" />
      <div className="mt-8 h-12 w-80 animate-pulse bg-surface" />
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <div className="aspect-square animate-pulse bg-surface" />
            <div className="h-[110px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
