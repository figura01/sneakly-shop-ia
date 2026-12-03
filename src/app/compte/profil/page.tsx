import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AddressForm, { ShippingAddressSection } from "@/components/account/AddressForm";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PromoBar from "@/components/PromoBar";
import { addressLines } from "@/lib/addresses";
import { deliveryAddress, getCustomerAddresses } from "@/server/addresses";
import { getSession } from "@/server/auth";

export const metadata: Metadata = {
  title: "Mon profil · Sneakly",
  robots: { index: false },
};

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
  const session = await getSession();
  if (!session) redirect("/connexion?retour=/compte/profil");
  const { user } = session;
  const addresses = await getCustomerAddresses(user.id);
  const delivery = deliveryAddress(addresses);
  const fromCart = retour === "panier";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Link href={fromCart ? "/panier" : "/compte"} className="link-hover w-fit text-sm font-semibold text-link">
          ← {fromCart ? "Retour au panier" : "Mon compte"}
        </Link>
        <h1 className="m-0 text-[40px] leading-none font-extrabold tracking-[-0.02em]">Mon profil</h1>
        <p className="m-0 text-lg text-muted">
          {user.name} · {user.email}
        </p>
      </div>

      <div className="flex flex-col gap-1 bg-surface p-5 sm:p-7" aria-live="polite">
        <p className="m-0 text-sm font-bold tracking-[0.06em] text-link uppercase">Vos commandes sont livrées à</p>
        {delivery ? (
          <>
            <p className="m-0 text-lg font-bold">{addressLines(delivery).join(", ")}</p>
            <p className="m-0 text-muted">
              {delivery.source === "SHIPPING" ? "Votre adresse de livraison." : "Votre domicile (aucune adresse de livraison renseignée)."}{" "}
              Elle est reprise automatiquement au paiement.
            </p>
          </>
        ) : (
          <p className="m-0 text-lg">
            Aucune adresse enregistrée : elle vous sera demandée à chaque paiement. Renseignez votre domicile pour ne plus la saisir.
          </p>
        )}
        {fromCart && (
          <p className="m-0 mt-2 text-sm text-muted">
            Une commande en cours garde l&apos;adresse du moment où vous avez cliqué sur « Commander » : après un changement,
            revenez au panier et commandez de nouveau.
          </p>
        )}
      </div>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <section aria-labelledby="home-title" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="home-title" className="m-0 text-2xl font-extrabold">
              Adresse de domicile
            </h2>
            <p className="m-0 text-muted">Votre adresse civile. Vos colis y sont livrés si vous n&apos;indiquez pas d&apos;autre adresse.</p>
          </div>
          <AddressForm kind="HOME" address={addresses.home} defaultName={user.name} />
        </section>

        <section aria-labelledby="shipping-title" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="shipping-title" className="m-0 text-2xl font-extrabold">
              Adresse de livraison
            </h2>
            <p className="m-0 text-muted">Facultative : bureau, point de chute, proche… Elle remplace le domicile pour la livraison.</p>
          </div>
          <ShippingAddressSection address={addresses.shipping} defaultName={user.name} hasHome={addresses.home !== null} />
        </section>
      </div>
    </div>
  );
}
