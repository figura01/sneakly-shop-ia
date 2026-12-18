"use client";

import { AlertTriangle, CheckCircle2, FileUp, Loader2 } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { importCatalog, type ImportState } from "@/app/admin/produits/import/actions";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import type { ImportPreview } from "@/server/admin/catalog";

const idle: ImportState = { status: "idle" };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Import en deux temps : aperçu des créations, modifications et erreurs, puis validation. */
export default function CatalogImport() {
  const [state, dispatch, pending] = useActionState(importCatalog, idle);
  const [intent, setIntent] = useState<"preview" | "apply">("preview");
  const fileRef = useRef<HTMLInputElement>(null);

  const send = (next: "preview" | "apply") => {
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    data.set("intent", next);
    if (next === "apply" && state.status === "preview") data.set("fingerprint", state.preview.fingerprint);
    setIntent(next);
    startTransition(() => dispatch(data));
  };

  const preview = state.status === "preview" || state.status === "done" ? state.preview : null;
  const canApply = state.status === "preview" && preview!.errors.length === 0 && preview!.changes.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          send("preview");
        }}
      >
        <div className="flex min-w-64 flex-1 flex-col gap-2">
          <Label htmlFor="catalog-file">Fichier CSV ou XML</Label>
          <Input id="catalog-file" ref={fileRef} name="file" type="file" accept=".csv,.xml,.tsv,.txt,text/csv,application/xml,text/xml" required />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending && intent === "preview" ? <Loader2 className="animate-spin" /> : <FileUp />} Analyser le fichier
        </Button>
      </form>

      {state.status === "error" && <p className="m-0 text-sm text-destructive">{state.message}</p>}

      {preview && (
        <div className="flex flex-col gap-4">
          {state.status === "done" ? (
            <p className="m-0 flex items-center gap-2 rounded-lg bg-success/10 p-3 text-sm text-success">
              <CheckCircle2 className="size-4" />
              {preview.changes.length ? "Import terminé : le catalogue est à jour sur la boutique." : "Aucun changement à importer."}
              <Link href="/admin/produits" className="ml-auto underline">
                Voir les produits
              </Link>
            </p>
          ) : (
            state.status === "preview" && state.message && <p className="m-0 rounded-lg bg-warning/20 p-3 text-sm">{state.message}</p>
          )}

          <Summary preview={preview} done={state.status === "done"} />

          {preview.errors.length > 0 && (
            <Issues title={plural(preview.errors.length, "erreur")} issues={preview.errors} tone="error" />
          )}
          {preview.warnings.length > 0 && <Issues title="À noter" issues={preview.warnings} tone="warning" />}

          {preview.changes.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {preview.changes.map((c) => (
                <li key={c.slug} className="rounded-lg border p-3">
                  <details open={preview.changes.length <= 5}>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                      <Badge variant={c.kind === "create" ? "success" : "info"}>{c.kind === "create" ? "Nouveau" : "Modifié"}</Badge>
                      <span className="font-medium">{c.name}</span>
                      <span className="text-muted-foreground">{c.slug}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{plural(c.details.length + c.more, "changement")}</span>
                    </summary>
                    <ul className="mt-2 mb-0 flex flex-col gap-0.5 pl-5 text-sm text-muted-foreground">
                      {c.details.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                      {c.more > 0 && <li>… et {plural(c.more, "autre")}</li>}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          )}

          {state.status === "preview" && (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" disabled={!canApply || pending} onClick={() => send("apply")}>
                {pending && intent === "apply" && <Loader2 className="animate-spin" />}
                {canApply ? `Importer ${plural(preview.changes.length, "produit")}` : "Importer"}
              </Button>
              <span className="text-sm text-muted-foreground">
                {preview.errors.length
                  ? "Corrigez le fichier puis analysez-le à nouveau : rien n'est importé tant qu'il reste une erreur."
                  : preview.changes.length
                    ? "Rien n'est écrit avant ce clic. Tout est importé en une fois, ou rien."
                    : "Le fichier correspond déjà au catalogue."}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Summary({ preview, done }: { preview: ImportPreview; done: boolean }) {
  const c = preview.counts;
  const items = [
    [c.productsCreated, "produit créé", "produits créés"],
    [c.productsUpdated, "produit modifié", "produits modifiés"],
    [c.productsUnchanged, "produit inchangé", "produits inchangés"],
    [c.colorwaysCreated, "coloris créé", "coloris créés"],
    [c.colorwaysUpdated, "coloris modifié", "coloris modifiés"],
    [c.variantsCreated, "taille ajoutée", "tailles ajoutées"],
    [c.stockChanged, "stock modifié", "stocks modifiés"],
  ] as const;
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-sm text-muted-foreground">
        {done ? "Importé" : "Aperçu"} : fichier {preview.format.toUpperCase()}, {plural(preview.rows, "ligne")} lue{preview.rows > 1 ? "s" : ""}.
      </p>
      <div className="flex flex-wrap gap-2">
        {items
          .filter(([n]) => n > 0)
          .map(([n, one, many]) => (
            <Badge key={one} variant="outline">
              {n} {n > 1 ? many : one}
            </Badge>
          ))}
      </div>
    </div>
  );
}

function Issues({ title, issues, tone }: { title: string; issues: { where: string; message: string }[]; tone: "error" | "warning" }) {
  return (
    <div className={tone === "error" ? "rounded-lg border border-destructive/40 bg-destructive/5 p-3" : "rounded-lg bg-warning/15 p-3"}>
      <p className={`m-0 mb-1 flex items-center gap-2 text-sm font-medium ${tone === "error" ? "text-destructive" : ""}`}>
        <AlertTriangle className="size-4" /> {title}
      </p>
      <ul className="m-0 max-h-72 overflow-auto pl-6 text-sm">
        {issues.map((e, i) => (
          <li key={i}>
            <span className="font-medium">{e.where}</span> : {e.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
