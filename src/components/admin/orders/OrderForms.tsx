"use client";

import { startTransition, useActionState, useState, useTransition } from "react";
import { cancelPendingOrder, resendOrderEmail, saveAdminNote, updateFulfillment, type ActionState } from "@/app/admin/commandes/[id]/actions";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin/ui/select";
import { Textarea } from "@/components/admin/ui/textarea";
import { fulfillmentStatuses, MAX_CARRIER, MAX_NOTE, MAX_TRACKING, type FulfillmentStatus } from "@/lib/admin/orders";
import { cn } from "@/lib/utils";
import { useFormSubmit } from "@/components/admin/useFormSubmit";

const idle: ActionState = { status: "idle" };

function Feedback({ state }: { state: ActionState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p role="status" className={cn("m-0 text-sm", state.status === "error" ? "text-destructive" : "text-success")}>
      {state.message}
    </p>
  );
}

export function FulfillmentForm({
  orderId,
  status,
  carrier,
  trackingNumber,
}: {
  orderId: string;
  status: FulfillmentStatus;
  carrier: string | null;
  trackingNumber: string | null;
}) {
  const [state, action, pending] = useActionState(updateFulfillment.bind(null, orderId), idle);
  const [value, setValue] = useState<FulfillmentStatus>(status);
  return (
    // Envoi sans `action={…}` : React réinitialiserait le formulaire après l'action, et le Select Radix
    // reviendrait alors sur le statut chargé avec la page (un 2e enregistrement repassait la commande « À préparer »).
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="fulfillmentStatus">Statut</Label>
        <input type="hidden" name="fulfillmentStatus" value={value} />
        <Select value={value} onValueChange={(v) => setValue(v as FulfillmentStatus)}>
          <SelectTrigger id="fulfillmentStatus" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {fulfillmentStatuses.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="carrier">Transporteur</Label>
          <Input id="carrier" name="carrier" defaultValue={carrier ?? ""} maxLength={MAX_CARRIER} placeholder="Colissimo, Chronopost…" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="trackingNumber">N° de suivi</Label>
          <Input id="trackingNumber" name="trackingNumber" defaultValue={trackingNumber ?? ""} maxLength={MAX_TRACKING} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function NoteForm({ orderId, note }: { orderId: string; note: string | null }) {
  const { state, pending, onSubmit } = useFormSubmit(saveAdminNote.bind(null, orderId));
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Label htmlFor="adminNote" className="sr-only">
        Note interne
      </Label>
      <Textarea id="adminNote" name="adminNote" defaultValue={note ?? ""} maxLength={MAX_NOTE} rows={3} placeholder="Visible uniquement par l'équipe" />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer la note"}
        </Button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [state, setState] = useState<ActionState>(idle);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={pending}>
            {pending ? "Annulation…" : "Annuler la commande"}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler cette commande ?</AlertDialogTitle>
            <AlertDialogDescription>
              La page de paiement Stripe du client sera fermée et le stock réservé remis en vente. Le client ne pourra plus payer cette
              commande.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Garder</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => startTransition(async () => setState(await cancelPendingOrder(orderId)))}
            >
              Annuler la commande
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Feedback state={state} />
    </div>
  );
}

export function ResendEmailButton({ orderId, kind, label }: { orderId: string; kind: "confirmation" | "shipping"; label: string }) {
  const [state, setState] = useState<ActionState>(idle);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={pending}
        onClick={() => startTransition(async () => setState(await resendOrderEmail(orderId, kind)))}
      >
        {pending ? "Envoi…" : label}
      </Button>
      <Feedback state={state} />
    </div>
  );
}
