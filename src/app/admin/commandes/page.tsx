import { Suspense } from "react";
import DataPagination from "@/components/admin/DataPagination";
import OrdersTable from "@/components/admin/orders/OrdersTable";
import OrdersToolbar from "@/components/admin/orders/OrdersToolbar";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { paginationHrefs } from "@/lib/admin/pagination";
import { orderListHref, PAGE_SIZES, parseOrderListParams } from "@/lib/admin/orders";
import { listAdminOrders } from "@/server/admin/orders";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Commandes" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function AdminOrdersPage({ searchParams }: Props) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <div>
        <h1 className="m-0 text-2xl font-bold tracking-tight">Commandes</h1>
        <p className="m-0 text-sm text-muted-foreground">Recherche, filtres et tri sont gardés dans l&apos;adresse de la page.</p>
      </div>
      <Suspense fallback={<OrdersSkeleton />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Orders({ searchParams }: Props) {
  await requireAdmin("/admin/commandes");
  const params = parseOrderListParams(await searchParams);
  const { rows, total, page, pageCount } = await listAdminOrders(params);
  const current = { ...params, page };
  return (
    <>
      <OrdersToolbar params={current} />
      <OrdersTable rows={rows} params={current} />
      <DataPagination
        page={page}
        pageCount={pageCount}
        total={total}
        perPage={params.perPage}
        noun={["commande", "commandes"]}
        {...paginationHrefs(current, pageCount, PAGE_SIZES, orderListHref)}
      />
    </>
  );
}

function OrdersSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <Skeleton className="h-9 w-full max-w-xl" />
      <Skeleton className="h-[480px] rounded-xl" />
    </div>
  );
}
