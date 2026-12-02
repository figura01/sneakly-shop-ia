import type { Metadata } from "next";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import ProductCarousel from "@/components/ProductCarousel";
import ProductView from "@/components/product/ProductView";
import PromoBar from "@/components/PromoBar";
import {
  activityLabels,
  cushionLabels,
  DEFAULT_CURRENCY,
  genderLabels,
  terrainLabels,
  type Activity,
  type ColorwayDetail,
  type ProductType,
} from "@/lib/catalog";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { absoluteUrl } from "@/lib/site";
import { getProductBySlug, getRelatedProducts } from "@/server/products";

// Typé à la main (voir /running) : PageProps<…> n'est généré qu'au build, après la vérification des types en CI.
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const currency = DEFAULT_CURRENCY; // le sélecteur de devise viendra plus tard (cookie)

// Univers qui ont une page liste ; les autres renvoient vers l'accueil dans le fil d'Ariane.
const listingFor: Partial<Record<Activity, { href: string; label: string }>> = {
  RUNNING: { href: "/running", label: "Running" },
  TRAIL: { href: "/running?terrain=trail", label: "Trail" },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  let product;
  try {
    product = await getProductBySlug(slug);
  } catch (error) {
    unstable_rethrow(error);
    return { title: "Sneakly" }; // base indisponible : la page affichera l'erreur
  }
  if (!product) notFound();
  const image = product.colorways[0]?.images[0];
  const title = `${product.name} · ${activityLabels[product.activity]} ${genderLabels[product.gender].toLowerCase()} · Sneakly`;
  return {
    title,
    description: product.description || `${product.name}, chaussure ${activityLabels[product.activity].toLowerCase()} Sneakly.`,
    // Les variantes ?coloris=… pointent vers la fiche principale
    alternates: { canonical: `/produit/${product.slug}` },
    openGraph: {
      title,
      description: product.description,
      type: "website",
      images: image ? [{ url: cloudinaryUrl(image.url, { width: 1200 }), width: 1200, height: 1200, alt: image.alt }] : undefined,
    },
  };
}

export default function ProductPage({ params, searchParams }: Props) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-10 sm:px-8">
        <Suspense fallback={<ProductSkeleton />}>
          <Product params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Product({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const product = await getProductBySlug(slug);
  if (!product || product.colorways.length === 0) notFound();

  const colorways: ColorwayDetail[] = product.colorways.map((c) => ({
    code: c.code,
    name: c.name,
    upperColor: c.upperColor,
    logoColor: c.logoColor,
    images: c.images.map(({ url, alt }) => ({ url, alt })),
    variants: c.variants,
  }));
  const requested = typeof query.coloris === "string" ? query.coloris : undefined;
  const initialCode = colorways.find((c) => c.code === requested)?.code ?? colorways[0].code;

  const price = product.prices.find((p) => p.currency === currency);
  const listing = listingFor[product.activity];
  const isShoe = product.type === "SHOES";

  const specs = [
    { label: "Univers", value: activityLabels[product.activity] },
    { label: "Pour", value: genderLabels[product.gender] },
    { label: "Terrain", value: product.terrain && terrainLabels[product.terrain] },
    { label: "Amorti", value: product.cushion && cushionLabels[product.cushion] },
    { label: "Drop", value: product.dropMm != null && `${product.dropMm} mm` },
    { label: "Poids", value: product.weightGrams != null && `${product.weightGrams} g` },
  ].filter((s): s is { label: string; value: string } => Boolean(s.value));

  // Données structurées (fiche produit enrichie dans les résultats de recherche)
  const inStock = product.colorways.some((c) => c.variants.some((v) => v.stock > 0));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    brand: { "@type": "Brand", name: "Sneakly" },
    url: absoluteUrl(`/produit/${product.slug}`),
    sku: product.colorways[0]?.variants[0]?.sku,
    image: product.colorways.flatMap((c) => c.images.map((i) => cloudinaryUrl(i.url, { width: 1200 }))),
    ...(price && {
      offers: {
        "@type": "Offer",
        price: (price.amountCents / 100).toFixed(2),
        priceCurrency: currency,
        availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
        url: absoluteUrl(`/produit/${product.slug}`),
        seller: { "@type": "Organization", name: "Sneakly" },
        // Livraison offerte et retour sous 14 jours (CGV) : affichés dans les résultats enrichis
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingRate: { "@type": "MonetaryAmount", value: 0, currency },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "FR" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4, unitCode: "DAY" },
          },
        },
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "FR",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 14,
          returnMethod: "https://schema.org/ReturnByMail",
        },
      },
    }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Fil d'Ariane" className="mb-5 text-sm text-muted">
        <Link href="/" className="link-hover text-muted">
          Accueil
        </Link>
        {listing && (
          <>
            <span aria-hidden="true"> / </span>
            <Link href={listing.href} className="link-hover text-muted">
              {listing.label}
            </Link>
          </>
        )}
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <ProductView
        slug={product.slug}
        name={product.name}
        category={`${activityLabels[product.activity]} · ${genderLabels[product.gender]}`}
        badge={product.badge}
        price={price ? { cents: price.amountCents, compareAtCents: price.compareAtCents, currency } : null}
        colorways={colorways}
        initialCode={initialCode}
        sizeSystem={product.sizeSystem}
      >
        <div className="flex flex-col">
          {product.description && (
            <Section title="Description" open>
              <p className="m-0 leading-relaxed">{product.description}</p>
            </Section>
          )}
          {specs.length > 0 && (
            <Section title="Caractéristiques" open>
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                {specs.map((s) => (
                  <div key={s.label} className="contents">
                    <dt className="text-muted">{s.label}</dt>
                    <dd className="m-0 font-semibold">{s.value}</dd>
                  </div>
                ))}
              </dl>
              {isShoe && product.dropMm != null && (
                <p className="mt-3 mb-0 text-sm text-muted">Le drop est la différence de hauteur entre le talon et l&apos;avant-pied.</p>
              )}
            </Section>
          )}
          <Section title="Livraison et retours">
            <p className="m-0 leading-relaxed">
              Livraison offerte et retours gratuits pour les membres Sneakly.{" "}
              <Link href="/membre" className="font-semibold text-link underline">
                Devenir membre
              </Link>
            </p>
          </Section>
        </div>
      </ProductView>

      <Suspense>
        <Related product={product} href={listing?.href} />
      </Suspense>
    </>
  );
}

function Section({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-b border-line py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="text-2xl leading-none transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

// « Vous aimerez aussi » : masqué si la base ne répond pas, sans faire tomber la fiche.
async function Related({ product, href }: { product: { slug: string; activity: Activity; type: ProductType }; href?: string }) {
  let products;
  try {
    products = await getRelatedProducts(product, { currency });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Produits similaires indisponibles :", error);
    return null;
  }
  if (products.length === 0) return null;
  return (
    <div className="-mx-4 sm:-mx-8">
      <ProductCarousel title="Vous aimerez aussi" products={products} href={href} />
    </div>
  );
}

// Même gabarit que la fiche, pour éviter les sauts de mise en page au chargement.
function ProductSkeleton() {
  return (
    <div aria-busy="true">
      <div className="mb-5 h-5 w-48 animate-pulse bg-surface" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] lg:gap-12">
        <div className="aspect-square animate-pulse bg-surface" />
        <div className="flex flex-col gap-4">
          <div className="h-4 w-32 animate-pulse bg-surface" />
          <div className="h-12 w-2/3 animate-pulse bg-surface" />
          <div className="h-7 w-24 animate-pulse bg-surface" />
          <div className="mt-4 flex gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-[72px] w-[72px] animate-pulse bg-surface" />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-5 gap-2">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="h-12 animate-pulse bg-surface" />
            ))}
          </div>
          <div className="mt-4 h-14 animate-pulse rounded-full bg-surface" />
        </div>
      </div>
    </div>
  );
}
