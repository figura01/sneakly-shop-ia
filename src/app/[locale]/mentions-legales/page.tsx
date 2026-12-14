import type { Metadata } from "next";
import { connection } from "next/server";
import LegalLayout, { MultilineAddress } from "@/components/legal/LegalLayout";
import { Link } from "@/i18n/navigation";
import { getCachedShopSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Mentions légales · Sneakly",
  description: "Éditeur, hébergeur et contact de la boutique Sneakly.",
  alternates: { canonical: "/mentions-legales" },
};

export default function LegalNoticePage() {
  return (
    <LegalLayout current="/mentions-legales" title="Mentions légales">
      <Content />
    </LegalLayout>
  );
}

async function Content() {
  await connection(); // rendu à la demande : pas de base de données au build de l'image Docker
  const s = await getCachedShopSettings();
  return (
    <>
      <p className="legal-note">
        Sneakly est une boutique de démonstration : les informations ci-dessous sont fictives et aucune commande n&apos;est
        réellement expédiée.
      </p>

      <h2 id="editeur">Éditeur du site</h2>
      <address>
        <strong>{s.legalName}</strong>
        <br />
        {s.legalForm}
        {s.shareCapital ? ` au capital de ${s.shareCapital}` : ""}
        <br />
        <MultilineAddress value={s.address} />
      </address>
      <ul>
        <li>SIRET : {s.siret}</li>
        {s.rcs && <li>RCS : {s.rcs}</li>}
        {s.vatNumber && <li>N° de TVA intracommunautaire : {s.vatNumber}</li>}
        <li>
          E-mail : <a href={`mailto:${s.email}`}>{s.email}</a>
        </li>
        {s.phone && <li>Téléphone : {s.phone}</li>}
      </ul>
      <p>Directeur de la publication : le représentant légal de {s.legalName}.</p>

      <h2 id="hebergement">Hébergement</h2>
      <p>
        Site hébergé par OVH SAS, 2 rue Kellermann, 59100 Roubaix, France (ovhcloud.com). Les photos des produits sont servies par
        Cloudinary Ltd., les paiements traités par Stripe Payments Europe Ltd. (Dublin, Irlande).
      </p>

      <h2 id="propriete">Propriété intellectuelle</h2>
      <p>
        Les textes, photos, logos et éléments graphiques de ce site appartiennent à {s.legalName} ou sont utilisés avec
        l&apos;autorisation de leurs auteurs. Toute reproduction sans accord écrit préalable est interdite.
      </p>

      <h2 id="contact">Contact</h2>
      <p>
        Une question sur une commande, un retour ou vos données ? Écrivez-nous à <a href={`mailto:${s.email}`}>{s.email}</a>
        {s.phone ? `, ou appelez le ${s.phone}` : ""}. Nous répondons sous deux jours ouvrés.
      </p>
      <p>
        Voir aussi nos <Link href="/cgv">conditions générales de vente</Link> et notre{" "}
        <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>
    </>
  );
}
