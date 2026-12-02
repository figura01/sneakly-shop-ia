import { Suspense } from "react";
import SettingsForm from "@/components/admin/SettingsForm";
import { Card, CardContent } from "@/components/admin/ui/card";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { requireAdmin } from "@/server/auth";
import { getShopSettings } from "@/server/settings";

export const metadata = { title: "Paramètres" };

export default function AdminSettingsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div>
        <h1 className="m-0 text-2xl font-bold tracking-tight">Paramètres de la boutique</h1>
        <p className="m-0 text-sm text-muted-foreground">
          Utilisés sur les factures et les mentions légales. Une facture déjà émise garde les informations du jour de son émission.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-[640px] rounded-xl" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  await requireAdmin("/admin/parametres");
  const s = await getShopSettings();
  return (
    <Card>
      <CardContent>
        <SettingsForm
          values={{
            legalName: s.legalName,
            legalForm: s.legalForm,
            shareCapital: s.shareCapital,
            address: s.address,
            siret: s.siret,
            rcs: s.rcs,
            vatNumber: s.vatNumber,
            vatMode: s.vatMode,
            vatRateBps: s.vatRateBps,
            email: s.email,
            phone: s.phone,
            invoicePrefix: s.invoicePrefix,
            invoiceNote: s.invoiceNote,
          }}
        />
      </CardContent>
    </Card>
  );
}
