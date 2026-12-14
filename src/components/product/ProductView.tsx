"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { catalogText } from "@/i18n/catalog-text";
import { type CartLine, maxQuantity } from "@/lib/cart";
import { formatSize, LOW_STOCK, type ColorwayDetail, type Currency, type SizeSystem } from "@/lib/catalog";
import { useCart } from "@/stores/cart";
import CloudinaryImage from "../CloudinaryImage";
import { HeartIcon, MinusIcon, PlusIcon } from "../Icons";
import ShoeSilhouette from "../ShoeSilhouette";

type Props = {
  slug: string;
  name: string;
  category: string; // ex. « Running · Hommes »
  badge: string | null;
  price: { cents: number; compareAtCents: number | null; currency: Currency } | null;
  colorways: ColorwayDetail[];
  initialCode: string;
  sizeSystem: SizeSystem;
  /** Description et caractéristiques, rendues côté serveur sous le bloc d'achat */
  children?: React.ReactNode;
};

// Fiche produit : galerie + bloc d'achat (coloris, taille, ajout au panier).
// Le coloris choisi est reporté dans l'URL (?coloris=002) pour qu'un lien partagé ouvre le bon coloris.
export default function ProductView({ slug, name, category, badge, price, colorways, initialCode, sizeSystem, children }: Props) {
  const t = useTranslations("product");
  const c = catalogText(useTranslations("catalog"), useLocale());
  const [code, setCode] = useState(initialCode);
  const colorway = colorways.find((c) => c.code === code) ?? colorways[0];
  const oneSize = sizeSystem === "ONE_SIZE" || colorway.variants.length === 1;
  const [size, setSize] = useState<string | null>(oneSize ? colorway.variants[0].size : null);
  const [imageIndex, setImageIndex] = useState(0);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const sizesRef = useRef<HTMLFieldSetElement>(null);

  const variant = colorway.variants.find((v) => v.size === size && v.stock > 0) ?? null;
  const soldOut = colorway.variants.every((v) => v.stock === 0);
  const addLine = useCart((s) => s.add);
  const openDrawer = useCart((s) => s.openDrawer);
  // Quantité déjà au panier pour la taille choisie (plafonnée par le stock de cette taille)
  const inCart = useCart((s) => (variant ? (s.lines.find((l) => l.sku === variant.sku)?.quantity ?? 0) : 0));
  // Quantité à ajouter : 1 par défaut, au plus ce qui reste ajoutable (stock de la taille − déjà au panier)
  const [wanted, setWanted] = useState(1);
  const remaining = variant ? Math.max(0, maxQuantity(variant.stock) - inCart) : null;
  const quantityMax = Math.max(1, remaining ?? 1);
  const quantity = Math.min(wanted, quantityMax);

  function chooseColorway(next: ColorwayDetail) {
    setCode(next.code);
    setImageIndex(0);
    setMessage(null);
    // Garde la taille choisie si elle est disponible dans le nouveau coloris
    const keep = next.variants.find((v) => v.size === size && v.stock > 0);
    setSize(next.variants.length === 1 ? next.variants[0].size : keep ? keep.size : null);
    setWanted(1);
    const query = next.code === colorways[0].code ? "" : `?coloris=${encodeURIComponent(next.code)}`;
    window.history.replaceState(null, "", `${window.location.pathname}${query}`);
  }

  function addToCart() {
    if (!variant || !price) {
      setMessage({ kind: "error", text: t("chooseSize", { system: sizeSystem }) });
      sizesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const line: CartLine = {
      sku: variant.sku,
      slug,
      name,
      colorway: colorway.name,
      colorwayCode: colorway.code,
      size: variant.size,
      sizeSystem,
      sizeLabel: formatSize(sizeSystem, variant.size),
      priceCents: price.cents,
      currency: price.currency,
      image: colorway.images[0]?.url ?? null,
      quantity,
      stock: variant.stock,
    };
    const result = addLine(line);
    if (result.status === "added") {
      setWanted(1);
      setMessage(
        result.added < quantity
          ? { kind: "info", text: t("partialAdd", { count: result.added }) }
          : null,
      );
      openDrawer(variant.sku);
    } else if (result.status === "capped") {
      setMessage({
        kind: "error",
        text:
          result.quantity >= variant.stock
            ? t("lastInCart", { count: result.quantity, system: sizeSystem })
            : t("maxInCart", { count: result.quantity, system: sizeSystem }),
      });
    } else {
      setMessage({ kind: "error", text: t("sizeSoldOut", { system: sizeSystem }) });
    }
  }

  const image = colorway.images[imageIndex] ?? colorway.images[0];
  const discount = price?.compareAtCents ? Math.round((1 - price.cents / price.compareAtCents) * 100) : 0;

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(300px,1fr)] md:gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] lg:gap-12">
      {/* Galerie */}
      <div className="flex flex-col gap-3 md:sticky md:top-24 md:self-start">
        <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-surface">
          {badge && <span className="absolute top-4 left-4 z-10 bg-chip px-2.5 py-1 text-sm font-bold text-ink">{badge}</span>}
          {image ? (
            <CloudinaryImage
              key={image.url}
              src={image.url}
              alt={image.alt}
              fill
              priority
              sizes="(min-width: 1440px) 820px, (min-width: 1024px) 58vw, 100vw"
              className="object-cover"
            />
          ) : (
            <ShoeSilhouette upper={colorway.upperColor} logo={colorway.logoColor} />
          )}
        </div>
        {colorway.images.length > 1 && (
          <div className="grid grid-cols-5 gap-2">
            {colorway.images.map((img, i) => (
              <button
                key={img.url}
                type="button"
                aria-label={t("photo", { n: i + 1 })}
                aria-pressed={i === imageIndex}
                onClick={() => setImageIndex(i)}
                className={`relative aspect-square cursor-pointer overflow-hidden bg-surface ${i === imageIndex ? "ring-2 ring-ink" : ""}`}
              >
                <CloudinaryImage src={img.url} alt="" fill sizes="120px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bloc d'achat */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-muted">{category}</span>
          <h1 className="m-0 text-[36px] leading-[1.05] font-extrabold tracking-[-0.02em] sm:text-[44px]">{name}</h1>
          {price && (
            <p className="m-0 flex items-baseline gap-3 text-2xl font-bold">
              {c.price(price.cents, price.currency)}
              {price.compareAtCents && (
                <>
                  <s className="text-lg font-normal text-muted">{c.price(price.compareAtCents, price.currency)}</s>
                  <span className="bg-signal px-2 py-0.5 text-sm text-[#002F2F]">-{discount} %</span>
                </>
              )}
            </p>
          )}
        </div>

        {/* Coloris */}
        <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
          <legend className="mb-3 text-base">
            {t("colorway")} <strong>{colorway.name}</strong>
          </legend>
          <div className="flex flex-wrap gap-2">
            {colorways.map((c) => {
              const active = c.code === colorway.code;
              const thumb = c.images[0];
              return (
                <button
                  key={c.code}
                  type="button"
                  aria-label={c.name}
                  aria-pressed={active}
                  title={c.name}
                  onClick={() => chooseColorway(c)}
                  className={`relative flex h-[72px] w-[72px] cursor-pointer items-center justify-center overflow-hidden bg-surface transition-shadow ${
                    active ? "ring-2 ring-ink ring-offset-2 ring-offset-bg" : "hover:ring-1 hover:ring-border"
                  }`}
                >
                  {thumb ? (
                    <CloudinaryImage src={thumb.url} alt="" fill sizes="72px" className="object-cover" />
                  ) : (
                    <ShoeSilhouette upper={c.upperColor} logo={c.logoColor} />
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Taille */}
        <fieldset ref={sizesRef} className="m-0 flex flex-col gap-3 border-0 p-0">
          <legend className="mb-3 text-base font-bold">{c.sizeLegend(sizeSystem)}</legend>
          {oneSize ? (
            <p className="m-0 text-muted">{c.size("ONE_SIZE", "")}</p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {colorway.variants.map((v) => {
                const out = v.stock === 0;
                const active = v.size === size;
                return (
                  <button
                    key={v.sku}
                    type="button"
                    disabled={out}
                    aria-pressed={active}
                    aria-label={out ? t("sizeOut", { size: v.size }) : v.size}
                    onClick={() => {
                      setSize(v.size);
                      setWanted(1);
                      setMessage(null);
                    }}
                    className={`h-12 border text-base font-semibold transition-colors ${
                      out
                        ? "cursor-not-allowed border-line text-muted line-through opacity-60"
                        : active
                          ? "cursor-pointer border-ink bg-ink text-bg"
                          : "cursor-pointer border-border bg-chip text-ink hover:border-ink"
                    }`}
                  >
                    {v.size}
                  </button>
                );
              })}
            </div>
          )}
          <p className="m-0 min-h-6 text-sm font-semibold" aria-live="polite">
            {soldOut ? (
              <span className="text-muted">{t("colorwaySoldOut")}</span>
            ) : variant ? (
              variant.stock <= LOW_STOCK ? (
                <span className="text-[#8A5A00] dark:text-signal">{t("lowStock", { count: variant.stock })}</span>
              ) : (
                <span className="text-teal dark:text-link">{t("inStock")}</span>
              )
            ) : null}
            {variant && inCart > 0 && <span className="text-muted"> · {t("inCart", { count: inCart })}</span>}
          </p>
        </fieldset>

        {/* Achat */}
        <div className="flex flex-col gap-3">
          {!soldOut && price && (
            <div className="flex items-center gap-4">
              <span id="quantity-label" className="text-base font-bold">
                {t("quantity")}
              </span>
              <div role="group" aria-labelledby="quantity-label" className="flex items-center border border-border">
                <button
                  type="button"
                  aria-label={t("decrease")}
                  disabled={quantity <= 1}
                  onClick={() => setWanted(quantity - 1)}
                  className="flex h-12 w-12 cursor-pointer items-center justify-center text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <MinusIcon />
                </button>
                <output aria-live="polite" className="w-10 text-center text-lg font-bold">
                  {quantity}
                </output>
                <button
                  type="button"
                  aria-label={t("increase")}
                  disabled={remaining !== null && quantity >= remaining}
                  onClick={() => {
                    if (!variant) {
                      setMessage({ kind: "error", text: t("chooseSizeFirst", { system: sizeSystem }) });
                      return;
                    }
                    setWanted(quantity + 1);
                    setMessage(null);
                  }}
                  className="flex h-12 w-12 cursor-pointer items-center justify-center text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <PlusIcon />
                </button>
              </div>
              {variant && remaining !== null && remaining > 0 && quantity >= remaining && (
                <span className="text-sm text-muted">{t("maxAvailable")}</span>
              )}
            </div>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={addToCart}
              disabled={soldOut || !price}
              className="h-14 flex-1 cursor-pointer rounded-full bg-signal px-6 text-lg font-bold text-[#002F2F] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {soldOut ? t("soldOut") : t("addToCart")}
            </button>
            <button
              type="button"
              aria-label={t("favorite", { name })}
              className="flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full border border-ink text-ink transition-colors hover:bg-surface"
            >
              <HeartIcon size={22} />
            </button>
          </div>
          <p
            role={message?.kind === "error" ? "alert" : "status"}
            className={`m-0 min-h-6 text-sm font-semibold ${message?.kind === "error" ? "text-[#B3261E] dark:text-[#FF8A80]" : "text-ink"}`}
          >
            {message?.text}
          </p>
        </div>

        <ul className="m-0 flex list-none flex-col gap-2 border-y border-line p-0 py-4 text-sm">
          <li>
            {t.rich("perkDelivery", { strong: (chunks) => <strong>{chunks}</strong> })}
          </li>
          <li>
            {t.rich("perkPayment", { strong: (chunks) => <strong>{chunks}</strong> })}
          </li>
        </ul>

        {children}
      </div>
    </div>
  );
}
