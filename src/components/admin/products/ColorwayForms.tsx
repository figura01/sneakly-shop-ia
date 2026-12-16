"use client";

import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import type { ActionState } from "@/app/admin/produits/[id]/actions";
import {
  addColorwayImage,
  createColorway,
  deleteColorway,
  moveColorwayImage,
  prepareImageUpload,
  removeColorwayImage,
  saveSizes,
  updateColorway,
} from "@/app/admin/produits/[id]/colorway-actions";
import CloudinaryImage from "@/components/CloudinaryImage";
import FormFeedback from "@/components/admin/FormFeedback";
import { useFormSubmit } from "@/components/admin/useFormSubmit";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/admin/ui/alert-dialog";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { MAX_COLORWAY_NAME, MAX_IMAGE_BYTES, MAX_IMAGES } from "@/lib/admin/products";
import { PRODUCT_IMAGE_FOLDER } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

const idle: ActionState = { status: "idle" };

function ColorFields({ upperColor, logoColor }: { upperColor: string; logoColor: string }) {
  return (
    <div className="flex flex-wrap gap-4">
      <label className="flex items-center gap-2 text-sm">
        <input type="color" name="upperColor" defaultValue={upperColor} className="h-8 w-10 cursor-pointer rounded border bg-transparent p-0.5" />
        Couleur principale
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="color" name="logoColor" defaultValue={logoColor} className="h-8 w-10 cursor-pointer rounded border bg-transparent p-0.5" />
        Couleur du logo
      </label>
    </div>
  );
}

function SizeChecklist({ grid, checked, locked = [] }: { grid: string[]; checked: string[]; locked?: string[] }) {
  return (
    <fieldset className="m-0 flex flex-wrap gap-1.5 border-0 p-0">
      <legend className="sr-only">Tailles</legend>
      {grid.map((size) => (
        <label
          key={size}
          title={locked.includes(size) ? "En stock : mettez le stock à 0 pour retirer cette taille" : undefined}
          className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs tabular-nums has-checked:border-primary has-checked:bg-primary/10"
        >
          <input type="checkbox" name="sizes" value={size} defaultChecked={checked.includes(size)} className="accent-primary" />
          {size}
        </label>
      ))}
    </fieldset>
  );
}

/** Ajout d'un coloris : nom, couleurs de la silhouette et tailles (stock à 0, à renseigner ensuite). */
export function NewColorwayForm({ productId, grid, defaultSizes }: { productId: string; grid: string[]; defaultSizes: string[] }) {
  const { state, pending, ref, onSubmit } = useFormSubmit(createColorway.bind(null, productId), { resetOnSuccess: true });
  return (
    <form ref={ref} onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-colorway-name">Nom du coloris</Label>
        <Input id="new-colorway-name" name="name" maxLength={MAX_COLORWAY_NAME} placeholder="Brume / Pétrole" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-colorway-name-en">Nom en anglais (site /en)</Label>
        <Input id="new-colorway-name-en" name="nameEn" lang="en" maxLength={MAX_COLORWAY_NAME} placeholder="Mist / Petrol" />
        <p className="m-0 text-xs text-muted-foreground">Vide : le nom français est affiché sur le site anglais.</p>
      </div>
      <ColorFields upperColor="#dce6e2" logoColor="#046380" />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Tailles proposées</span>
        <SizeChecklist grid={grid} checked={defaultSizes} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Création…" : "Ajouter le coloris"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}

/** Nom et couleurs d'un coloris existant. */
export function ColorwayInfoForm({
  colorwayId,
  name,
  nameEn,
  upperColor,
  logoColor,
}: {
  colorwayId: string;
  name: string;
  nameEn: string | null;
  upperColor: string;
  logoColor: string;
}) {
  const { state, pending, onSubmit } = useFormSubmit(updateColorway.bind(null, colorwayId));
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`cw-name-${colorwayId}`}>Nom du coloris</Label>
        <Input id={`cw-name-${colorwayId}`} name="name" defaultValue={name} maxLength={MAX_COLORWAY_NAME} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`cw-name-en-${colorwayId}`}>Nom en anglais (site /en)</Label>
        <Input
          id={`cw-name-en-${colorwayId}`}
          name="nameEn"
          lang="en"
          defaultValue={nameEn ?? ""}
          maxLength={MAX_COLORWAY_NAME}
          placeholder="Vide : nom français"
        />
      </div>
      <ColorFields upperColor={upperColor} logoColor={logoColor} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer le coloris"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}

/** Tailles d'un coloris : cocher pour ajouter, décocher pour retirer (stock à 0 requis). */
export function SizesForm({ colorwayId, grid, sizes, inStock }: { colorwayId: string; grid: string[]; sizes: string[]; inStock: string[] }) {
  const { state, pending, onSubmit } = useFormSubmit(saveSizes.bind(null, colorwayId));
  // Remonté quand les tailles changent côté serveur, pour repartir des cases enregistrées
  return (
    <form key={sizes.join()} onSubmit={onSubmit} className="flex flex-col gap-3">
      <SizeChecklist grid={grid} checked={sizes} locked={inStock} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer les tailles"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}

export function DeleteColorwayButton({ colorwayId, name }: { colorwayId: string; name: string }) {
  const [state, setState] = useState<ActionState>(idle);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={pending}>
            <Trash2 /> Supprimer le coloris
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer « {name} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              Ses tailles, son stock et ses photos seront retirés du catalogue. Possible seulement s&apos;il n&apos;a jamais été commandé.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Garder</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => start(async () => setState(await deleteColorway(colorwayId)))}
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FormFeedback state={state} />
    </div>
  );
}

export type AdminImage = { id: string; url: string; alt: string };

/**
 * Photos d'un coloris : envoi direct à Cloudinary (signature fournie par le serveur), ajout par
 * identifiant Cloudinary, ordre (la première est la photo principale) et retrait.
 */
export function ImageManager({ colorwayId, images, uploadEnabled }: { colorwayId: string; images: AdminImage[]; uploadEnabled: boolean }) {
  const [state, setState] = useState<ActionState>(idle);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [manualId, setManualId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = pending || progress !== null;
  const full = images.length >= MAX_IMAGES;

  async function upload(files: File[]) {
    let added = 0;
    for (const [i, file] of files.entries()) {
      setProgress(`Envoi ${i + 1} / ${files.length}…`);
      if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) {
        setState({ status: "error", message: `${file.name} : formats acceptés JPEG, PNG, WebP, AVIF.` });
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setState({ status: "error", message: `${file.name} : 10 Mo au plus.` });
        continue;
      }
      const prepared = await prepareImageUpload(colorwayId);
      if (!prepared.ok) {
        setState({ status: "error", message: prepared.message });
        break;
      }
      const body = new FormData();
      for (const [k, v] of Object.entries(prepared.upload.fields)) body.append(k, v);
      body.append("file", file);
      try {
        const res = await fetch(prepared.upload.url, { method: "POST", body });
        const json = (await res.json()) as { public_id?: string; error?: { message?: string } };
        if (!res.ok || !json.public_id) throw new Error(json.error?.message ?? `HTTP ${res.status}`);
        const saved = await addColorwayImage(colorwayId, json.public_id);
        if (saved.status === "error") {
          setState(saved);
          break;
        }
        added += 1;
      } catch (error) {
        setState({ status: "error", message: `${file.name} : envoi refusé par Cloudinary (${error instanceof Error ? error.message : "erreur réseau"}).` });
      }
    }
    if (added) setState({ status: "ok", message: added > 1 ? `${added} photos ajoutées.` : "Photo ajoutée." });
    setProgress(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="flex flex-col gap-3">
      {images.length > 0 ? (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3 p-0">
          {images.map((img, i) => (
            <li key={img.id} className="flex flex-col gap-1">
              <div className={cn("relative aspect-square overflow-hidden rounded-md border bg-muted", i === 0 && "ring-2 ring-primary/60")}>
                <CloudinaryImage src={img.url} alt={img.alt} fill sizes="120px" className="object-contain" />
                {i === 0 && <span className="absolute top-1 left-1 rounded bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">Principale</span>}
              </div>
              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Avancer la photo"
                  disabled={busy || i === 0}
                  onClick={() => start(async () => setState(await moveColorwayImage(img.id, -1)))}
                >
                  <ArrowLeft />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 text-destructive hover:text-destructive"
                  aria-label="Retirer la photo"
                  disabled={busy}
                  onClick={() => start(async () => setState(await removeColorwayImage(img.id)))}
                >
                  <Trash2 />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Reculer la photo"
                  disabled={busy || i === images.length - 1}
                  onClick={() => start(async () => setState(await moveColorwayImage(img.id, 1)))}
                >
                  <ArrowRight />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted-foreground">Pas encore de photo : la boutique affiche la silhouette aux couleurs du coloris.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []).slice(0, MAX_IMAGES - images.length);
            if (files.length) void upload(files);
          }}
        />
        <Button type="button" size="sm" disabled={!uploadEnabled || busy || full} onClick={() => fileRef.current?.click()}>
          <ImagePlus /> {progress ?? "Envoyer des photos"}
        </Button>
        <form
          className="flex flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await addColorwayImage(colorwayId, manualId);
              setState(res);
              if (res.status === "ok") setManualId("");
            });
          }}
        >
          <Input
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            placeholder={`ou identifiant : ${PRODUCT_IMAGE_FOLDER}/…`}
            aria-label="Identifiant Cloudinary d'une photo déjà envoyée"
            className="h-8 min-w-56 flex-1 font-mono text-xs"
          />
          <Button type="submit" variant="outline" size="sm" disabled={busy || full || !manualId.trim()}>
            Ajouter
          </Button>
        </form>
      </div>
      {!uploadEnabled && (
        <p className="m-0 text-xs text-muted-foreground">
          Envoi désactivé : CLOUDINARY_API_KEY et CLOUDINARY_API_SECRET ne sont pas configurés sur le serveur. Les photos déjà sur Cloudinary
          s&apos;ajoutent par leur identifiant.
        </p>
      )}
      <FormFeedback state={state} />
    </div>
  );
}
