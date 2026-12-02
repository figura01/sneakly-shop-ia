"use client";

import { useActionState, useState } from "react";
import { saveSettings } from "@/app/admin/parametres/actions";
import FormFeedback, { type FormState } from "@/components/admin/FormFeedback";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import { Textarea } from "@/components/admin/ui/textarea";
import { VAT_EXEMPT_MENTION } from "@/lib/invoices";

export type SettingsValues = {
  legalName: string;
  legalForm: string;
  shareCapital: string | null;
  address: string;
  siret: string;
  rcs: string | null;
  vatNumber: string | null;
  vatMode: "STANDARD" | "EXEMPT";
  vatRateBps: number;
  email: string;
  phone: string | null;
  invoicePrefix: string;
  invoiceNote: string | null;
};

const idle: FormState = { status: "idle" };

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="m-0 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function SettingsForm({ values }: { values: SettingsValues }) {
  const [state, action, pending] = useActionState(saveSettings, idle);
  const [vatMode, setVatMode] = useState(values.vatMode);
  return (
    <form action={action} className="flex flex-col gap-8">
      <section className="flex flex-col gap-5">
        <h2 className="m-0 text-base font-bold">Identité légale</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="legalName" label="Raison sociale">
            <Input id="legalName" name="legalName" defaultValue={values.legalName} required />
          </Field>
          <Field id="legalForm" label="Forme juridique" hint="SAS, SARL, micro-entreprise…">
            <Input id="legalForm" name="legalForm" defaultValue={values.legalForm} required />
          </Field>
          <Field id="siret" label="SIRET">
            <Input id="siret" name="siret" defaultValue={values.siret} required />
          </Field>
          <Field id="rcs" label="RCS" hint="Ex. RCS Paris 123 456 789 (vide pour une micro-entreprise non inscrite)">
            <Input id="rcs" name="rcs" defaultValue={values.rcs ?? ""} />
          </Field>
          <Field id="shareCapital" label="Capital social">
            <Input id="shareCapital" name="shareCapital" defaultValue={values.shareCapital ?? ""} placeholder="1 000 €" />
          </Field>
          <Field id="address" label="Adresse du siège">
            <Textarea id="address" name="address" defaultValue={values.address} rows={3} required />
          </Field>
          <Field id="email" label="E-mail de contact">
            <Input id="email" name="email" type="email" defaultValue={values.email} required />
          </Field>
          <Field id="phone" label="Téléphone">
            <Input id="phone" name="phone" defaultValue={values.phone ?? ""} />
          </Field>
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <h2 className="m-0 text-base font-bold">TVA</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field id="vatMode" label="Régime">
            <Select name="vatMode" value={vatMode} onValueChange={(v) => setVatMode(v as SettingsValues["vatMode"])}>
              <SelectTrigger id="vatMode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="STANDARD">TVA incluse dans les prix</SelectItem>
                <SelectItem value="EXEMPT">Franchise en base (pas de TVA)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {vatMode === "STANDARD" ? (
            <>
              <Field id="vatRate" label="Taux (%)">
                <Input id="vatRate" name="vatRate" inputMode="decimal" defaultValue={String(values.vatRateBps / 100 || 20)} />
              </Field>
              <Field id="vatNumber" label="N° de TVA intracommunautaire">
                <Input id="vatNumber" name="vatNumber" defaultValue={values.vatNumber ?? ""} />
              </Field>
            </>
          ) : (
            <p className="m-0 self-end text-sm text-muted-foreground sm:col-span-2">Mention ajoutée sur les factures : « {VAT_EXEMPT_MENTION} ».</p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <h2 className="m-0 text-base font-bold">Factures</h2>
        <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
          <Field id="invoicePrefix" label="Préfixe" hint="FA-2026-000001">
            <Input id="invoicePrefix" name="invoicePrefix" defaultValue={values.invoicePrefix} maxLength={10} required />
          </Field>
          <Field id="invoiceNote" label="Mention en bas de facture">
            <Textarea id="invoiceNote" name="invoiceNote" defaultValue={values.invoiceNote ?? ""} rows={2} maxLength={500} />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <FormFeedback state={state} />
      </div>
    </form>
  );
}
