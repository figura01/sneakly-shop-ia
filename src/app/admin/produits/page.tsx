import { Download, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/admin/ui/button";
import DataPagination from "@/components/admin/DataPagination";
import ProductsTable from "@/components/admin/products/ProductsTable";
import ProductsToolbar from "@/components/admin/products/ProductsToolbar";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { paginationHrefs } from "@/lib/admin/pagination";
import { parseProductListParams, PRODUCT_PAGE_SIZES, productListHref } from "@/lib/admin/products";
import { listAdminProducts } from "@/server/admin/products";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Produits" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function AdminProductsPage({ searchParams }: Props) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-bold tracking-tight">Produits et stock</h1>
          <p className="m-0 text-sm text-muted-foreground">Stock total = somme des tailles de tous les coloris.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="/admin/produits/export?format=csv" download title="Catalogue complet, une ligne par taille (Excel)">
              <Download /> Exporter CSV
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href="/admin/produits/export?format=xml" download title="Catalogue complet en XML">
              <Download /> XML
            </a>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/produits/import">
              <Upload /> Importer
            </Link>
          </Button>
          <Button asChild>
            <Link href="/admin/produits/nouveau">
              <Plus /> Nouveau produit
            </Link>
          </Button>
        </div>
      </div>
      <Suspense fallback={<ProductsSkeleton />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Products({ searchParams }: Props) {
  await requireAdmin("/admin/produits");
  const params = parseProductListParams(await searchParams);
  const { rows, total, page, pageCount } = await listAdminProducts(params);
  const current = { ...params, page };
  return (
    <>
      <ProductsToolbar params={current} />
      <ProductsTable rows={rows} params={current} />
      <DataPagination
        page={page}
        pageCount={pageCount}
        total={total}
        perPage={params.perPage}
        noun={["produit", "produits"]}
        {...paginationHrefs(current, pageCount, PRODUCT_PAGE_SIZES, productListHref)}
      />
    </>
  );
}

function ProductsSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <Skeleton className="h-9 w-full max-w-xl" />
      <Skeleton className="h-[480px] rounded-xl" />
    </div>
  );
}
