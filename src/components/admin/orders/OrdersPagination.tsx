"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/admin/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import { orderListHref, PAGE_SIZES, type OrderListParams } from "@/lib/admin/orders";

export default function OrdersPagination({ params, page, pageCount, total }: { params: OrderListParams; page: number; pageCount: number; total: number }) {
  const router = useRouter();
  const from = total === 0 ? 0 : (page - 1) * params.perPage + 1;
  const to = Math.min(total, page * params.perPage);
  const href = (p: number) => orderListHref({ ...params, page: p });

  const nav = (target: number, label: string, icon: React.ReactNode, disabled: boolean, className?: string) =>
    disabled ? (
      <Button variant="outline" size="icon-sm" disabled aria-label={label} className={className}>
        {icon}
      </Button>
    ) : (
      <Button asChild variant="outline" size="icon-sm" className={className}>
        <Link href={href(target)} aria-label={label} scroll={false}>
          {icon}
        </Link>
      </Button>
    );

  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="m-0 text-sm text-muted-foreground">
        {total === 0 ? "Aucune commande" : `${from}–${to} sur ${total} commande${total > 1 ? "s" : ""}`}
      </p>
      <div className="flex flex-wrap items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Par page</span>
          <Select value={String(params.perPage)} onValueChange={(v) => router.replace(orderListHref({ ...params, perPage: Number(v), page: 1 }), { scroll: false })}>
            <SelectTrigger size="sm" className="w-18" aria-label="Commandes par page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((n) => (
                <SelectItem key={n} value={String(n)}>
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
          {nav(1, "Première page", <ChevronsLeft />, page <= 1, "hidden sm:inline-flex")}
          {nav(page - 1, "Page précédente", <ChevronLeft />, page <= 1)}
          {nav(page + 1, "Page suivante", <ChevronRight />, page >= pageCount)}
          {nav(pageCount, "Dernière page", <ChevronsRight />, page >= pageCount, "hidden sm:inline-flex")}
        </div>
      </div>
    </div>
  );
}
