import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CheckIcon, CloseIcon } from "../Icons";

// Briques communes aux pages liste (chaussures, accessoires) : les filtres sont de simples liens
// rendus côté serveur. Les combinaisons non indexées sont en nofollow pour que les robots ne les explorent pas.

type Target = { href: string; indexable: boolean };

export function FilterAnchor({ href, indexable, className, children, ...rest }: Target & { className: string; children: React.ReactNode } & React.AriaAttributes) {
  return (
    <Link href={href} scroll={false} rel={indexable ? undefined : "nofollow"} className={className} {...rest}>
      {children}
    </Link>
  );
}

export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-b border-line py-5 first:pt-0">
      <legend className="float-left mb-3 w-full text-base font-bold">{title}</legend>
      <div className="clear-left">{children}</div>
    </fieldset>
  );
}

export function CheckOption({ to, active, count, label, hint }: { to: Target; active: boolean; count: number; label: string; hint?: string }) {
  const t = useTranslations("listing");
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
        {active && <span className="sr-only"> {t("selected")}</span>}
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
    <FilterAnchor {...to} className="group flex min-h-10 items-center gap-3 text-ink hover:text-link">
      {box}
      {text}
    </FilterAnchor>
  );
}

/** Case de la grille des tailles : barrée quand elle ne donnerait aucun résultat. */
export function SizeCell({ to, active, count, label, ariaLabel }: { to: Target; active: boolean; count: number; label: string; ariaLabel: string }) {
  const t = useTranslations("listing");
  const cell = "flex h-10 items-center justify-center border px-1 text-sm font-semibold";
  if (count === 0 && !active)
    return (
      <span aria-disabled="true" className={`${cell} border-line text-muted line-through opacity-60`}>
        {label}
      </span>
    );
  return (
    <FilterAnchor
      {...to}
      aria-label={`${ariaLabel}${active ? ` ${t("selected")}` : ""}`}
      className={`${cell} ${active ? "border-teal bg-teal text-white" : "border-border bg-chip text-ink hover:border-teal"}`}
    >
      {label}
    </FilterAnchor>
  );
}

/** Filtres actifs, chacun retirable d'un clic, et « Tout effacer ». */
export function ActiveFilterChips({ chips, clear }: { chips: { id: string; label: string; to: Target }[]; clear: Target }) {
  const t = useTranslations("listing");
  if (chips.length === 0) return null;
  return (
    <ul aria-label={t("activeFilters")} className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
      {chips.map((c) => (
        <li key={c.id}>
          <FilterAnchor
            {...c.to}
            aria-label={t("removeFilter", { label: c.label })}
            className="flex items-center gap-1.5 rounded-full bg-surface py-1.5 pr-2.5 pl-3.5 text-sm font-semibold text-ink hover:bg-surface-hover"
          >
            {c.label}
            <CloseIcon size={14} />
          </FilterAnchor>
        </li>
      ))}
      <li>
        <FilterAnchor {...clear} className="link-hover px-2 text-sm font-semibold text-ink underline">
          {t("clearAll")}
        </FilterAnchor>
      </li>
    </ul>
  );
}

/** Pastilles de rayon au-dessus de la liste (terrains pour les chaussures, types pour les accessoires). */
export function PillNav({ label, pills }: { label: string; pills: { id: string; label: string; count: number; active: boolean; to: Target }[] }) {
  return (
    <nav aria-label={label} className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {pills.map((p) => (
        <FilterAnchor
          key={p.id}
          {...p.to}
          aria-current={p.active ? "true" : undefined}
          className={`shrink-0 rounded-full border px-5 py-2.5 font-semibold transition-colors ${
            p.active ? "border-deep bg-deep text-white" : "border-border bg-chip text-ink hover:bg-surface"
          }`}
        >
          {p.label}
          <span className={`ml-1.5 text-sm ${p.active ? "text-on-deep-muted" : "text-muted"}`}>{p.count}</span>
        </FilterAnchor>
      ))}
    </nav>
  );
}

// Même gabarit que la liste pendant le chargement, sans saut de mise en page.
export function ListingSkeleton({ heading, pills }: { heading: string; pills: number }) {
  return (
    <div aria-busy="true">
      <h1 className="m-0 text-[32px] font-bold tracking-[-0.02em] sm:text-[40px]">{heading}</h1>
      <div className="mt-5 flex gap-2">
        {Array.from({ length: pills }, (_, i) => (
          <span key={i} className="h-[46px] w-28 shrink-0 animate-pulse rounded-full bg-surface" />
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
