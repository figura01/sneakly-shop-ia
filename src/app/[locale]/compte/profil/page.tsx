import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import AddressForm, { ShippingAddressSection } from "@/components/account/AddressForm";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { Link, redirect } from "@/i18n/navigation";
import { addressLines } from "@/lib/addresses";
import { deliveryAddress, getCustomerAddresses } from "@/server/addresses";
import { getSession } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("profile");
  return { title: t("metaTitle"), robots: { index: false } };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function ProfilePage({ searchParams }: Props) {
  return (
    <>
      <PromoBar />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1440px] px-4 pt-8 pb-14 sm:px-8">
        <Suspense fallback={<div aria-busy="true" className="h-96 animate-pulse bg-surface" />}>
          <Profile searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function Profile({ searchParams }: Props) {
  const { retour } = await searchParams;
  const locale = await getLocale();
  const t = await getTranslations("profile");
  const session = await getSession();
  if (!session) return redirect({ href: `/connexion?retour=${locale === "en" ? "/en" : ""}/compte/profil`, locale });
  const { user } = session;
  const addresses = await getCustomerAddresses(user.id);
  const delivery = deliveryAddress(addresses);
  const fromCart = retour === "panier";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Link href={fromCart ? "/panier" : "/compte"} className="link-hover w-fit text-sm font-semibold text-link">
          ← {fromCart ? t("backToCart") : t("account")}
        </Link>
        <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">{t("title")}</h1>
        <p className="m-0 text-lg text-muted">
          {user.name} · {user.email}
        </p>
      </div>

      <div className="flex flex-col gap-1 bg-surface p-5 sm:p-7" aria-live="polite">
        <p className="m-0 text-sm font-bold tracking-[0.06em] text-link uppercase">{t("deliveredTo")}</p>
        {delivery ? (
          <>
            <p className="m-0 text-lg font-bold">{addressLines(delivery, locale).join(", ")}</p>
            <p className="m-0 text-muted">
              {delivery.source === "SHIPPING" ? t("sourceShipping") : t("sourceHome")} {t("reused")}
            </p>
          </>
        ) : (
          <p className="m-0 text-lg">
            {t("noAddress")}
          </p>
        )}
        {fromCart && (
          <p className="m-0 mt-2 text-sm text-muted">
            {t("pendingOrderHint")}
          </p>
        )}
      </div>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <section aria-labelledby="home-title" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="home-title" className="m-0 text-2xl font-extrabold">
              {t("homeTitle")}
            </h2>
            <p className="m-0 text-muted">{t("homeText")}</p>
          </div>
          <AddressForm kind="HOME" address={addresses.home} defaultName={user.name} />
        </section>

        <section aria-labelledby="shipping-title" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="shipping-title" className="m-0 text-2xl font-extrabold">
              {t("shippingTitle")}
            </h2>
            <p className="m-0 text-muted">{t("shippingText")}</p>
          </div>
          <ShippingAddressSection address={addresses.shipping} defaultName={user.name} hasHome={addresses.home !== null} />
        </section>
      </div>
    </div>
  );
}
