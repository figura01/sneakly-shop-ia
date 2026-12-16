"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import type { SearchSuggestions } from "@/app/api/recherche/route";
import { useCurrency } from "@/stores/currency";
import { catalogText } from "@/i18n/catalog-text";
import { getPathname, Link, useRouter } from "@/i18n/navigation";
import type { ProductSummary } from "@/lib/catalog";
import { cleanQuery, MIN_QUERY_LENGTH, popularSearches, searchHref } from "@/lib/search";
import CloudinaryImage from "../CloudinaryImage";
import { ChevronRightIcon, CloseIcon, SearchIcon } from "../Icons";
import ShoeSilhouette from "../ShoeSilhouette";

const DEBOUNCE_MS = 180;

/** La valeur, une fois que l'utilisateur a cessé de taper depuis `ms`. */
function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

function useSuggestions(q: string) {
  const query = useDebounced(cleanQuery(q), DEBOUNCE_MS);
  const currency = useCurrency();
  const locale = useLocale();
  return useQuery({
    queryKey: ["recherche", currency, locale, query],
    enabled: query.length >= MIN_QUERY_LENGTH,
    placeholderData: keepPreviousData, // garde les résultats précédents pendant la frappe, sans clignoter
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/recherche?${new URLSearchParams({ q: query, devise: currency, langue: locale })}`, { signal });
      if (!res.ok) throw new Error(`Recherche : HTTP ${res.status}`);
      return (await res.json()) as SearchSuggestions;
    },
  });
}

const iconBtn = "flex h-11 w-11 cursor-pointer items-center justify-center text-ink";

/**
 * Loupe du header + panneau de recherche qui descend du haut de l'écran.
 * Suggestions pendant la frappe (rayons et produits), flèches haut / bas pour les parcourir,
 * Entrée pour ouvrir la suggestion choisie ou la page de résultats /recherche?q=…
 * <dialog> modal comme les tiroirs : focus piégé, fond inerte, Échap pour fermer.
 */
export default function SearchOverlay() {
  const t = useTranslations("search");
  const locale = useLocale();
  const popular = popularSearches[locale] ?? popularSearches.fr;
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const router = useRouter();
  const ids = useId();
  const listId = `${ids}-list`;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.select();
    }
    if (!open && dialog.open) dialog.close();
    // Page masquée par une navigation (Next.js garde les pages quittées, cachées) : ne pas laisser
    // une <dialog> modale ouverte, elle deviendrait un calque invisible qui bloque tout le site.
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  const { data, isFetching, isError } = useSuggestions(q);
  const typed = cleanQuery(q);
  const ready = typed.length >= MIN_QUERY_LENGTH;
  const result = ready && data ? data : null;

  // Options parcourues au clavier, dans l'ordre d'affichage
  const options: { id: string; href: string }[] = result
    ? [
        ...result.links.map((l, i) => ({ id: `${ids}-l${i}`, href: l.href })),
        ...result.products.map((p) => ({ id: `${ids}-p${p.slug}`, href: p.href ?? `/produit/${p.slug}` })),
      ]
    : [];
  const activeOption = active >= 0 && active < options.length ? options[active] : undefined;

  const close = () => setOpen(false);
  const go = (href: string) => {
    close();
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Échap ferme le panneau d'un coup (sinon le champ « search » se vide d'abord)
    if (e.key === "Escape") {
      e.preventDefault();
      return close();
    }
    if (options.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    }
  };

  const optionClass = (id: string) => (activeOption?.id === id ? "bg-surface" : "");

  return (
    <>
      <button type="button" aria-label={t("open")} aria-haspopup="dialog" onClick={() => setOpen(true)} className={iconBtn}>
        <SearchIcon />
      </button>
      <dialog
        ref={ref}
        aria-label={t("panel")}
        onClose={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // clic sur le fond
        }}
        className="search-panel fixed inset-x-0 top-0 m-0 max-h-dvh w-full max-w-none overflow-y-auto bg-bg p-0 text-ink shadow-2xl backdrop:bg-[#001f1f]/60"
      >
        <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-8 sm:px-8 lg:pt-5">
          <form
            role="search"
            action={getPathname({ href: "/recherche", locale })}
            onSubmit={(e) => {
              e.preventDefault();
              if (activeOption) return go(activeOption.href);
              if (typed) go(searchHref({ q: typed }));
            }}
            className="flex items-center gap-2 sm:gap-4"
          >
            <div className="relative flex-1">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
                <SearchIcon />
              </span>
              <input
                ref={inputRef}
                type="search"
                name="q"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(-1);
                }}
                onKeyDown={onKeyDown}
                placeholder={t("placeholder")}
                autoComplete="off"
                enterKeyHint="search"
                maxLength={80}
                role="combobox"
                aria-label={t("open")}
                aria-expanded={options.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={activeOption?.id}
                className="h-14 w-full rounded-full border-2 border-ink bg-chip pr-12 pl-12 text-lg font-semibold text-ink placeholder:font-normal placeholder:text-muted focus:border-teal focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {q && (
                <button
                  type="button"
                  aria-label={t("clear")}
                  onClick={() => {
                    setQ("");
                    inputRef.current?.focus();
                  }}
                  className="absolute top-1/2 right-2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center text-muted hover:text-ink"
                >
                  <CloseIcon size={18} />
                </button>
              )}
            </div>
            <button type="button" onClick={close} className="h-11 shrink-0 cursor-pointer px-2 font-semibold text-ink underline-offset-4 hover:underline">
              {t("close")}
            </button>
          </form>

          <div id={listId} role="listbox" aria-label={t("suggestions")} className="mt-6">
            {!ready ? (
              <section>
                <h2 className="m-0 mb-3 text-sm font-bold tracking-[0.08em] text-muted uppercase">{t("popular")}</h2>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {popular.map((s) => (
                    <li key={s}>
                      <Link
                        href={searchHref({ q: s })}
                        onClick={close}
                        className="inline-flex rounded-full border border-border bg-chip px-4 py-2 font-semibold text-ink hover:bg-surface"
                      >
                        {s}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : isError && !result ? (
              <p className="m-0 bg-warm p-4">{t("unavailable")}</p>
            ) : !result ? (
              <p className="m-0 text-muted" aria-live="polite">
                {t("searching")}
              </p>
            ) : result.total === 0 && result.links.length === 0 ? (
              <div aria-live="polite">
                <p className="m-0 text-lg">
                  {t.rich("noMatch", { query: result.query, strong: (chunks) => <strong>{chunks}</strong> })}
                </p>
                <p className="mt-1 mb-4 text-muted">{t("noMatchHint")}</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {popular.map((s) => (
                    <li key={s}>
                      <Link href={searchHref({ q: s })} onClick={close} className="inline-flex rounded-full border border-border bg-chip px-4 py-2 font-semibold text-ink hover:bg-surface">
                        {s}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className={`grid gap-6 lg:grid-cols-[260px_1fr] lg:gap-10 ${isFetching ? "opacity-70" : ""}`}>
                {result.links.length > 0 && (
                  <section role="group" aria-label={t("departments")}>
                    <h2 className="m-0 mb-2 text-sm font-bold tracking-[0.08em] text-muted uppercase">{t("departments")}</h2>
                    <ul className="m-0 list-none p-0">
                      {result.links.map((l, i) => {
                        const id = `${ids}-l${i}`;
                        return (
                          <li key={l.href} id={id} role="option" aria-selected={activeOption?.id === id}>
                            <Link
                              href={l.href}
                              tabIndex={-1}
                              onClick={close}
                              onMouseEnter={() => setActive(i)}
                              className={`flex min-h-11 items-center justify-between gap-2 px-2 font-semibold text-ink hover:text-link ${optionClass(id)}`}
                            >
                              {t(`links.${l.key}`)}
                              <ChevronRightIcon size={18} />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
                <section role="group" aria-label={t("products")} className={result.links.length === 0 ? "lg:col-span-2" : ""}>
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <h2 className="m-0 text-sm font-bold tracking-[0.08em] text-muted uppercase" aria-live="polite">
                      {t("productCount", { count: result.total })}
                    </h2>
                    {result.total > 0 && (
                      <Link href={searchHref({ q: result.query })} onClick={close} className="font-semibold text-link underline-offset-4 hover:underline">
                        {t("seeAll")}
                      </Link>
                    )}
                  </div>
                  {result.total === 0 ? (
                    <p className="m-0 text-muted">{t("noProductButLinks", { query: result.query })}</p>
                  ) : (
                    <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-1 p-0 sm:grid-cols-2 xl:grid-cols-3">
                      {result.products.map((p, i) => {
                        const id = `${ids}-p${p.slug}`;
                        return (
                          <li key={p.slug} id={id} role="option" aria-selected={activeOption?.id === id}>
                            <SuggestionRow product={p} highlight={activeOption?.id === id} onSelect={close} onHover={() => setActive(result.links.length + i)} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {result.total > result.products.length && (
                    <Link
                      href={searchHref({ q: result.query })}
                      onClick={close}
                      className="mt-5 inline-flex h-12 items-center rounded-full bg-teal px-6 font-bold text-white hover:opacity-90"
                    >
                      {t("seeCount", { count: result.total })}
                    </Link>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

function SuggestionRow({ product: p, highlight, onSelect, onHover }: { product: ProductSummary; highlight: boolean; onSelect: () => void; onHover: () => void }) {
  const c = catalogText(useTranslations("catalog"), useLocale());
  const category = c.category(p.activity, p.gender);
  const terrain = p.terrain && c.terrain(p.terrain);
  return (
    <Link
      href={p.href ?? `/produit/${p.slug}`}
      tabIndex={-1}
      onClick={onSelect}
      onMouseEnter={onHover}
      className={`flex items-center gap-4 p-2 text-ink transition-colors hover:bg-surface ${highlight ? "bg-surface" : ""}`}
    >
      <span className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden bg-surface">
        {p.image ? (
          <CloudinaryImage src={p.image.url} alt="" fill sizes="80px" className="object-cover" />
        ) : (
          <ShoeSilhouette upper={p.upperColor} logo={p.logoColor} />
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[17px] font-bold">{p.name}</span>
        <span className="truncate text-sm text-muted">{terrain && !category.startsWith(terrain) ? `${category} · ${terrain}` : category}</span>
        {p.price && (
          <span className="flex gap-2 font-bold">
            {c.price(p.price.cents, p.price.currency)}
            {p.price.compareAtCents && <s className="font-normal text-muted">{c.price(p.price.compareAtCents, p.price.currency)}</s>}
          </span>
        )}
      </span>
    </Link>
  );
}
