import type { Metadata } from "next";
import { connection } from "next/server";
import { Link } from "@/i18n/navigation";
import LegalLayout, { MultilineAddress } from "@/components/legal/LegalLayout";
import { SHIPPING_COUNTRIES } from "@/lib/checkout";
import { formatRate, VAT_EXEMPT_MENTION } from "@/lib/invoices";
import { getCachedShopSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Conditions générales de vente · Sneakly",
  description: "Commande, prix, paiement, livraison, droit de rétractation, retours et garanties sur la boutique Sneakly.",
  alternates: { canonical: "/cgv" },
};

const countryNames = new Intl.DisplayNames(["fr"], { type: "region" });

export default function TermsPage() {
  return (
    <LegalLayout current="/cgv" title="Conditions générales de vente">
      <Content />
    </LegalLayout>
  );
}

async function Content() {
  await connection(); // rendu à la demande : pas de base de données au build de l'image Docker
  const s = await getCachedShopSettings();
  const countries = SHIPPING_COUNTRIES.map((c) => countryNames.of(c) ?? c).join(", ");
  const vat = s.vatMode === "EXEMPT" ? `Les prix sont nets : ${VAT_EXEMPT_MENTION}.` : `Les prix sont TTC, TVA française de ${formatRate(s.vatRateBps)} incluse.`;
  const contact = (
    <a href={`mailto:${s.email}`}>{s.email}</a>
  );

  return (
    <>
      <p className="legal-note">
        Sneakly est une boutique de démonstration : aucune commande n&apos;est réellement expédiée et les paiements se font en mode
        test. Ces conditions montrent ce qu&apos;une boutique en ligne française doit prévoir.
      </p>

      <h2 id="objet">1. Objet</h2>
      <p>
        Les présentes conditions régissent les ventes conclues sur ce site entre {s.legalName}, {s.legalForm}, SIRET {s.siret}{" "}
        (ci-après « Sneakly ») et toute personne physique agissant en tant que consommateur (ci-après « le client »). Passer
        commande vaut acceptation de ces conditions, dans leur version en ligne au jour de la commande.
      </p>

      <h2 id="produits">2. Produits</h2>
      <p>
        Les caractéristiques essentielles de chaque article (matières, pointures, amorti, drop, poids…) figurent sur sa fiche. Les
        photos sont aussi fidèles que possible ; de légères différences de teinte peuvent subsister selon l&apos;écran. Les
        articles sont proposés dans la limite des stocks disponibles, affichés en temps réel sur la fiche.
      </p>

      <h2 id="prix">3. Prix</h2>
      <p>
        {vat} Ils sont indiqués dans la devise choisie et peuvent changer à tout moment ; le prix facturé est celui affiché au
        moment de la commande. La livraison est actuellement offerte.
      </p>

      <h2 id="commande">4. Commande</h2>
      <p>
        Le client ajoute les articles au panier, vérifie le récapitulatif (articles, tailles, quantités, total) puis clique sur
        « Commander ». Prix et stock sont alors vérifiés et les articles réservés pendant 35 minutes, le temps du paiement. La
        vente est conclue au paiement accepté : le client reçoit un e-mail de confirmation, avec sa facture en pièce jointe. Le
        compte client est facultatif.
      </p>

      <h2 id="paiement">5. Paiement</h2>
      <p>
        Le paiement s&apos;effectue en ligne par carte bancaire ou par les moyens proposés à l&apos;écran, via Stripe, prestataire
        de paiement agréé. Les données de carte sont saisies et conservées par Stripe : Sneakly n&apos;y a jamais accès. Le
        compte est débité au moment de la commande.
      </p>

      <h2 id="livraison">6. Livraison</h2>
      <p>Livraison à l&apos;adresse indiquée au paiement, dans les pays suivants : {countries}.</p>
      <p>
        Les commandes sont préparées sous 1 à 2 jours ouvrés, puis livrées en 2 à 4 jours ouvrés en France métropolitaine (un
        peu plus pour les autres pays). Un e-mail avec le numéro de suivi est envoyé à l&apos;expédition. En tout état de
        cause, la livraison intervient au plus tard 30 jours après la commande ; à défaut, le client peut annuler sa commande et
        être remboursé dans les conditions des articles L216-2 et suivants du Code de la consommation.
      </p>
      <p>
        Le client vérifie le colis à réception et signale toute anomalie (colis abîmé, article manquant) au transporteur et à{" "}
        {contact} dans les meilleurs délais. Les risques de perte ou d&apos;endommagement sont transférés au client à la remise
        du colis.
      </p>

      <h2 id="retractation">7. Droit de rétractation et retours</h2>
      <p>
        Le client dispose de <strong>14 jours à compter de la réception</strong> de sa commande pour se rétracter, sans avoir à
        se justifier (articles L221-18 et suivants du Code de la consommation). Il suffit d&apos;envoyer une déclaration claire
        à {contact}, par exemple avec le formulaire ci-dessous.
      </p>
      <p>
        Les articles sont à renvoyer au plus tard 14 jours après cette déclaration, neufs, non portés à l&apos;extérieur et
        dans leur emballage d&apos;origine, à l&apos;adresse : <MultilineAddress value={s.address.replace(/\n/g, ", ")} />. Les
        frais de retour sont offerts aux clients disposant d&apos;un compte Sneakly ; ils restent sinon à la charge du client.
        Un article abîmé ou porté peut voir son remboursement réduit de la dépréciation constatée.
      </p>
      <p>
        Sneakly rembourse la totalité des sommes versées, livraison initiale comprise, au plus tard 14 jours après la
        rétractation, avec le moyen de paiement utilisé lors de la commande. Le remboursement peut être différé jusqu&apos;à
        réception des articles ou de la preuve de leur expédition.
      </p>
      <h3>Formulaire de rétractation</h3>
      <blockquote>
        À l&apos;attention de {s.legalName}, <MultilineAddress value={s.address.replace(/\n/g, ", ")} />, {s.email} :
        <br />
        Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ci-dessous :
        <br />
        Commandé le / reçu le : … · Numéro de commande (SNK-…) : …
        <br />
        Nom du client : … · Adresse du client : …
        <br />
        Date : … · Signature (uniquement en cas de notification sur papier) : …
      </blockquote>

      <h2 id="garanties">8. Garanties légales</h2>
      <p>
        Tous les articles bénéficient, sans supplément de prix, de la <strong>garantie légale de conformité</strong> (articles
        L217-3 à L217-20 du Code de la consommation) et de la <strong>garantie des vices cachés</strong> (articles 1641 à 1649
        du Code civil).
      </p>
      <p>
        Le consommateur dispose d&apos;un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en œuvre de
        la garantie légale de conformité en cas d&apos;apparition d&apos;un défaut de conformité. Durant ce délai, il n&apos;est
        tenu d&apos;établir que l&apos;existence du défaut de conformité et non la date d&apos;apparition de celui-ci. La
        garantie légale de conformité emporte obligation de fournir toutes les mises à jour nécessaires au maintien de la
        conformité du bien. Elle donne au consommateur droit à la réparation ou au remplacement du bien dans un délai de trente
        jours suivant sa demande, sans frais et sans inconvénient majeur pour lui. Si le bien est réparé dans le cadre de la
        garantie, le consommateur bénéficie d&apos;une extension de six mois de la garantie initiale. Le consommateur peut
        obtenir une réduction du prix d&apos;achat en conservant le bien, ou mettre fin au contrat en se faisant rembourser
        intégralement contre restitution du bien, si le vendeur refuse de réparer ou remplacer le bien, si la réparation ou le
        remplacement intervient après un délai de trente jours, s&apos;ils occasionnent un inconvénient majeur, ou si la
        non-conformité persiste. Le consommateur n&apos;a pas droit à la résolution de la vente si le défaut de conformité est
        mineur. Toute période d&apos;immobilisation du bien en vue de sa remise en conformité suspend la garantie qui restait à
        courir jusqu&apos;à la délivrance du bien remis en état. Ces droits résultent de l&apos;application des articles L217-1
        à L217-32 du Code de la consommation.
      </p>
      <p>
        Indépendamment de cette garantie, le client peut mettre en œuvre la garantie contre les vices cachés dans un délai de
        deux ans à compter de la découverte du défaut, et choisir entre la résolution de la vente ou une réduction du prix.
      </p>
      <p>Pour toute demande au titre des garanties : {contact}.</p>

      <h2 id="donnees">9. Données personnelles</h2>
      <p>
        Les données collectées lors de la commande servent à la traiter, la livrer et la facturer. Le détail des traitements et
        des droits du client figure dans la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2 id="litiges">10. Réclamations, médiation et droit applicable</h2>
      <p>
        Toute réclamation est à adresser d&apos;abord à {contact}. À défaut d&apos;accord dans un délai de deux mois, le client
        peut recourir gratuitement à un médiateur de la consommation (articles L611-1 et suivants du Code de la consommation).
        Boutique de démonstration : aucun médiateur n&apos;est désigné ; une boutique réelle doit indiquer ici le nom et
        l&apos;adresse du sien.
      </p>
      <p>
        Les présentes conditions sont soumises au droit français. Le client résidant dans un autre pays de l&apos;Union
        européenne conserve la protection des règles impératives de son pays de résidence.
      </p>
    </>
  );
}
