// Libellés du catalogue dans la langue du site (terrains, genres, tris, rayons, tailles…).
// Les fichiers de src/lib restent sans texte affiché à traduire : ils portent les slugs et valeurs,
// les libellés viennent de messages/<langue>.json (espace « catalog »).
//
// Usage : catalogText(useTranslations("catalog"), useLocale()) dans un composant,
//         catalogText(await getTranslations("catalog"), await getLocale()) côté serveur.
import type { AccessoryFilters } from "@/lib/accessories";
import { cushionLabels, formatPrice, type Activity, type Currency, type Cushion, type Gender, type SizeSystem, type Terrain } from "@/lib/catalog";
import type { Filters } from "@/lib/listing";

export type Translate = (key: string, values?: Record<string, string | number>) => string;

// Badges saisis en français dans l'administration : traduits quand on les connaît, sinon affichés tels quels
const badgeKeys: Record<string, string> = { nouveau: "new", promo: "sale", "meilleure vente": "bestSeller" };

export function catalogText(t: Translate, locale: string) {
  const price = (cents: number, currency: Currency, whole = false) => formatPrice(cents, currency, { whole, locale });
  return {
    locale,
    price,
    activity: (a: Activity) => t(`activity.${a}`),
    gender: (g: Gender) => t(`gender.${g}`),
    /** « Running · Hommes » */
    category: (a: Activity, g: Gender) => `${t(`activity.${a}`)} · ${t(`gender.${g}`)}`,
    terrain: (v: Terrain) => t(`terrain.${v}`),
    terrainSlug: (slug: string) => t(`terrainSlug.${slug}`),
    /** « Amorti ++ » */
    cushion: (c: Cushion) => t("cushion", { level: cushionLabels[c] }),
    cushionHint: (slug: string) => t(`cushionHint.${slug}`),
    genderFilter: (slug: string) => t(`genderFilter.${slug}`),
    sort: (slug: string) => t(`sort.${slug}`),
    kind: (slug: string) => t(`kind.${slug}`),
    colorCount: (n: number) => t("colorCount", { count: n }),
    modelCount: (n: number) => t("modelCount", { count: n }),
    badge: (text: string) => {
      const key = badgeKeys[text.trim().toLowerCase()];
      return key ? t(`badge.${key}`) : text;
    },
    shoeSize: (size: string) => t("shoeSize", { size }),
    sizeLegend: (system: SizeSystem) => t(`sizeLegend.${system}`),
    /** « Pointure 42.5 », « Taille M », « Taille 39-42 », « Taille unique » */
    size: (system: SizeSystem, size: string) =>
      system === "ONE_SIZE" ? t("oneSize") : system === "SHOE_EU" ? t("shoeSize", { size }) : t("size", { size }),
    /** Libellé de taille enregistré en français sur une commande (« Pointure 42 ») : traduit à l'affichage */
    sizeLabel: (label: string) => {
      if (label === "Taille unique") return t("oneSize");
      const m = /^(Pointure|Taille) (.+)$/.exec(label);
      if (!m) return label;
      return m[1] === "Pointure" ? t("shoeSize", { size: m[2] }) : t("size", { size: m[2] });
    },
    /** Tailles des filtres accessoires (slugs en minuscules) : « m » → « M », « tu » → « Taille unique » */
    accessorySize: (slug: string) => (slug === "tu" ? t("oneSize") : slug.toUpperCase()),
    priceRange: (o: { min: number; max: number | null }, currency: Currency) => {
      const fmt = (n: number) => price(n * 100, currency, true);
      if (o.min === 0 && o.max !== null) return t("priceUnder", { amount: fmt(o.max) });
      if (o.max === null) return t("priceOver", { amount: fmt(o.min) });
      return `${fmt(o.min)} – ${fmt(o.max)}`;
    },
    /** Titre de /running : un seul terrain = une vraie page de catégorie */
    shoeHeading: (f: Pick<Filters, "terrain">) => t(`shoeHeading.${f.terrain.length === 1 ? f.terrain[0] : "all"}`),
    accessoryHeading: (f: Pick<AccessoryFilters, "type">) => t(`accessoryHeading.${f.type.length === 1 ? f.type[0] : "all"}`),
  };
}

export type CatalogText = ReturnType<typeof catalogText>;
