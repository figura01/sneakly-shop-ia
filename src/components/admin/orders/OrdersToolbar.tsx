"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import {
  defaultOrderListParams,
  fulfillmentFilters,
  orderListHref,
  paymentStatuses,
  type OrderListParams,
} from "@/lib/admin/orders";

const ALL = "tous";

/** Recherche et filtres de la liste : tout passe par l'URL, la page serveur relit et renvoie le résultat. */
export default function OrdersToolbar({ params }: { params: OrderListParams }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Retour arrière du navigateur : le champ reprend la recherche de l'URL
  const [prevQ, setPrevQ] = useState(params.q);
  if (params.q !== prevQ) {
    setPrevQ(params.q);
    setQ(params.q);
  }

  const go = (next: Partial<OrderListParams>) =>
    startTransition(() => router.replace(orderListHref({ ...params, ...next, page: 1 }), { scroll: false }));

  useEffect(() => () => clearTimeout(timer.current), []);

  const onSearch = (value: string) => {
    setQ(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go({ q: value.trim() }), 350);
  };

  const filtered = params.q || params.payment || params.fulfillment;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" aria-busy={pending}>
      <form
        role="search"
        className="relative w-full sm:w-80"
        onSubmit={(e) => {
          e.preventDefault();
          clearTimeout(timer.current);
          go({ q: q.trim() });
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={q}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="N° de commande, nom ou e-mail"
          aria-label="Rechercher une commande"
          className="pl-9"
        />
      </form>

      <Select
        value={params.payment ? paymentStatuses.find((s) => s.value === params.payment)!.slug : ALL}
        onValueChange={(v) => go({ payment: paymentStatuses.find((s) => s.slug === v)?.value ?? null })}
      >
        <SelectTrigger aria-label="Statut du paiement" className="w-full sm:w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Tous les paiements</SelectItem>
          {paymentStatuses.map((s) => (
            <SelectItem key={s.slug} value={s.slug}>
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={params.fulfillment ? fulfillmentFilters.find((s) => s.value === params.fulfillment)!.slug : ALL}
        onValueChange={(v) => go({ fulfillment: fulfillmentFilters.find((s) => s.slug === v)?.value ?? null })}
      >
        <SelectTrigger aria-label="Statut d'expédition" className="w-full sm:w-52">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Toutes les expéditions</SelectItem>
          {fulfillmentFilters.map((s) => (
            <SelectItem key={s.slug} value={s.slug}>
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {filtered && (
        <Button
          variant="ghost"
          onClick={() => {
            setQ("");
            go({ ...defaultOrderListParams, sort: params.sort, dir: params.dir, perPage: params.perPage });
          }}
        >
          Effacer les filtres <X />
        </Button>
      )}
      {pending && <span className="text-sm text-muted-foreground">Chargement…</span>}
    </div>
  );
}
