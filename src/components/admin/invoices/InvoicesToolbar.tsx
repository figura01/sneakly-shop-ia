"use client";

import { Download, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { issueMissingInvoices } from "@/app/admin/factures/actions";
import FormFeedback, { type FormState } from "@/components/admin/FormFeedback";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import { invoiceListHref, type InvoiceListParams } from "@/lib/admin/invoices";

const ALL = "toutes";

export default function InvoicesToolbar({ params, years, missing }: { params: InvoiceListParams; years: number[]; missing: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.q);
  const [issued, setIssued] = useState<FormState>({ status: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [prevQ, setPrevQ] = useState(params.q);
  if (params.q !== prevQ) {
    setPrevQ(params.q);
    setQ(params.q);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (next: Partial<InvoiceListParams>) =>
    startTransition(() => router.replace(invoiceListHref({ ...params, ...next, page: 1 }), { scroll: false }));
  const exportHref = invoiceListHref({ ...params, page: 1 }).replace("/admin/factures", "/admin/factures/export");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" aria-busy={pending}>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              clearTimeout(timer.current);
              const value = e.target.value.trim();
              timer.current = setTimeout(() => go({ q: value }), 350);
            }}
            placeholder="N° de facture, de commande, client"
            aria-label="Rechercher une facture"
            className="pl-9"
          />
        </div>
        <Select value={params.year ? String(params.year) : ALL} onValueChange={(v) => go({ year: v === ALL ? null : Number(v) })}>
          <SelectTrigger aria-label="Année" className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Toutes les années</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button asChild variant="outline" className="sm:ml-auto">
          <a href={exportHref}>
            <Download /> Exporter en CSV
          </a>
        </Button>
      </div>
      {missing > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-warning bg-warning/10 px-4 py-3 text-sm">
          <span>
            {missing} commande{missing > 1 ? "s payées n'ont" : " payée n'a"} pas encore de facture (payée{missing > 1 ? "s" : ""} avant la mise en
            place des factures).
          </span>
          <Button size="sm" disabled={pending} onClick={() => startTransition(async () => setIssued(await issueMissingInvoices()))}>
            Émettre les factures
          </Button>
          <FormFeedback state={issued} />
        </div>
      )}
    </div>
  );
}
