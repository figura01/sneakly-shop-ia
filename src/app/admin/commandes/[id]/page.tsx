import { ArrowLeft, Download, ExternalLink, FileText, Mail, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CloudinaryImage from "@/components/CloudinaryImage";
import EmailPreviewButton from "@/components/admin/orders/EmailPreview";
import { CancelOrderButton, FulfillmentForm, NoteForm } from "@/components/admin/orders/OrderForms";
import TrackingActions from "@/components/admin/orders/TrackingActions";
import { FulfillmentBadge, PaymentBadge } from "@/components/admin/StatusBadges";
import { Button } from "@/components/admin/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Separator } from "@/components/admin/ui/separator";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { formatAdminDate } from "@/lib/admin/orders";
import { formatPrice } from "@/lib/catalog";
import { formatOrderNumber, isOrderId } from "@/lib/checkout";
import { cn } from "@/lib/utils";
import { getAdminOrder, type AdminOrder } from "@/server/admin/orders";
import { requireAdmin } from "@/server/auth";
import { isMailConfigured } from "@/server/mail";
import { orderTrackingUrl } from "@/server/order-links";
import { isEasyPostConfigured, isEasyPostTestMode } from "@/server/easypost";
import { parseTrackingEvents, trackingLabel, trackingProblem, TEST_TRACKING_STEPS } from "@/lib/tracking";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Commande" };

export default function AdminOrderPage({ params }: Props) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/admin/commandes">
          <ArrowLeft /> Commandes
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[600px] rounded-xl" />}>
        <OrderDetail params={params} />
      </Suspense>
    </div>
  );
}

type Address = { name?: string; line1?: string; line2?: string | null; postal_code?: string; city?: string; state?: string | null; country?: string };

const countryNames = new Intl.DisplayNames(["fr"], { type: "region" });

/** Lien vers le paiement dans le tableau de bord Stripe (mode test ou réel selon la clé). */
function stripePaymentUrl(paymentIntentId: string) {
  const test = !process.env.STRIPE_SECRET_KEY?.startsWith("sk_live");
  return `https://dashboard.stripe.com/${test ? "test/" : ""}payments/${paymentIntentId}`;
}

async function OrderDetail({ params }: Props) {
  const { id } = await params;
  await requireAdmin(`/admin/commandes/${id}`);
  const order = isOrderId(id) ? await getAdminOrder(id) : null;
  if (!order) notFound();
  const mailConfigured = isMailConfigured();
  const customerTrackingUrl = orderTrackingUrl(order.id, order.locale === "en" ? "en" : "fr");

  const number = formatOrderNumber(order.number);
  const address = order.shippingAddress as Address | null;
  const quantity = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-2xl font-bold tracking-tight">Commande {number}</h1>
        <PaymentBadge status={order.status} />
        {order.status === "PAID" && <FulfillmentBadge status={order.fulfillmentStatus} payment={order.status} />}
        <span className="w-full text-sm text-muted-foreground">Passée le {formatAdminDate(order.createdAt)}</span>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Articles</CardTitle>
              <CardDescription>
                {quantity} article{quantity > 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col">
              <ul className="m-0 flex list-none flex-col divide-y p-0">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-4 py-3">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-muted">
                      {item.image && <CloudinaryImage src={item.image} alt="" fill sizes="64px" className="object-contain" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link href={`/produit/${item.productSlug}`} className="font-semibold hover:underline" target="_blank">
                        {item.productName}
                      </Link>
                      <div className="text-sm text-muted-foreground">
                        {item.colorwayName} · {item.sizeLabel}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground">{item.sku}</div>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <div className="font-semibold">{formatPrice(item.unitPriceCents * item.quantity, order.currency)}</div>
                      <div className="text-muted-foreground">
                        {item.quantity} × {formatPrice(item.unitPriceCents, order.currency)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <Separator className="my-3" />
              <dl className="m-0 grid grid-cols-[1fr_auto] gap-y-1.5 text-sm tabular-nums">
                <dt className="text-muted-foreground">Sous-total</dt>
                <dd className="m-0 text-right">{formatPrice(order.subtotalCents, order.currency)}</dd>
                <dt className="text-muted-foreground">Livraison</dt>
                <dd className="m-0 text-right">{order.shippingCents === 0 ? "Offerte" : formatPrice(order.shippingCents, order.currency)}</dd>
                <dt className="pt-1 text-base font-bold">Total</dt>
                <dd className="m-0 pt-1 text-right text-base font-bold">{formatPrice(order.totalCents, order.currency)}</dd>
              </dl>
            </CardContent>
          </Card>

          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Historique</CardTitle>
            </CardHeader>
            <CardContent>
              <Timeline order={order} />
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {order.status === "PAID" && (
            <Card className="gap-4">
              <CardHeader>
                <CardTitle>Expédition</CardTitle>
                <CardDescription>Au passage en « Expédiée », le client reçoit un e-mail avec le suivi (une seule fois). Un numéro de suivi est suivi automatiquement via EasyPost.</CardDescription>
              </CardHeader>
              <CardContent>
                {/* Remonté quand le suivi transporteur change l'état côté serveur (colis livré…) */}
                <FulfillmentForm
                  key={`${order.fulfillmentStatus}|${order.carrier}|${order.trackingNumber}`}
                  orderId={order.id}
                  status={order.fulfillmentStatus}
                  carrier={order.carrier}
                  trackingNumber={order.trackingNumber}
                />
              </CardContent>
            </Card>
          )}
          {order.status === "PAID" && <TrackingCard order={order} />}
          {order.status === "PENDING" && (
            <Card className="gap-4">
              <CardHeader>
                <CardTitle>En attente de paiement</CardTitle>
                <CardDescription>
                  Stock réservé jusqu&apos;au {order.expiresAt ? formatAdminDate(order.expiresAt) : "—"}, puis rendu automatiquement si le client ne
                  paie pas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CancelOrderButton orderId={order.id} />
              </CardContent>
            </Card>
          )}

          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Client</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              <div>
                <div className="font-semibold">{order.customerName ?? order.user?.name ?? "—"}</div>
                {(order.email ?? order.user?.email) && (
                  <a href={`mailto:${order.email ?? order.user?.email}`} className="text-info hover:underline">
                    {order.email ?? order.user?.email}
                  </a>
                )}
                {order.phone && <div className="text-muted-foreground">{order.phone}</div>}
                <div className="text-muted-foreground">
                  {order.locale === "en" ? "Commande en anglais : e-mails et facture en anglais" : "Commande en français"}
                </div>
              </div>
              <div className="flex items-start gap-2 text-muted-foreground">
                <UserRound className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {order.user ? (
                  <span>
                    Compte client depuis le {formatAdminDate(order.user.createdAt, false)} · {order.user._count.orders} commande
                    {order.user._count.orders > 1 ? "s" : ""}
                  </span>
                ) : (
                  <span>Commande sans compte (invité)</span>
                )}
              </div>
              {address && (
                <>
                  <Separator />
                  <div>
                    <div className="mb-1 font-semibold">Adresse de livraison</div>
                    <address className="leading-relaxed text-muted-foreground not-italic">
                      {address.name && <div>{address.name}</div>}
                      {address.line1 && <div>{address.line1}</div>}
                      {address.line2 && <div>{address.line2}</div>}
                      <div>
                        {address.postal_code} {address.city}
                        {address.state ? `, ${address.state}` : ""}
                      </div>
                      {address.country && <div>{countryNames.of(address.country) ?? address.country}</div>}
                    </address>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Paiement</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <Row label="Statut">
                <PaymentBadge status={order.status} />
              </Row>
              <Row label="Devise">{order.currency}</Row>
              {order.paidAt && <Row label="Payée le">{formatAdminDate(order.paidAt)}</Row>}
              {order.stripePaymentIntentId && (
                <Button asChild variant="outline" size="sm" className="mt-2 w-fit">
                  <a href={stripePaymentUrl(order.stripePaymentIntentId)} target="_blank" rel="noreferrer">
                    Voir dans Stripe <ExternalLink />
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>

          {order.status === "PAID" && (
            <Card className="gap-4">
              <CardHeader>
                <CardTitle>Facture</CardTitle>
                <CardDescription>
                  {order.invoice
                    ? `N° ${order.invoice.number}, émise le ${formatAdminDate(order.invoice.issuedAt, false)}`
                    : "Pas encore émise : elle le sera à la première ouverture."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href={`/admin/commandes/${order.id}/facture`} target="_blank" rel="noreferrer">
                    <FileText /> {order.invoice ? "Voir la facture" : "Émettre et voir la facture"}
                  </a>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <a href={`/admin/commandes/${order.id}/facture?telecharger`}>
                    <Download /> Télécharger
                  </a>
                </Button>
              </CardContent>
            </Card>
          )}

          {order.status === "PAID" && (
            <Card className="gap-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="size-4" aria-hidden="true" /> E-mails au client
                </CardTitle>
                {!mailConfigured && <CardDescription>Envoi désactivé : SMTP_URL n&apos;est pas configuré sur le serveur.</CardDescription>}
              </CardHeader>
              <CardContent className="flex flex-col gap-4 text-sm">
                <div className="flex flex-col gap-2">
                  <Row label="Confirmation">{order.confirmationEmailAt ? `envoyée le ${formatAdminDate(order.confirmationEmailAt)}` : "non envoyée"}</Row>
                  <EmailPreviewButton orderId={order.id} kind="confirmation" sent={order.confirmationEmailAt != null} />
                </div>
                <div className="flex flex-col gap-2">
                  <Row label="Expédition">{order.shippingEmailAt ? `envoyé le ${formatAdminDate(order.shippingEmailAt)}` : "non envoyé"}</Row>
                  <EmailPreviewButton orderId={order.id} kind="shipping" sent={order.shippingEmailAt != null} />
                </div>
                {customerTrackingUrl && (
                  <a href={customerTrackingUrl} target="_blank" rel="noreferrer" className="w-fit text-info hover:underline">
                    Page de suivi du client (lien des e-mails) <ExternalLink className="inline size-3.5" />
                  </a>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="gap-4">
            <CardHeader>
              <CardTitle>Note interne</CardTitle>
            </CardHeader>
            <CardContent>
              <NoteForm orderId={order.id} note={order.adminNote} />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

function Timeline({ order }: { order: AdminOrder }) {
  const steps: { label: string; date: Date | null; detail?: string; tone?: "danger" }[] = [{ label: "Commande créée", date: order.createdAt }];
  if (order.status === "CANCELED") {
    steps.push({ label: "Annulée (paiement non abouti), stock rendu", date: order.updatedAt, tone: "danger" });
  } else {
    steps.push({ label: "Paiement reçu", date: order.paidAt });
    if (order.status === "PAID") {
      steps.push({
        label: "Expédiée",
        date: order.shippedAt,
        detail: [order.carrier, order.trackingNumber].filter(Boolean).join(" · ") || undefined,
      });
      steps.push({ label: "Livrée", date: order.deliveredAt });
    }
  }
  return (
    <ol className="m-0 flex list-none flex-col gap-0 p-0">
      {steps.map((s, i) => {
        const done = s.date != null;
        return (
          <li key={s.label} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 && <span className="absolute top-4 left-[7px] h-full w-px bg-border" aria-hidden="true" />}
            <span
              className={cn(
                "relative mt-1 size-[15px] shrink-0 rounded-full border-2",
                done ? (s.tone === "danger" ? "border-destructive bg-destructive" : "border-success bg-success") : "border-border bg-background",
              )}
              aria-hidden="true"
            />
            <div className="text-sm">
              <div className={cn("font-semibold", !done && "text-muted-foreground")}>{s.label}</div>
              <div className="text-muted-foreground">{done ? formatAdminDate(s.date!) : "À venir"}</div>
              {s.detail && <div className="text-muted-foreground">{s.detail}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Suivi transporteur (EasyPost) : statut, livraison estimée, étapes, lien public et actions. */
function TrackingCard({ order }: { order: AdminOrder }) {
  const configured = isEasyPostConfigured();
  const testMode = isEasyPostTestMode();
  const events = parseTrackingEvents(order.trackingEvents);
  const label = trackingLabel(order.trackingStatus);
  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Suivi du colis</CardTitle>
        <CardDescription>
          {!configured
            ? "Suivi automatique désactivé : EASYPOST_API_KEY n'est pas configuré sur le serveur."
            : order.trackerId
              ? `Mis à jour ${order.trackingUpdatedAt ? `le ${formatAdminDate(order.trackingUpdatedAt)}` : ""} via EasyPost${testMode ? " (mode test)" : ""}.`
              : "Renseignez un numéro de suivi : EasyPost suivra le colis et passera la commande en « Livrée » à la livraison."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {label && (
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", trackingProblem(order.trackingStatus) ? "bg-destructive/10 text-destructive" : order.trackingStatus === "delivered" ? "bg-success/10 text-success" : "bg-info/10 text-info")}>
              {label}
            </span>
            {order.trackingEstDelivery && order.trackingStatus !== "delivered" && (
              <span className="text-muted-foreground">Livraison estimée le {formatAdminDate(order.trackingEstDelivery, false)}</span>
            )}
          </div>
        )}
        {events.length > 0 && (
          <ol className="m-0 flex list-none flex-col gap-2 border-l pl-4">
            {events.map((e) => (
              <li key={`${e.datetime}-${e.status}-${e.message}`} className="relative">
                <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-muted-foreground" aria-hidden="true" />
                <div className="font-medium">{e.message || trackingLabel(e.status)}</div>
                <div className="text-xs text-muted-foreground">
                  {formatAdminDate(new Date(e.datetime))}
                  {e.location ? ` · ${e.location}` : ""}
                </div>
              </li>
            ))}
          </ol>
        )}
        {order.trackingUrl && (
          <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="w-fit text-info hover:underline">
            Page du transporteur (EasyPost) <ExternalLink className="inline size-3.5" />
          </a>
        )}
        {configured && (
          <TrackingActions
            orderId={order.id}
            canRefresh={Boolean(order.trackingNumber)}
            testMode={testMode}
            delivered={order.trackingNumber === TEST_TRACKING_STEPS.at(-1) || order.trackingStatus === "delivered"}
            started={TEST_TRACKING_STEPS.includes(order.trackingNumber as (typeof TEST_TRACKING_STEPS)[number])}
          />
        )}
      </CardContent>
    </Card>
  );
}
