"use client";

import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { FulfillmentBadge, PaymentBadge } from "@/components/admin/StatusBadges";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { formatAdminDate, orderListHref, type AdminOrderRow, type OrderListParams, type OrderSort } from "@/lib/admin/orders";
import { cn } from "@/lib/utils";

// Tableau des commandes (TanStack Table v9, rendu shadcn/ui). Pagination, tri et filtres sont faits
// côté serveur (Prisma) : le tableau n'affiche que la page reçue, et les en-têtes triables sont des
// liens qui changent l'URL (?tri=total&ordre=asc).

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, AdminOrderRow>();

const columns = helper.columns([
  helper.accessor("number", {
    header: "Commande",
    cell: (info) => (
      <Link href={`/admin/commandes/${info.row.original.id}`} className="font-semibold text-info hover:underline">
        {info.getValue()}
      </Link>
    ),
  }),
  helper.accessor("createdAt", {
    header: "Date",
    cell: (info) => <span className="tabular-nums">{formatAdminDate(info.getValue())}</span>,
  }),
  helper.accessor("customer", {
    header: "Client",
    cell: (info) => {
      const o = info.row.original;
      return (
        <div className="max-w-64 min-w-0">
          <div className="flex items-center gap-1.5 truncate font-medium">
            {info.getValue()}
            {o.hasAccount && <UserRound className="size-3.5 shrink-0 text-muted-foreground" aria-label="Client avec compte" />}
          </div>
          {o.email && <div className="truncate text-xs text-muted-foreground">{o.email}</div>}
        </div>
      );
    },
  }),
  helper.accessor("itemCount", {
    header: "Articles",
    cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
  }),
  helper.accessor("status", {
    header: "Paiement",
    cell: (info) => <PaymentBadge status={info.getValue()} />,
  }),
  helper.accessor("fulfillment", {
    header: "Expédition",
    cell: (info) => <FulfillmentBadge status={info.getValue()} payment={info.row.original.status} />,
  }),
  helper.accessor("total", {
    header: "Total",
    cell: (info) => <span className="font-semibold tabular-nums">{info.getValue()}</span>,
  }),
]);

/** Colonnes triables côté serveur, et la clé de tri de l'URL correspondante. */
const sortKeys: Partial<Record<string, OrderSort>> = { number: "numero", createdAt: "date", customer: "client", total: "total" };
const rightAligned = new Set(["total", "itemCount"]);

export default function OrdersTable({ rows, params }: { rows: AdminOrderRow[]; params: OrderListParams }) {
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
                        href={orderListHref({ ...params, sort, dir: active && params.dir === "desc" ? "asc" : "desc", page: 1 })}
                        scroll={false}
                        className={cn("inline-flex items-center gap-1 hover:text-foreground", !active && "text-muted-foreground")}
                      >
                        {label}
                        {active ? params.dir === "asc" ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" /> : <ArrowUpDown className="size-3.5 opacity-50" />}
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
                Aucune commande ne correspond à ces critères.
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                className="cursor-pointer"
                onClick={(e) => {
                  // Clic n'importe où sur la ligne = ouvrir la commande (sauf sur un lien)
                  if ((e.target as HTMLElement).closest("a")) return;
                  router.push(`/admin/commandes/${row.original.id}`);
                }}
              >
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id} className={cn("px-4 py-3", rightAligned.has(cell.column.id) && "text-right")}>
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
