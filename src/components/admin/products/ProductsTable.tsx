"use client";

import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import CloudinaryImage from "@/components/CloudinaryImage";
import { Badge } from "@/components/admin/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { formatAdminDate } from "@/lib/admin/orders";
import { productListHref, productTypeLabels, type AdminProductRow, type ProductListParams, type ProductSort } from "@/lib/admin/products";
import { activityLabels } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Tableau des produits (TanStack Table v9, rendu shadcn/ui). Tri, filtres et pagination côté serveur.

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, AdminProductRow>();

const columns = helper.columns([
  helper.accessor("name", {
    header: "Produit",
    cell: (info) => {
      const p = info.row.original;
      return (
        <div className="flex items-center gap-3">
          <div className="relative size-11 shrink-0 overflow-hidden rounded-md bg-muted">
            {p.image && <CloudinaryImage src={p.image} alt="" fill sizes="44px" className="object-contain" />}
          </div>
          <div className="min-w-0">
            <Link href={`/admin/produits/${p.id}`} className="font-semibold hover:underline">
              {info.getValue()}
            </Link>
            <div className="text-xs text-muted-foreground">
              {productTypeLabels[p.type]} · {activityLabels[p.activity]}
            </div>
          </div>
        </div>
      );
    },
  }),
  helper.accessor("colorways", {
    header: "Coloris",
    cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
  }),
  helper.accessor("stock", {
    header: "Stock",
    cell: (info) => {
      const p = info.row.original;
      return (
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-semibold tabular-nums">{info.getValue()}</span>
          {p.outOfStock > 0 ? (
            <span className="text-xs text-destructive">
              {p.outOfStock}/{p.sizes} taille{p.outOfStock > 1 ? "s" : ""} en rupture
            </span>
          ) : p.lowStock > 0 ? (
            <span className="text-xs text-warning-foreground">{p.lowStock} presque épuisée{p.lowStock > 1 ? "s" : ""}</span>
          ) : null}
        </div>
      );
    },
  }),
  helper.accessor("price", {
    header: "Prix",
    cell: (info) => <span className="tabular-nums">{info.getValue() ?? "—"}</span>,
  }),
  helper.accessor("releasedAt", {
    header: "Sortie",
    cell: (info) => <span className="tabular-nums">{formatAdminDate(info.getValue(), false)}</span>,
  }),
  helper.accessor("published", {
    header: "Boutique",
    cell: (info) => (info.getValue() ? <Badge variant="success">En ligne</Badge> : <Badge variant="secondary">Hors ligne</Badge>),
  }),
]);

const sortKeys: Partial<Record<string, ProductSort>> = { name: "nom", stock: "stock", price: "prix", releasedAt: "sortie" };
const rightAligned = new Set(["stock", "price", "colorways"]);

export default function ProductsTable({ rows, params }: { rows: AdminProductRow[]; params: ProductListParams }) {
  const router = useRouter();
  const data = useMemo(() => rows, [rows]);
  const table = useTable({ features, columns, data, getRowId: (row) => row.id });

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="hover:bg-transparent">
              {group.headers.map((header) => {
                const sort = sortKeys[header.column.id];
                const active = sort === params.sort;
                const label = <table.FlexRender header={header} />;
                return (
                  <TableHead
                    key={header.id}
                    className={cn("px-4", rightAligned.has(header.column.id) && "text-right")}
                    aria-sort={active ? (params.dir === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {sort ? (
                      <Link
                        href={productListHref({ ...params, sort, dir: active ? (params.dir === "desc" ? "asc" : "desc") : sort === "nom" ? "asc" : "desc", page: 1 })}
                        scroll={false}
                        className={cn("inline-flex items-center gap-1 hover:text-foreground", !active && "text-muted-foreground")}
                      >
                        {label}
                        {active ? (
                          params.dir === "asc" ? (
                            <ArrowUp className="size-3.5" />
                          ) : (
                            <ArrowDown className="size-3.5" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-50" />
                        )}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">{label}</span>
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                Aucun produit ne correspond à ces critères.
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                className="cursor-pointer"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a")) return;
                  router.push(`/admin/produits/${row.original.id}`);
                }}
              >
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id} className={cn("px-4 py-2.5", rightAligned.has(cell.column.id) && "text-right")}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
