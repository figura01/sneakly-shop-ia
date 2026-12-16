import { useFormatter, useLocale, useTranslations } from "next-intl";
import CloudinaryImage from "@/components/CloudinaryImage";
import { catalogText } from "@/i18n/catalog-text";
import { localized } from "@/lib/catalog";
import { Link } from "@/i18n/navigation";
import { countryName } from "@/lib/addresses";
import { formatOrderNumber } from "@/lib/checkout";
import { parseTrackingEvents, trackingProblem } from "@/lib/tracking";
import type { TrackedOrder } from "@/server/orders";

// Formats de date (fuseau Europe/Paris, réglé dans src/i18n/request.ts)
const dateFormat = { day: "numeric", month: "long", year: "numeric" } as const;
const dayFormat = { weekday: "long", day: "numeric", month: "long" } as const;
const dateTimeFormat = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } as const;

/** Libellé traduit d'un statut de colis EasyPost (le code brut s'il est inconnu). */
function useTrackingLabel() {
  const t = useTranslations("tracking");
  return (status: string | null | undefined) => (status ? (t.has(`status.${status}`) ? t(`status.${status}`) : status) : null);
}

/** Page de suivi d'une commande : espace client (/compte/commandes/[id]) et lien de l'e-mail (/suivi/[jeton]). */
export default function OrderTrackingView({
  order,
  back,
  invoiceHref,
}: {
  order: TrackedOrder;
  /** Lien de retour (espace client uniquement) */
  back?: { href: string; label: string };
  invoiceHref: string;
}) {
  const t = useTranslations("orderTracking");
  const format = useFormatter();
  const paid = order.status === "PAID";
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        {back && (
          <Link href={back.href} className="link-hover w-fit text-sm font-semibold text-link">
            ← {back.label}
          </Link>
        )}
        <h1 className="m-0 text-[34px] leading-tight font-extrabold tracking-[-0.02em] sm:text-[40px]">
          {t("order")} <span className="whitespace-nowrap">{formatOrderNumber(order.number)}</span>
        </h1>
        <p className="m-0 text-muted">{t("placedOn", { date: format.dateTime(order.paidAt ?? order.createdAt, dateFormat) })}</p>
      </div>

      {paid ? (
        <>
          <Progress order={order} />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
            <Parcel order={order} />
            <Summary order={order} invoiceHref={invoiceHref} />
          </div>
        </>
      ) : (
        <>
          <p className="m-0 bg-warm p-5 text-lg">
            {t("pendingPayment")}
          </p>
          <Summary order={order} invoiceHref={invoiceHref} />
        </>
      )}
    </div>
  );
}

/** Étapes vues par le client, de la confirmation à la livraison. */
function progressSteps(order: TrackedOrder, t: (key: string) => string) {
  const events = parseTrackingEvents(order.trackingEvents);
  const outForDelivery = events.findLast((e) => e.status === "out_for_delivery");
  const delivered = order.fulfillmentStatus === "DELIVERED" || order.trackingStatus === "delivered";
  const current = delivered
    ? 4
    : order.trackingStatus === "out_for_delivery"
      ? 3
      : order.fulfillmentStatus === "SHIPPED"
        ? 2
        : 1;
  const steps = [
    { label: t("steps.confirmed"), date: order.paidAt },
    { label: t("steps.preparing"), date: null },
    { label: t("steps.shipped"), date: order.shippedAt },
    { label: t("steps.outForDelivery"), date: outForDelivery ? new Date(outForDelivery.datetime) : null },
    { label: t("steps.delivered"), date: order.deliveredAt },
  ];
  return { steps, current };
}

function Progress({ order }: { order: TrackedOrder }) {
  const t = useTranslations("orderTracking");
  const format = useFormatter();
  const { steps, current } = progressSteps(order, t);
  return (
    <section aria-label={t("progress")} className="bg-surface p-5 sm:p-7">
      <p className="m-0 mb-5 text-2xl font-extrabold">
        {current === 4 ? t("isDelivered") : current === 1 ? t("isPreparing") : steps[current].label}
      </p>
      <ol className="m-0 grid list-none gap-0 p-0 sm:grid-cols-5">
        {steps.map((step, i) => {
          const done = i <= current;
          return (
            <li
              key={step.label}
              aria-current={i === current ? "step" : undefined}
              className="relative flex gap-3 pb-5 last:pb-0 sm:flex-col sm:gap-2 sm:pr-3 sm:pb-0"
            >
              {/* trait reliant à l'étape suivante : vertical sur mobile, horizontal ensuite */}
              {i < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-5 left-[11px] h-full w-0.5 sm:top-[11px] sm:left-6 sm:h-0.5 sm:w-full ${
                    i < current ? "bg-ink" : "bg-line"
                  }`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                  i === current
                    ? "border-ink bg-signal text-[#002F2F]"
                    : done
                      ? "border-ink bg-ink text-bg"
                      : "border-line bg-bg text-muted"
                }`}
              >
                {done && i < current ? "✓" : i + 1}
              </span>
              <span className="flex flex-col">
                <span className={`font-bold ${done ? "" : "text-muted"}`}>{step.label}</span>
                <span className="text-sm text-muted">
                  {step.date ? format.dateTime(step.date, dateFormat) : i === current ? t("inProgress") : done ? "" : t("upcoming")}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Le colis : transporteur, numéro, livraison estimée et étapes remontées par le transporteur. */
function Parcel({ order }: { order: TrackedOrder }) {
  const t = useTranslations("orderTracking");
  const format = useFormatter();
  const trackingLabel = useTrackingLabel();
  const events = parseTrackingEvents(order.trackingEvents);
  const label = trackingLabel(order.trackingStatus);
  const problem = trackingProblem(order.trackingStatus);
  const shipped = order.fulfillmentStatus === "SHIPPED" || order.fulfillmentStatus === "DELIVERED";

  return (
    <section aria-labelledby="parcel-title" className="flex flex-col gap-5 self-start border border-line p-5 sm:p-7">
      <h2 id="parcel-title" className="m-0 text-2xl font-extrabold">
        {t("parcelTitle")}
      </h2>

      {!shipped ? (
        <p className="m-0 text-lg">
          {t("notShipped")}
        </p>
      ) : (
        <>
          <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {label && (
              <div>
                <dt className="text-sm text-muted">{t("status")}</dt>
                <dd className={`m-0 text-lg font-bold ${problem ? "text-[#B42318]" : ""}`}>{label}</dd>
              </div>
            )}
            {order.trackingEstDelivery && order.trackingStatus !== "delivered" && !problem && (
              <div>
                <dt className="text-sm text-muted">{t("estimated")}</dt>
                <dd className="m-0 text-lg font-bold first-letter:uppercase">{format.dateTime(order.trackingEstDelivery, dayFormat)}</dd>
              </div>
            )}
            {order.carrier && (
              <div>
                <dt className="text-sm text-muted">{t("carrier")}</dt>
                <dd className="m-0 font-semibold">{order.carrier}</dd>
              </div>
            )}
            {order.trackingNumber && (
              <div>
                <dt className="text-sm text-muted">{t("trackingNumber")}</dt>
                <dd className="m-0 font-mono font-semibold">{order.trackingNumber}</dd>
              </div>
            )}
          </dl>

          {problem && (
            <p className="m-0 bg-warm p-4">
              {t("problem", { number: formatOrderNumber(order.number) })}
            </p>
          )}

          {events.length > 0 ? (
            <ol className="m-0 flex list-none flex-col p-0" aria-label={t("events")}>
              {events.map((e, i) => (
                <li key={`${e.datetime}-${e.status}-${e.message}`} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < events.length - 1 && (
                    <span aria-hidden="true" className="absolute top-4 left-[5px] h-full w-0.5 bg-line" />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative mt-1.5 size-3 shrink-0 rounded-full ${i === 0 ? "bg-link" : "bg-line"}`}
                  />
                  <div>
                    <p className={`m-0 ${i === 0 ? "font-bold" : "font-semibold"}`}>{e.message || trackingLabel(e.status)}</p>
                    <p className="m-0 text-sm text-muted">
                      {format.dateTime(new Date(e.datetime), dateTimeFormat)}
                      {e.location ? ` · ${e.location}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="m-0 text-muted">
              {t("noEvents")}
            </p>
          )}

          {order.trackingUrl && (
            <a
              href={order.trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="w-fit rounded-full bg-ink px-6 py-3 font-bold text-bg"
            >
              {t("carrierSite")}
            </a>
          )}
          {order.trackingUpdatedAt && (
            <p className="m-0 text-sm text-muted">{t("updated", { date: format.dateTime(order.trackingUpdatedAt, dateTimeFormat) })}</p>
          )}
        </>
      )}
    </section>
  );
}

type Address = { name?: string; line1?: string; line2?: string | null; postal_code?: string; city?: string; country?: string };

function addressLines(json: unknown, locale: string) {
  if (!json || typeof json !== "object" || Array.isArray(json)) return [];
  const a = json as Address;
  return [a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.country ? countryName(a.country, locale) : null].filter(
    (l): l is string => Boolean(l && l.trim()),
  );
}

/** Articles, adresse de livraison, total et facture. */
function Summary({ order, invoiceHref }: { order: TrackedOrder; invoiceHref: string }) {
  const t = useTranslations("orderTracking");
  const locale = useLocale();
  const c = catalogText(useTranslations("catalog"), locale);
  const address = addressLines(order.shippingAddress, locale);
  return (
    <aside aria-label={t("summary")} className="flex flex-col gap-6">
      <section aria-labelledby="items-title" className="flex flex-col gap-4">
        <h2 id="items-title" className="m-0 text-xl font-extrabold">
          {t("items")}
        </h2>
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {order.items.map((item) => (
            <li key={item.sku} className="flex gap-4">
              <div className="relative size-20 shrink-0 bg-surface">
                {item.image && <CloudinaryImage src={item.image} alt="" fill sizes="80px" className="object-cover" />}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link href={`/produit/${item.productSlug}`} className="link-hover font-bold">
                  {localized(locale, item.productName, item.productNameEn)}
                </Link>
                <span className="text-sm text-muted">
                  {localized(locale, item.colorwayName, item.colorwayNameEn)} · {c.sizeLabel(item.sizeLabel)} · {t("qty", { count: item.quantity })}
                </span>
              </div>
              <span className="font-bold">{c.price(item.unitPriceCents * item.quantity, order.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-1 border-t border-line pt-4">
          <div className="flex justify-between text-muted">
            <span>{t("shipping")}</span>
            <span>{order.shippingCents === 0 ? t("free") : c.price(order.shippingCents, order.currency)}</span>
          </div>
          <div className="flex justify-between text-lg font-extrabold">
            <span>{t("total")}</span>
            <span>{c.price(order.totalCents, order.currency)}</span>
          </div>
        </div>
      </section>

      {address.length > 0 && (
        <section aria-labelledby="address-title" className="flex flex-col gap-2">
          <h2 id="address-title" className="m-0 text-xl font-extrabold">
            {t("address")}
          </h2>
          <address className="not-italic">
            {address.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </address>
        </section>
      )}

      {order.status === "PAID" && (
        <a href={`${invoiceHref}?telecharger`} className="link-hover w-fit font-semibold text-link">
          {t("invoice")}
        </a>
      )}
    </aside>
  );
}
