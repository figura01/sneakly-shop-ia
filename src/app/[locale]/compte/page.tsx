import type { Metadata } from "next";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import NextLink from "next/link";
import { Suspense } from "react";
import SignOutButton from "@/components/account/SignOutButton";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { Link, redirect } from "@/i18n/navigation";
import { formatPrice, localized } from "@/lib/catalog";
import { formatOrderNumber } from "@/lib/checkout";
import { getSession, isAdmin } from "@/server/auth";
import { listCustomerOrders, type CustomerOrder } from "@/server/orders";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function ComptePage() {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <Suspense fallback={<div aria-busy="true" className="h-72 animate-pulse bg-surface" />}>
          <Account />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Account() {
  const session = await getSession();
  const locale = await getLocale();
  const t = await getTranslations("account");
  // Cookie expiré ou session révoquée (le proxy ne vérifie que la présence du cookie)
  if (!session) return redirect({ href: `/connexion?retour=${locale === "en" ? "/en" : ""}/compte`, locale });
  const { user } = session;
  const orders = await listCustomerOrders(user);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm font-bold tracking-[0.08em] text-link uppercase">{t("eyebrow")}</p>
          <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">{t("hello", { name: firstName(user.name) })}</h1>
          <p className="m-0 text-lg text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/compte/profil" className="rounded-full border border-ink px-6 py-3 font-bold text-ink">
            {t("profile")}
          </Link>
          {isAdmin(user) && (
            // Administration : toujours en français, hors du système de langues
            <NextLink href="/admin" className="rounded-full bg-ink px-6 py-3 font-bold text-bg">
              {t("admin")}
            </NextLink>
          )}
          <SignOutButton />
        </div>
      </div>

      <section aria-labelledby="orders-title" className="flex flex-col gap-5">
        <h2 id="orders-title" className="m-0 text-2xl font-extrabold">
          {t("orders")}
        </h2>
        {orders.length === 0 ? (
          <div className="flex flex-col items-start gap-4 bg-surface p-6">
            <p className="m-0 text-lg">{t("noOrders")}</p>
            <Link href="/running" className="rounded-full bg-signal px-6 py-3 font-bold text-[#002F2F]">
              {t("discover")}
            </Link>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function OrderRow({ order }: { order: CustomerOrder }) {
  const t = useTranslations("account");
  const tTracking = useTranslations("tracking");
  const format = useFormatter();
  const locale = useLocale();
  const count = order.items.reduce((sum, i) => sum + i.quantity, 0);
  return (
    <li className="flex flex-col gap-3 border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="m-0 text-lg font-bold">
          <Link href={`/compte/commandes/${order.id}`} className="link-hover">
            {t("order", { number: formatOrderNumber(order.number) })}
          </Link>
          <span
            className={`ml-3 inline-block rounded-full px-3 py-0.5 align-middle text-sm font-semibold ${
              order.status === "PAID" ? "bg-surface text-ink" : "bg-warm text-ink"
            }`}
          >
            {t(`status.${order.status}`)}
          </span>
        </p>
        <p className="m-0 text-sm text-muted">
          {format.dateTime(order.paidAt ?? order.createdAt, { day: "numeric", month: "long", year: "numeric" })} ·{" "}
          {t("itemCount", { count })}{" "}
          {order.items.map((i) => localized(locale, i.productName, i.productNameEn)).join(", ")}
        </p>
      </div>
      <div className="flex flex-col gap-1 sm:items-end">
        <p className="m-0 text-xl font-extrabold">{formatPrice(order.totalCents, order.currency, { locale })}</p>
        {order.status === "PAID" && (
          <>
            <p className="m-0 text-sm text-muted">
              {t(`fulfillment.${order.fulfillmentStatus}`)}
              {order.trackingNumber && ` · ${[order.carrier, order.trackingNumber].filter(Boolean).join(" ")}`}
            </p>
            {order.trackingStatus && (
              <p className="m-0 text-sm font-semibold">
                {t("parcel")} {tTracking.has(`status.${order.trackingStatus}`) ? tTracking(`status.${order.trackingStatus}`) : order.trackingStatus}
              </p>
            )}
            <Link href={`/compte/commandes/${order.id}`} className="link-hover text-sm font-semibold text-link">
              {t("track")}
            </Link>
            <a href={`${locale === "en" ? "/en" : ""}/compte/commandes/${order.id}/facture?telecharger`} className="link-hover text-sm font-semibold text-link">
              {t("invoice")}
            </a>
          </>
        )}
      </div>
    </li>
  );
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "";
}
