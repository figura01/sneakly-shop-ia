"use client";

import { useActionState, useState, useTransition } from "react";
import { savePrices, saveProductInfo, saveStock, setPublished, type ActionState } from "@/app/admin/produits/[id]/actions";
import FormFeedback from "@/components/admin/FormFeedback";
import { useFormSubmit } from "@/components/admin/useFormSubmit";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import { Switch } from "@/components/admin/ui/switch";
import { Textarea } from "@/components/admin/ui/textarea";
import { activities, CURRENCIES, MAX_BADGE, MAX_DESCRIPTION, MAX_NAME, MAX_STOCK } from "@/lib/admin/products";
import { cushionLabels, genderLabels, LOW_STOCK, terrains, type Currency } from "@/lib/catalog";
import { cn } from "@/lib/utils";

const idle: ActionState = { status: "idle" };
const NONE = "aucun";

function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="m-0 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function SimpleSelect({ id, name, value, options }: { id: string; name: string; value: string; options: [string, string][] }) {
  return (
    <Select name={name} defaultValue={value}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, label]) => (
          <SelectItem key={v} value={v}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export type ProductInfo = {
  id: string;
  name: string;
  description: string;
  nameEn: string | null;
  descriptionEn: string | null;
  badge: string | null;
  type: "SHOES" | "APPAREL" | "ACCESSORY";
  activity: string;
  gender: string;
  terrain: string | null;
  cushion: string | null;
  dropMm: number | null;
  weightGrams: number | null;
  bestSeller: boolean;
  published: boolean;
};

export function ProductInfoForm({ product }: { product: ProductInfo }) {
  const { state, pending, onSubmit } = useFormSubmit(saveProductInfo.bind(null, product.id));
  const shoes = product.type === "SHOES";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
        <Field label="Nom" htmlFor="name">
          <Input id="name" name="name" defaultValue={product.name} maxLength={MAX_NAME} required />
        </Field>
        <Field label="Badge" htmlFor="badge" hint="« Nouveau », « -20 % »… vide pour aucun">
          <Input id="badge" name="badge" defaultValue={product.badge ?? ""} maxLength={MAX_BADGE} />
        </Field>
      </div>
      <Field label="Description" htmlFor="description">
        <Textarea id="description" name="description" defaultValue={product.description} maxLength={MAX_DESCRIPTION} rows={4} />
      </Field>
      <fieldset className="flex flex-col gap-4 rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">Version anglaise (site /en)</legend>
        <p className="m-0 -mt-1 text-xs text-muted-foreground">
          Champ vide : le texte français est affiché sur le site anglais. Le badge est traduit automatiquement
          quand c&apos;est « Nouveau », « Promo » ou « Meilleure vente ».
        </p>
        <Field label="Nom en anglais" htmlFor="nameEn" hint="Seulement s'il diffère du nom français (« T-shirt technique » → « Technical T-shirt »)">
          <Input id="nameEn" name="nameEn" lang="en" defaultValue={product.nameEn ?? ""} maxLength={MAX_NAME} />
        </Field>
        <Field label="Description en anglais" htmlFor="descriptionEn">
          <Textarea id="descriptionEn" name="descriptionEn" lang="en" defaultValue={product.descriptionEn ?? ""} maxLength={MAX_DESCRIPTION} rows={4} />
        </Field>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Univers" htmlFor="activity">
          <SimpleSelect id="activity" name="activity" value={product.activity} options={activities.map((a) => [a.value, a.label])} />
        </Field>
        <Field label="Public" htmlFor="gender">
          <SimpleSelect id="gender" name="gender" value={product.gender} options={Object.entries(genderLabels)} />
        </Field>
      </div>
      {shoes && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Terrain" htmlFor="terrain">
            <SimpleSelect
              id="terrain"
              name="terrain"
              value={product.terrain ?? NONE}
              options={[[NONE, "Non précisé"], ...terrains.map((t): [string, string] => [t.value, t.label])]}
            />
          </Field>
          <Field label="Amorti" htmlFor="cushion">
            <SimpleSelect id="cushion" name="cushion" value={product.cushion ?? NONE} options={[[NONE, "Non précisé"], ...Object.entries(cushionLabels)]} />
          </Field>
          <Field label="Drop (mm)" htmlFor="dropMm">
            <Input id="dropMm" name="dropMm" type="number" min={0} max={20} defaultValue={product.dropMm ?? ""} />
          </Field>
          <Field label="Poids (g)" htmlFor="weightGrams">
            <Input id="weightGrams" name="weightGrams" type="number" min={0} max={2000} defaultValue={product.weightGrams ?? ""} />
          </Field>
        </div>
      )}
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <label className="flex items-center gap-3 text-sm font-medium">
          <Switch name="published" defaultChecked={product.published} />
          En ligne sur la boutique
        </label>
        <label className="flex items-center gap-3 text-sm font-medium">
          <Switch name="bestSeller" defaultChecked={product.bestSeller} />
          Meilleure vente (page d&apos;accueil)
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}

/** Bouton de l'en-tête : mettre en ligne ou retirer de la boutique en un clic. */
export function PublishToggle({ productId, published }: { productId: string; published: boolean }) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState>(idle);
  return (
    <div className="flex items-center gap-3">
      <FormFeedback state={state} />
      <Button
        variant={published ? "outline" : "default"}
        disabled={pending}
        onClick={() => startTransition(async () => setState(await setPublished(productId, !published)))}
      >
        {pending ? "…" : published ? "Retirer de la boutique" : "Mettre en ligne"}
      </Button>
    </div>
  );
}

const toInput = (cents: number | null | undefined) =>
  cents == null ? "" : cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");

export function PricesForm({
  productId,
  prices,
}: {
  productId: string;
  prices: Partial<Record<Currency, { amountCents: number; compareAtCents: number | null }>>;
}) {
  const { state, pending, onSubmit } = useFormSubmit(savePrices.bind(null, productId));
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-[56px_1fr_1fr] items-center gap-x-3 gap-y-2 text-sm">
        <span />
        <span className="font-semibold">Prix</span>
        <span className="font-semibold">Prix barré</span>
        {CURRENCIES.map((c) => (
          <div key={c} className="contents">
            <label htmlFor={`amount-${c}`} className="font-mono text-muted-foreground">
              {c}
            </label>
            <Input id={`amount-${c}`} name={`amount-${c}`} inputMode="decimal" defaultValue={toInput(prices[c]?.amountCents)} required={c === "EUR"} />
            <Input
              name={`compareAt-${c}`}
              inputMode="decimal"
              aria-label={`Prix barré ${c}`}
              defaultValue={toInput(prices[c]?.compareAtCents)}
              placeholder="—"
            />
          </div>
        ))}
      </div>
      <p className="m-0 text-xs text-muted-foreground">
        Prix fixes par devise, sans conversion. Une devise laissée vide retire le produit de la vente dans cette devise.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer les prix"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}

export type StockVariant = { id: string; sku: string; label: string; stock: number; reserved: number };

/**
 * Grille de stock d'un coloris. Chaque taille garde la valeur chargée (orig-…) : le serveur applique
 * la différence, pour ne pas écraser les ventes faites pendant la saisie.
 */
export function StockForm({ colorwayId, variants }: { colorwayId: string; variants: StockVariant[] }) {
  const [state, action, pending] = useActionState(saveStock.bind(null, colorwayId), idle);
  const [values, setValues] = useState(() => Object.fromEntries(variants.map((v) => [v.id, String(Math.max(0, v.stock))])));
  // Après enregistrement, la page renvoie le stock à jour : on repart de ces valeurs
  // (comparaison sur le contenu : enregistrer un autre coloris ne doit pas effacer la saisie en cours ici)
  const signature = variants.map((v) => `${v.id}:${v.stock}`).join();
  const [loaded, setLoaded] = useState(signature);
  if (loaded !== signature) {
    setLoaded(signature);
    setValues(Object.fromEntries(variants.map((v) => [v.id, String(Math.max(0, v.stock))])));
  }
  const changed = variants.filter((v) => values[v.id] !== String(Math.max(0, v.stock))).length;
  const total = variants.reduce((n, v) => n + (Number(values[v.id]) || 0), 0);

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
        {variants.map((v) => {
          const value = values[v.id];
          const n = Number(value);
          const dirty = value !== String(Math.max(0, v.stock));
          return (
            <label
              key={v.id}
              title={v.sku}
              className={cn(
                "flex flex-col gap-1 rounded-md border p-2 text-xs",
                n <= 0 && "border-destructive/40 bg-destructive/5",
                n > 0 && n <= LOW_STOCK && "border-warning/60 bg-warning/10",
                dirty && "ring-2 ring-ring/50",
              )}
            >
              <span className="font-semibold">{v.label}</span>
              <input type="hidden" name={`orig-${v.id}`} value={Math.max(0, v.stock)} />
              <Input
                name={`stock-${v.id}`}
                type="number"
                min={0}
                max={MAX_STOCK}
                value={value}
                onChange={(e) => setValues((s) => ({ ...s, [v.id]: e.target.value }))}
                className="h-8 px-2 text-sm tabular-nums"
                aria-label={`Stock ${v.label}`}
              />
              {v.reserved > 0 && <span className="text-muted-foreground">{v.reserved} réservé{v.reserved > 1 ? "s" : ""}</span>}
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={changed ? "default" : "outline"} disabled={pending || changed === 0}>
          {pending ? "Enregistrement…" : changed ? `Enregistrer (${changed} taille${changed > 1 ? "s" : ""})` : "Enregistrer le stock"}
        </Button>
        {changed > 0 && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setValues(Object.fromEntries(variants.map((v) => [v.id, String(Math.max(0, v.stock))])))}
          >
            Annuler les changements
          </Button>
        )}
        <span className="text-sm text-muted-foreground">Total : {total}</span>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}
