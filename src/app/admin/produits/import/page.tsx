import { ArrowLeft, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CatalogImport from "@/components/admin/products/CatalogImport";
import { Button } from "@/components/admin/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { ALLOWED_VALUES, COLORWAY_FIELDS, PRODUCT_FIELDS, VARIANT_FIELDS } from "@/lib/admin/catalog-format";
import { requireAdmin } from "@/server/auth";

export const metadata: Metadata = { title: "Importer le catalogue" };

export default function CatalogImportPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/admin/produits">
          <ArrowLeft /> Produits
        </Link>
      </Button>
      <Card className="gap-5">
        <CardHeader>
          <CardTitle className="text-xl">Importer le catalogue</CardTitle>
          <CardDescription>
            Crée les nouveaux produits, coloris et tailles, et met à jour ceux qui existent (repérés par leur slug, leur code coloris et leur
            taille). Rien n&apos;est supprimé. Un aperçu s&apos;affiche avant toute écriture.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-24" />}>
            <Guarded />
          </Suspense>
        </CardContent>
      </Card>

      <Card className="gap-4">
        <CardHeader>
          <CardTitle className="text-base">Format des fichiers</CardTitle>
          <CardDescription>
            Le plus simple : exportez le catalogue, modifiez le fichier, réimportez-le.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <a href="/admin/produits/export?format=csv" download>
                <Download /> Exporter en CSV
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href="/admin/produits/export?format=xml" download>
                <Download /> Exporter en XML
              </a>
            </Button>
          </div>
          <ul className="m-0 flex flex-col gap-1.5 pl-5">
            <li>
              <strong>CSV</strong> : une ligne par taille, séparateur « ; » (la virgule est aussi acceptée). Les champs du produit et du
              coloris sont répétés sur chaque ligne ; ils sont lus sur la première ligne, une cellule vide plus bas est ignorée.
            </li>
            <li>
              <strong>XML</strong> : <code>&lt;catalogue&gt;&lt;produit slug=&quot;…&quot;&gt;</code> avec les mêmes champs en éléments,{" "}
              <code>&lt;prix devise=&quot;EUR&quot; barre=&quot;179.00&quot;&gt;149.00&lt;/prix&gt;</code>, puis{" "}
              <code>&lt;coloris code=&quot;001&quot;&gt;</code> avec <code>&lt;photos&gt;&lt;photo&gt;…</code> et{" "}
              <code>&lt;taille valeur=&quot;42&quot; sku=&quot;…&quot; stock=&quot;5&quot;/&gt;</code>.
            </li>
            <li>
              Une colonne (ou un élément) <strong>absente</strong> ne change rien : un fichier <code>slug ; coloris_code ; taille ; stock</code>{" "}
              suffit pour mettre à jour le stock. Présente mais <strong>vide</strong>, elle efface un champ facultatif (un prix vide ne change
              rien).
            </li>
            <li>
              Le <strong>stock</strong> du fichier remplace le stock disponible. La colonne <strong>photos</strong> remplace la liste des
              photos du coloris (les fichiers restent sur Cloudinary). Un nouveau produit est créé hors ligne sauf{" "}
              <code>en_ligne = oui</code>.
            </li>
          </ul>
          <div className="flex flex-col gap-1">
            <p className="m-0 font-medium">Colonnes</p>
            <p className="m-0 font-mono text-xs break-words text-muted-foreground">
              {[...PRODUCT_FIELDS, ...COLORWAY_FIELDS, ...VARIANT_FIELDS].join(" ; ")}
            </p>
          </div>
          <table className="w-full border-collapse text-left text-xs">
            <tbody>
              {ALLOWED_VALUES.map((v) => (
                <tr key={v.field} className="border-t">
                  <th className="py-1.5 pr-3 font-mono font-medium whitespace-nowrap">{v.field}</th>
                  <td className="py-1.5 text-muted-foreground">{v.values}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

async function Guarded() {
  await requireAdmin("/admin/produits/import");
  return <CatalogImport />;
}
