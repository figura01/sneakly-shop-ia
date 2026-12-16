"use client";

import { startTransition, useActionState, useState } from "react";
import type { ActionState } from "@/app/admin/produits/[id]/actions";
import { createProduct } from "@/app/admin/produits/nouveau/actions";
import FormFeedback from "@/components/admin/FormFeedback";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import { Textarea } from "@/components/admin/ui/textarea";
import { activities, MAX_DESCRIPTION, MAX_NAME, MAX_SLUG, productTypes, sizeSystemLabels, sizeSystemsFor, slugify } from "@/lib/admin/products";
import { genderLabels, type ProductType, type SizeSystem } from "@/lib/catalog";

const idle: ActionState = { status: "idle" };

function Choice<T extends string>({ id, value, onChange, options }: { id: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <>
      <input type="hidden" name={id} value={value} />
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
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
    </>
  );
}

/** Nouveau produit : l'essentiel, le reste (coloris, tailles, photos, autres devises) se fait sur sa fiche. */
export default function NewProductForm() {
  // Envoi par onSubmit : avec `action={…}`, React viderait le formulaire en cas d'erreur
  const [state, dispatch, pending] = useActionState(createProduct, idle);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [type, setType] = useState<ProductType>("SHOES");
  const [sizeSystem, setSizeSystem] = useState<SizeSystem>("SHOE_EU");
  const [activity, setActivity] = useState<string>("RUNNING");
  const [gender, setGender] = useState<string>("UNISEX");
  const systems = sizeSystemsFor[type];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className="flex flex-col gap-5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nom</Label>
          <Input id="name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} placeholder="Pace 4" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="slug">Adresse de la fiche</Label>
          <div className="flex items-center rounded-md border bg-muted/40 pl-3 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-ring/50">
            /produit/
            <input
              id="slug"
              name="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder={slugify(name) || "pace-4"}
              maxLength={MAX_SLUG}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              className="h-9 min-w-0 flex-1 bg-transparent px-1 font-mono text-foreground outline-none"
            />
          </div>
          <p className="m-0 text-xs text-muted-foreground">Vide : tirée du nom. Ne change plus ensuite (liens partagés).</p>
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="type">Type</Label>
          <Choice<ProductType>
            id="type"
            value={type}
            onChange={(t) => {
              setType(t);
              setSizeSystem(sizeSystemsFor[t][0]);
            }}
            options={productTypes.map((t) => [t.value, t.label])}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="sizeSystem">Grille de tailles</Label>
          {systems.length > 1 ? (
            <Choice<SizeSystem> id="sizeSystem" value={sizeSystem} onChange={setSizeSystem} options={systems.map((s) => [s, sizeSystemLabels[s]])} />
          ) : (
            <>
              <input type="hidden" name="sizeSystem" value={systems[0]} />
              <p className="m-0 flex h-9 items-center text-sm text-muted-foreground">{sizeSystemLabels[systems[0]]}</p>
            </>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="activity">Univers</Label>
          <Choice id="activity" value={activity} onChange={setActivity} options={activities.map((a) => [a.value, a.label])} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="gender">Public</Label>
          <Choice id="gender" value={gender} onChange={setGender} options={Object.entries(genderLabels)} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" maxLength={MAX_DESCRIPTION} rows={4} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="priceEUR">Prix (EUR)</Label>
          <Input id="priceEUR" name="priceEUR" inputMode="decimal" placeholder="149,90" required />
          <p className="m-0 text-xs text-muted-foreground">Autres devises sur la fiche.</p>
        </div>
      </div>
      <fieldset className="flex flex-col gap-4 rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">Version anglaise (site /en), facultative</legend>
        <p className="m-0 -mt-1 text-xs text-muted-foreground">Champ vide : le texte français est affiché sur le site anglais.</p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="nameEn">Nom en anglais</Label>
          <Input id="nameEn" name="nameEn" lang="en" maxLength={MAX_NAME} placeholder="Seulement s'il diffère du nom français" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="descriptionEn">Description en anglais</Label>
          <Textarea id="descriptionEn" name="descriptionEn" lang="en" maxLength={MAX_DESCRIPTION} rows={4} />
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Création…" : "Créer le produit (hors ligne)"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}
