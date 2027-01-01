import type { Metadata } from "next";
import { connection } from "next/server";
import LegalLayout, { MultilineAddress } from "@/components/legal/LegalLayout";
import { getCachedShopSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Confidentialité et cookies · Sneakly",
  description: "Données personnelles collectées par Sneakly, durées de conservation, vos droits et cookies utilisés.",
  alternates: { canonical: "/confidentialite" },
};

export default function PrivacyPage() {
  return (
    <LegalLayout current="/confidentialite" title="Confidentialité et cookies">
      <Content />
    </LegalLayout>
  );
}

async function Content() {
  await connection(); // rendu à la demande : pas de base de données au build de l'image Docker
  const s = await getCachedShopSettings();
  const contact = <a href={`mailto:${s.email}`}>{s.email}</a>;
  return (
    <>
      <h2 id="responsable">Responsable du traitement</h2>
      <address>
        {s.legalName}, <MultilineAddress value={s.address.replace(/\n/g, ", ")} /> · {contact}
      </address>

      <h2 id="donnees">Données collectées et finalités</h2>
      <ul>
        <li>
          <strong>Commande</strong> : nom, e-mail, téléphone, adresse de livraison, articles achetés. Pour préparer, livrer et
          facturer la commande, et vous envoyer les e-mails de confirmation et d&apos;expédition (exécution du contrat).
        </li>
        <li>
          <strong>Compte client</strong> (facultatif) : nom, e-mail, mot de passe (enregistré chiffré, jamais lisible), ou
          identifiant transmis par Google ou Facebook si vous vous connectez avec eux, et les adresses de domicile et de
          livraison (avec un téléphone facultatif) que vous enregistrez dans votre profil. Pour accéder à vos commandes et
          factures, et livrer vos commandes sans ressaisir votre adresse (exécution du contrat).
        </li>
        <li>
          <strong>Paiement</strong> : saisi directement chez Stripe. Sneakly ne voit ni ne conserve vos données de carte, seulement
          la référence du paiement.
        </li>
        <li>
          <strong>Sécurité</strong> : une empreinte de votre adresse IP (pas l&apos;adresse elle-même) est jointe à la commande
          pour empêcher le blocage du stock par de fausses commandes. Passé 24 heures, elle est effacée dès la commande
          suivante sur le site (intérêt légitime).
        </li>
        <li>
          <strong>Facturation</strong> : vos coordonnées figurent sur la facture, que la loi nous oblige à conserver (obligation
          légale).
        </li>
      </ul>
      <p>Aucune donnée n&apos;est vendue ni utilisée à des fins publicitaires.</p>

      <h2 id="destinataires">Destinataires</h2>
      <p>
        Vos données sont réservées à l&apos;équipe Sneakly et à nos prestataires techniques, qui ne les utilisent que pour nous :
        OVH (hébergement, France), Stripe (paiement), notre prestataire d&apos;envoi d&apos;e-mails, le transporteur choisi pour
        la livraison, et Google ou Facebook si vous les utilisez pour vous connecter. Certains de ces prestataires peuvent
        traiter des données hors de l&apos;Union européenne, dans le cadre de garanties reconnues (clauses contractuelles types
        de la Commission européenne ou cadre de protection des données UE–États-Unis).
      </p>

      <h2 id="conservation">Durées de conservation</h2>
      <ul>
        <li>Compte client : tant qu&apos;il est actif, puis supprimé après 3 ans sans connexion.</li>
        <li>Commandes : 5 ans après la commande (délai de prescription), pour le suivi et les garanties.</li>
        <li>Factures : 10 ans (article L123-22 du Code de commerce).</li>
        <li>Session de connexion : 30 jours, prolongée à chaque visite.</li>
      </ul>

      <h2 id="droits">Vos droits</h2>
      <p>
        Vous pouvez accéder à vos données, les faire rectifier ou effacer, vous opposer à leur traitement, en demander la
        limitation ou les recevoir dans un format réutilisable (portabilité), en écrivant à {contact}. Nous répondons sous un
        mois. Les données que la loi nous oblige à garder (factures) ne peuvent pas être effacées avant la fin de leur durée de
        conservation.
      </p>
      <p>
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL (cnil.fr).
      </p>

      <h2 id="cookies">Cookies et stockage local</h2>
      <p>Sneakly n&apos;utilise ni cookie publicitaire ni outil de mesure d&apos;audience. Seuls sont déposés :</p>
      <ul>
        <li>
          <strong>Le cookie de session</strong>, si vous vous connectez à votre compte : il vous garde connecté (30 jours).
        </li>
        <li>
          <strong>Le cookie de commande</strong>, quand vous passez commande : il réserve la page de paiement à votre
          navigateur (2 heures).
        </li>
        <li>
          <strong>Les cookies de Stripe</strong> sur la page de paiement, nécessaires à la sécurité du paiement et à la lutte
          contre la fraude.
        </li>
        <li>
          <strong>Le stockage local du navigateur</strong> pour votre panier et le choix du thème clair ou sombre : ces
          informations restent sur votre appareil.
        </li>
      </ul>
      <p>
        Tous sont indispensables au fonctionnement du site ou demandés par vous : ils ne nécessitent pas de consentement
        (article 82 de la loi Informatique et Libertés), d&apos;où l&apos;absence de bandeau cookies. Vous pouvez les supprimer à
        tout moment dans les réglages de votre navigateur (le panier sera alors vidé).
      </p>
    </>
  );
}
