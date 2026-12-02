"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/admin/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";

/**
 * Pagination des tableaux de l'administration. Les adresses sont calculées par la page serveur
 * (pageHrefs[n - 1] = page n, sizeHrefs[taille] = première page avec cette taille).
 */
export default function DataPagination({
  page,
  pageCount,
  total,
  perPage,
  noun,
  firstHref,
  prevHref,
  nextHref,
  lastHref,
  sizeHrefs,
}: {
  page: number;
  pageCount: number;
  total: number;
  perPage: number;
  /** [singulier, pluriel] : « commande », « commandes » */
  noun: [string, string];
  firstHref: string;
  prevHref: string;
  nextHref: string;
  lastHref: string;
  sizeHrefs: Record<string, string>;
}) {
  const router = useRouter();
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);

  const nav = (href: string, label: string, icon: React.ReactNode, disabled: boolean, className?: string) =>
    disabled ? (
      <Button variant="outline" size="icon-sm" disabled aria-label={label} className={className}>
        {icon}
      </Button>
    ) : (
      <Button asChild variant="outline" size="icon-sm" className={className}>
        <Link href={href} aria-label={label} scroll={false}>
          {icon}
        </Link>
      </Button>
    );

  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="m-0 text-sm text-muted-foreground">
        {total === 0 ? `Aucun résultat` : `${from}–${to} sur ${total} ${total > 1 ? noun[1] : noun[0]}`}
      </p>
      <div className="flex flex-wrap items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Par page</span>
          <Select value={String(perPage)} onValueChange={(v) => router.replace(sizeHrefs[v], { scroll: false })}>
            <SelectTrigger size="sm" className="w-18" aria-label="Lignes par page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.keys(sizeHrefs).map((n) => (
                <SelectItem key={n} value={n}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span className="text-sm font-medium">
          Page {page} sur {pageCount}
        </span>
        <div className="flex items-center gap-1.5">
          {nav(firstHref, "Première page", <ChevronsLeft />, page <= 1, "hidden sm:inline-flex")}
          {nav(prevHref, "Page précédente", <ChevronLeft />, page <= 1)}
          {nav(nextHref, "Page suivante", <ChevronRight />, page >= pageCount)}
          {nav(lastHref, "Dernière page", <ChevronsRight />, page >= pageCount, "hidden sm:inline-flex")}
        </div>
      </div>
    </div>
  );
}
