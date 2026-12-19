"use client";

import { Eye, Paperclip, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { getOrderEmailPreview, resendOrderEmail, type ActionState } from "@/app/admin/commandes/[id]/actions";
import FormFeedback from "@/components/admin/FormFeedback";
import { Button } from "@/components/admin/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/admin/ui/sheet";
import { Skeleton } from "@/components/admin/ui/skeleton";
import type { EmailPreview as Preview } from "@/server/order-emails";

const titles = { confirmation: "Confirmation de commande", shipping: "Avis d'expédition" } as const;
const languages = { fr: "Français", en: "Anglais (commande passée sur la version anglaise)" } as const;

/**
 * Aperçu d'un e-mail de commande dans un panneau latéral : en-têtes, pièce jointe et rendu réel
 * (iframe isolée), puis envoi au client. L'aperçu lui-même n'envoie rien.
 */
export default function EmailPreviewButton({ orderId, kind, sent }: { orderId: string; kind: "confirmation" | "shipping"; sent: boolean }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [loading, startLoading] = useTransition();
  const [sending, startSending] = useTransition();

  function load() {
    setState({ status: "idle" });
    setPreview(null);
    startLoading(async () => setPreview(await getOrderEmailPreview(orderId, kind)));
  }

  return (
    <Sheet onOpenChange={(open) => open && load()}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="w-fit">
          <Eye /> {sent ? "Aperçu et renvoi" : "Aperçu et envoi"}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-2xl">
        <SheetHeader className="border-b p-5 pr-12">
          <SheetTitle>{titles[kind]}</SheetTitle>
          <SheetDescription>Aperçu de l&apos;e-mail tel que le client le recevra.</SheetDescription>
        </SheetHeader>

        {loading || !preview ? (
          <div className="flex flex-col gap-3 p-5">
            <Skeleton className="h-16" />
            <Skeleton className="h-[60vh]" />
          </div>
        ) : !preview.ok ? (
          <p className="m-0 p-5 text-sm text-destructive">{preview.message}</p>
        ) : (
          <>
            <dl className="m-0 grid grid-cols-[88px_1fr] gap-x-3 gap-y-1.5 border-b p-5 text-sm">
              <dt className="text-muted-foreground">De</dt>
              <dd className="m-0 break-all">{preview.from}</dd>
              <dt className="text-muted-foreground">À</dt>
              <dd className="m-0 break-all font-medium">{preview.to}</dd>
              <dt className="text-muted-foreground">Langue</dt>
              <dd className="m-0">{languages[preview.locale]}</dd>
              <dt className="text-muted-foreground">Objet</dt>
              <dd className="m-0 font-medium">{preview.subject}</dd>
              {preview.attachment && (
                <>
                  <dt className="text-muted-foreground">Pièce jointe</dt>
                  <dd className="m-0 flex items-center gap-1.5">
                    <Paperclip className="size-3.5" aria-hidden="true" /> {preview.attachment}
                  </dd>
                </>
              )}
            </dl>
            {/* Rendu isolé : pas de script, liens ouverts dans un nouvel onglet */}
            <iframe
              title={`Aperçu : ${preview.subject}`}
              srcDoc={preview.html.replace("<head>", '<head><base target="_blank">')}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              className="min-h-0 w-full flex-1 border-0 bg-white"
            />
            <div className="flex flex-col gap-2 border-t p-5">
              {preview.note && <p className="m-0 text-sm text-muted-foreground">{preview.note}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  disabled={!preview.canSend || sending || state.status === "ok"}
                  onClick={() => startSending(async () => setState(await resendOrderEmail(orderId, kind)))}
                >
                  <Send /> {sending ? "Envoi…" : state.status === "ok" ? "Envoyé" : preview.sentAt ? "Renvoyer au client" : "Envoyer au client"}
                </Button>
                <FormFeedback state={state} />
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
