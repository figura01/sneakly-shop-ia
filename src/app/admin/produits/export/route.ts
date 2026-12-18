import { catalogToCsv, catalogToXml } from "@/lib/admin/catalog-format";
import { requireAdmin } from "@/server/auth";
import { exportCatalog } from "@/server/admin/catalog";

// Export du catalogue complet (produits, coloris, tailles, stock, prix, photos) :
// /admin/produits/export?format=csv (une ligne par taille, s'ouvre dans Excel) ou ?format=xml.
// Le fichier peut être modifié puis réimporté depuis /admin/produits/import.
export async function GET(request: Request) {
  await requireAdmin("/admin/produits");
  const format = new URL(request.url).searchParams.get("format") === "xml" ? "xml" : "csv";
  const products = await exportCatalog();
  const day = new Date().toISOString().slice(0, 10);
  const body = format === "xml" ? catalogToXml(products) : catalogToCsv(products);
  return new Response(body, {
    headers: {
      "Content-Type": format === "xml" ? "application/xml; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="catalogue-sneakly-${day}.${format}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
