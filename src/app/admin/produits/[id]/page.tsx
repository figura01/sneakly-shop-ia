import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CloudinaryImage from "@/components/CloudinaryImage";
import {
  ColorwayInfoForm,
  DeleteColorwayButton,
  ImageManager,
  NewColorwayForm,
  SizesForm,
} from "@/components/admin/products/ColorwayForms";
import { PricesForm, ProductInfoForm, PublishToggle, StockForm } from "@/components/admin/products/ProductForms";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { formatAdminDate } from "@/lib/admin/orders";
import { defaultSizes, productTypeLabels, sizeGrids, sizeSystemLabels } from "@/lib/admin/products";
import { activityLabels, formatSize, LOW_STOCK, photoAlt, type Currency } from "@/lib/catalog";
import { getAdminProduct } from "@/server/admin/products";
import { requireAdmin } from "@/server/auth";
import { isCloudinaryUploadConfigured } from "@/server/cloudinary";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Produit" };

export default function AdminProductPage({ params }: Props) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/admin/produits">
          <ArrowLeft /> Produits
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[600px] rounded-xl" />}>
        <ProductDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ProductDetail({ params }: Props) {
  const { id } = await params;
  await requireAdmin(`/admin/produits/${id}`);
  const data = /^[a-z0-9]{20,40}$/.test(id) ? await getAdminProduct(id) : null;
  if (!data) notFound();
  const { product, reserved, sold } = data;

  const stocks = product.colorways.flatMap((c) => c.variants.map((v) => v.stock));
  const total = stocks.reduce((n, s) => n + Math.max(0, s), 0);
  const out = stocks.filter((s) => s <= 0).length;
  const low = stocks.filter((s) => s > 0 && s <= LOW_STOCK).length;
  const prices = Object.fromEntries(product.prices.map((p) => [p.currency, p])) as Partial<
    Record<Currency, { amountCents: number; compareAtCents: number | null }>
  >;
  const image = product.colorways.find((c) => c.images.length)?.images[0]?.url;
  const grid = sizeGrids[product.sizeSystem];
  const uploadEnabled = isCloudinaryUploadConfigured();
  const firstSizes = product.colorways.find((c) => c.variants.length)?.variants.map((v) => v.size);

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
          {image && <CloudinaryImage src={image} alt="" fill sizes="64px" className="object-contain" />}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 text-2xl font-bold tracking-tight">{product.name}</h1>
            {product.published ? <Badge variant="success">En ligne</Badge> : <Badge variant="secondary">Hors ligne</Badge>}
          </div>
          <p className="m-0 text-sm text-muted-foreground">
            {productTypeLabels[product.type]} · {activityLabels[product.activity]} · sortie le {formatAdminDate(product.releasedAt, false)} ·{" "}
            <span className="font-mono">/produit/{product.slug}</span>
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost">
            <Link href={`/produit/${product.slug}`} target="_blank">
              Voir sur la boutique <ExternalLink />
            </Link>
          </Button>
          <PublishToggle productId={product.id} published={product.published} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Stock total" value={String(total)} />
        <Stat label="Tailles en rupture" value={`${out} / ${stocks.length}`} tone={out > 0 ? "danger" : undefined} />
        <Stat label="Presque épuisées" value={String(low)} hint={`${LOW_STOCK} ou moins`} />
        <Stat label="Exemplaires vendus" value={String(sold)} hint="Commandes payées" />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
        <Card className="gap-4">
          <CardHeader>
            <CardTitle>Informations</CardTitle>
            <CardDescription>Visibles sur la fiche produit et dans les listes.</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Remonté quand la mise en ligne change par le bouton de l'en-tête : sinon l'interrupteur garderait
                l'ancien état et « Enregistrer » annulerait la mise en ligne */}
            <ProductInfoForm
              key={String(product.published)}
              product={{
                id: product.id,
                name: product.name,
                description: product.description,
                nameEn: product.nameEn,
                descriptionEn: product.descriptionEn,
                badge: product.badge,
                type: product.type,
                activity: product.activity,
                gender: product.gender,
                terrain: product.terrain,
                cushion: product.cushion,
                dropMm: product.dropMm,
                weightGrams: product.weightGrams,
                bestSeller: product.bestSeller,
                published: product.published,
              }}
            />
          </CardContent>
        </Card>
        <Card className="gap-4">
          <CardHeader>
            <CardTitle>Prix</CardTitle>
          </CardHeader>
          <CardContent>
            <PricesForm productId={product.id} prices={prices} />
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="stock-title" className="flex flex-col gap-4">
        <div>
          <h2 id="stock-title" className="m-0 text-lg font-bold">
            Coloris, tailles, stock et photos
          </h2>
          <p className="m-0 text-sm text-muted-foreground">
            Les exemplaires réservés (commande en attente de paiement) sont déjà déduits ; ils reviennent si le paiement n&apos;aboutit pas.
          </p>
        </div>
        {product.colorways.length === 0 && (
          <p className="m-0 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            Étape suivante : ajoutez un premier coloris avec ses tailles, puis son stock et ses photos. Le produit reste hors ligne
            jusqu&apos;à ce que vous le mettiez en ligne.
          </p>
        )}
        {product.colorways.map((c) => {
          const cwImage = c.images[0]?.url;
          const cwTotal = c.variants.reduce((n, v) => n + Math.max(0, v.stock), 0);
          return (
            <Card key={c.id} className="gap-4">
              <CardHeader className="flex flex-row flex-wrap items-center gap-3">
                <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">
                  {cwImage ? (
                    <CloudinaryImage src={cwImage} alt="" fill sizes="48px" className="object-contain" />
                  ) : (
                    <span className="block size-full" style={{ background: c.upperColor }} />
                  )}
                </div>
                <div>
                  <CardTitle>{c.name}</CardTitle>
                  <CardDescription>
                    Coloris {c.code} · {c.variants.length} taille{c.variants.length > 1 ? "s" : ""} · {cwTotal} en stock · {c.images.length} photo
                    {c.images.length > 1 ? "s" : ""}
                  </CardDescription>
                </div>
                <div className="ml-auto">
                  <DeleteColorwayButton colorwayId={c.id} name={c.name} />
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                {c.variants.length > 0 ? (
                  <StockForm
                    colorwayId={c.id}
                    variants={c.variants.map((v) => ({
                      id: v.id,
                      sku: v.sku,
                      label: formatSize(product.sizeSystem, v.size).replace(/^(Pointure|Taille) /, ""),
                      stock: v.stock,
                      reserved: reserved[v.id] ?? 0,
                    }))}
                  />
                ) : (
                  <p className="m-0 text-sm text-destructive">Aucune taille : cochez-en ci-dessous pour vendre ce coloris.</p>
                )}
                <div className="grid gap-6 border-t pt-5 lg:grid-cols-[1fr_minmax(280px,380px)]">
                  <div className="flex flex-col gap-2">
                    <h3 className="m-0 text-sm font-semibold">Photos</h3>
                    <ImageManager colorwayId={c.id} images={c.images.map((img, i) => ({ ...img, alt: photoAlt("fr", product.name, c.name, i) }))} uploadEnabled={uploadEnabled} />
                  </div>
                  <div className="flex flex-col gap-6">
                    <div className="flex flex-col gap-2">
                      <h3 className="m-0 text-sm font-semibold">Tailles proposées</h3>
                      <SizesForm
                        colorwayId={c.id}
                        grid={grid}
                        sizes={c.variants.map((v) => v.size)}
                        inStock={c.variants.filter((v) => v.stock > 0).map((v) => v.size)}
                      />
                    </div>
                    <ColorwayInfoForm colorwayId={c.id} name={c.name} nameEn={c.nameEn} upperColor={c.upperColor} logoColor={c.logoColor} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        <Card className="gap-4">
          <CardHeader>
            <CardTitle>Ajouter un coloris</CardTitle>
            <CardDescription>
              {sizeSystemLabels[product.sizeSystem]}. Les tailles démarrent avec un stock de 0 ; les couleurs servent à la silhouette affichée
              tant qu&apos;il n&apos;y a pas de photo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NewColorwayForm productId={product.id} grid={grid} defaultSizes={firstSizes ?? defaultSizes(product.sizeSystem, product.gender)} />
          </CardContent>
        </Card>
      </section>
    </>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "danger" }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="px-5">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className={tone === "danger" ? "text-xl font-bold text-destructive tabular-nums" : "text-xl font-bold tabular-nums"}>{value}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}
