import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import NewProductForm from "@/components/admin/products/NewProductForm";
import { Button } from "@/components/admin/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { requireAdmin } from "@/server/auth";

export const metadata: Metadata = { title: "Nouveau produit" };

export default function NewProductPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/admin/produits">
          <ArrowLeft /> Produits
        </Link>
      </Button>
      <Card className="gap-5">
        <CardHeader>
          <CardTitle className="text-xl">Nouveau produit</CardTitle>
          <CardDescription>
            Le produit est créé hors ligne. Sur sa fiche, vous ajouterez ensuite ses coloris, tailles, stock et photos, puis le mettrez en
            ligne.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-96" />}>
            <Guarded />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}

async function Guarded() {
  await requireAdmin("/admin/produits/nouveau");
  return <NewProductForm />;
}
