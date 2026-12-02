import { FileDown } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import DataPagination from "@/components/admin/DataPagination";
import InvoicesToolbar from "@/components/admin/invoices/InvoicesToolbar";
import { Button } from "@/components/admin/ui/button";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { INVOICE_PAGE_SIZES, invoiceListHref, parseInvoiceListParams } from "@/lib/admin/invoices";
import { formatAdminDate } from "@/lib/admin/orders";
import { paginationHrefs } from "@/lib/admin/pagination";
import { formatPrice } from "@/lib/catalog";
import { countPaidOrdersWithoutInvoice, listAdminInvoices } from "@/server/admin/invoices";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Factures" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function AdminInvoicesPage({ searchParams }: Props) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <div>
        <h1 className="m-0 text-2xl font-bold tracking-tight">Factures</h1>
        <p className="m-0 text-sm text-muted-foreground">
          Émises automatiquement au paiement, numérotées sans trou par année. Une facture émise ne se modifie plus.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-[520px] rounded-xl" />}>
        <Invoices searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Invoices({ searchParams }: Props) {
  await requireAdmin("/admin/factures");
  const params = parseInvoiceListParams(await searchParams);
  const [{ rows, total, page, pageCount, years }, missing] = await Promise.all([listAdminInvoices(params), countPaidOrdersWithoutInvoice()]);
  const current = { ...params, page };
  return (
    <>
      <InvoicesToolbar params={current} years={years} missing={missing} />
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-4">Facture</TableHead>
              <TableHead className="px-4">Émise le</TableHead>
              <TableHead className="px-4">Commande</TableHead>
              <TableHead className="px-4">Client</TableHead>
              <TableHead className="px-4 text-right">HT</TableHead>
              <TableHead className="px-4 text-right">TVA</TableHead>
              <TableHead className="px-4 text-right">TTC</TableHead>
              <TableHead className="px-4">
                <span className="sr-only">PDF</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  Aucune facture.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="px-4 py-3 font-mono font-semibold">{r.number}</TableCell>
                  <TableCell className="px-4 tabular-nums">{formatAdminDate(r.issuedAt, false)}</TableCell>
                  <TableCell className="px-4">
                    <Link href={`/admin/commandes/${r.orderId}`} className="font-semibold text-info hover:underline">
                      {r.orderNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-56 truncate px-4">{r.customer}</TableCell>
                  <TableCell className="px-4 text-right tabular-nums">{formatPrice(r.baseCents, r.currency)}</TableCell>
                  <TableCell className="px-4 text-right tabular-nums">{formatPrice(r.vatCents, r.currency)}</TableCell>
                  <TableCell className="px-4 text-right font-semibold tabular-nums">{formatPrice(r.totalCents, r.currency)}</TableCell>
                  <TableCell className="px-4 text-right">
                    <Button asChild variant="ghost" size="sm">
                      <a href={`/admin/commandes/${r.orderId}/facture`} target="_blank" rel="noreferrer">
                        <FileDown /> PDF
                      </a>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <DataPagination
        page={page}
        pageCount={pageCount}
        total={total}
        perPage={params.perPage}
        noun={["facture", "factures"]}
        {...paginationHrefs(current, pageCount, INVOICE_PAGE_SIZES, invoiceListHref)}
      />
    </>
  );
}
