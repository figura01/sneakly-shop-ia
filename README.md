# Sneakly

Boutique en ligne de sneakers urbaines et de chaussures de running, construite avec Next.js 16 (App Router, Cache Components), TypeScript et Tailwind CSS v4.

## Démarrer

### Tout en Docker

```bash
cp .env.example .env        # puis changer le mot de passe
docker compose up -d --build   # migrations + catalogue de démonstration, puis l'app
```

Trois services : `db` (Postgres 18), `migrate` (applique les migrations Prisma et le catalogue de démonstration, puis s'arrête) et `web` (Next.js en mode `standalone`, http://localhost:3000). État de l'app et de la base : http://localhost:3000/api/health.

### En local avec la base dans Docker

```bash
cp .env.example .env
npm install                 # lance aussi `prisma generate`
npm run setup               # démarre la base, attend qu'elle soit prête, migrations + catalogue
npm run dev
```

Ensuite, au quotidien : `npm run db:up` puis `npm run dev`.

Si le port 5432 est déjà pris (un autre projet avec sa propre base), choisis un autre port dans `.env`, par exemple `DB_PORT=5433`, et mets le même port dans `DATABASE_URL` (`localhost:5433`).

### Commandes base de données

| Commande | Rôle |
|---|---|
| `npm run db:up` | démarre la base Docker et attend qu'elle soit prête (`--wait` sur son healthcheck) |
| `npm run setup` | `db:up` + migrations + catalogue de démonstration |
| `npm run db:migrate` | crée une migration après une modification de `prisma/schema.prisma` (dev) |
| `npm run db:deploy` | applique les migrations existantes (prod, utilisé par le service `migrate`) |
| `npm run db:seed` | crée ou met à jour le catalogue de démonstration (rejouable, ne supprime rien et n'écrase pas les stocks) |
| `npm run db:studio` | ouvre Prisma Studio |

## Design

- Maquette de référence : « H · Running » (palette validée le 27/11/2026).
- Couleurs : `#002F2F` sarcelle profond, `#046380` bleu pétrole, `#DCE6E2` Brume (survol `#CBD9D4`), `#EFE8DC` lin, `#66703F` kaki olive, `#F5C518` jaune (CTA).
- Police : Barlow (via `next/font`).
- Mode clair / sombre : attribut `data-theme` sur `<html>`, mémorisé dans `localStorage`, préférence système par défaut. Les jetons sont dans `src/app/globals.css`.

## Architecture

Tout est dans Next.js (pas de backend séparé) :

- lecture des données dans les Server Components, via `src/server/` ;
- écritures via des Server Actions ;
- `src/server/db.ts` : instance unique de Prisma (driver `@prisma/adapter-pg`) ;
- `src/server/products.ts` : accès aux produits. Les pages n'appellent jamais Prisma directement. Les lectures attendent la requête (`connection()`, la base n'existe pas pendant le build Docker) puis sont mises en cache quelques minutes (`"use cache"`, tag `products`).

### Modèle du catalogue

| Table | Rôle |
|---|---|
| `Product` | le modèle : nom, type (chaussure, vêtement, accessoire), univers (Running, Trail, Lifestyle), genre, terrain, amorti, drop, poids, badge, meilleure vente, en ligne ou non, date de sortie |
| `Colorway` | un coloris du modèle (code « 001 », nom, couleurs de la silhouette), le premier est celui par défaut |
| `ProductImage` | les photos d'un coloris : `url` contient le public_id Cloudinary (`sneakly/products/<slug>-<code>-<n>`) ; sans photo, la silhouette sert de visuel |
| `Variant` | une taille d'un coloris = l'article vendu (SKU unique) et son stock |
| `Price` | un prix fixe par devise (EUR, USD, GBP, CHF), avec un prix barré facultatif |

Libellés français, slugs d'URL des terrains et formatage des prix : `src/lib/catalog.ts`. Images : Cloudinary (cloud `figura`, réglable avec `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`), via `src/components/CloudinaryImage.tsx` qui demande à Cloudinary la taille et le format (`f_auto`) de chaque image. Données de démonstration : `prisma/seed-data.ts`.

## Paiement (Stripe Checkout)

Commande invitée ou rattachée au compte, payée sur la page `/paiement` du site, où s'affiche le formulaire de paiement Stripe intégré (Embedded Checkout ; repli sur la page hébergée par Stripe sans clé publique) (carte, Apple Pay, Google Pay… selon les moyens activés dans le tableau de bord Stripe). Aucune donnée de carte ne passe par le site.

1. **« Commander »** (`/panier`) envoie seulement les SKU et quantités à `POST /api/commande`. Le serveur relit prix et stock en base (jamais ceux du navigateur), crée la commande `PENDING` et **réserve le stock** dans la même transaction, puis ouvre une session Stripe de 35 minutes. Si le stock ou un prix a changé, le panier est mis à jour et le client revérifie avant de payer.
2. **Paiement accepté** : le webhook `checkout.session.completed` passe la commande en `PAID` (coordonnées et adresse de livraison saisies chez Stripe). La page `/commande/confirmation` relit aussi la session chez Stripe, au cas où le webhook arriverait après le client, et vide le panier.
   `/paiement` ne s'ouvre que dans le navigateur qui a passé la commande (cookie signé `commande`, 2 h) ou avec le compte du client (`src/server/checkout-access.ts`).
3. **Paiement abandonné** : bouton « Modifier mon panier » de `/paiement` (ou retour de la page hébergée, `/commande/annulee`) : la session est fermée tout de suite ; ou session expirée (webhook `checkout.session.expired`) : la commande passe en `CANCELED` et le stock est rendu. Filet de sécurité : à chaque nouvelle commande, les réservations expirées depuis plus de 5 min sont revérifiées auprès de Stripe.

Chaque changement de statut est conditionnel (`UPDATE … WHERE status = 'PENDING'`) : un événement reçu deux fois, ou traité en même temps par le webhook et la page de confirmation, ne s'applique qu'une fois. Code : `src/server/orders.ts`, `src/app/api/commande/route.ts`, `src/app/api/stripe/webhook/route.ts`.

| Table | Rôle |
|---|---|
| `Order` | numéro lisible (`SNK-000042`), statut (`PENDING`, `PAID`, `CANCELED`), devise et totaux, e-mail, nom, téléphone et adresse de livraison, identifiants Stripe ; `userId` restera vide jusqu'aux comptes clients |
| `OrderItem` | une ligne : copie du nom, coloris, taille, photo et prix unitaire au moment de l'achat, lien vers la taille (`Variant`) |

### Variables

| Variable | Valeur |
|---|---|
| `STRIPE_SECRET_KEY` | clé secrète de **test** `sk_test_…` (Stripe > Développeurs > Clés API, mode test) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | clé publique de **test** `pk_test_…` : formulaire de paiement intégré au site (page `/paiement`). Lue par le serveur au démarrage, pas au build. Sans elle, repli sur la page de paiement hébergée par Stripe |
| `STRIPE_WEBHOOK_SECRET` | secret de signature `whsec_…` du webhook (voir ci-dessous) |
| `SITE_URL` | adresse publique du site, sans `/` final (`https://sneakly-shop.laurent-vuillaume.ovh` en production) |

Sans `STRIPE_SECRET_KEY`, le site fonctionne et « Commander » répond que le paiement n'est pas encore activé. Ces valeurs vont dans `.env` (local) et `/srv/apps/sneakly/.env` (VPS), jamais dans Git ni dans une conversation.

### Webhook

- **En local** : installer la [CLI Stripe](https://docs.stripe.com/stripe-cli), puis `stripe login` et `stripe listen --forward-to localhost:3000/api/stripe/webhook`. Copier le `whsec_…` affiché dans `STRIPE_WEBHOOK_SECRET` et relancer `npm run dev`.
- **En production** : Stripe (mode test) > Développeurs > Webhooks > *Ajouter une destination*, URL `https://sneakly-shop.laurent-vuillaume.ovh/api/stripe/webhook`, événements `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded` et `checkout.session.async_payment_failed`. Copier son secret de signature dans `STRIPE_WEBHOOK_SECRET`.

Carte de test : `4242 4242 4242 4242`, date future quelconque, CVC quelconque. Paiement refusé : `4000 0000 0000 0002`.

## Comptes clients (Better Auth)

Connexion par e-mail + mot de passe, Google et Facebook ([Better Auth](https://www.better-auth.com), adaptateur Prisma, plugin admin).

- Pages : `/connexion`, `/inscription`, `/compte` (commandes du client). Routes de l'API : `/api/auth/*`.
- Rôles : `CUSTOMER` (par défaut) ou `ADMIN`. Donner le rôle admin à un compte existant :
  `npm run admin:promote -- <e-mail>` (`--retirer` pour l'enlever). Si son adresse n'est pas vérifiée, la commande
  remplace son mot de passe et affiche le nouveau une seule fois.
- `/admin` : le proxy (`src/proxy.ts`) renvoie vers `/connexion` sans session, puis chaque page, Server Action
  ou route API d'administration appelle `requireAdmin()` (`src/server/auth.ts`). Un contrôle dans le layout ne suffit pas.
- Commandes : un client connecté voit sa commande rattachée à son compte (e-mail prérempli chez Stripe) ;
  la commande sans compte reste possible.
- Réservations de stock limitées (`src/server/orders.ts`) : 20 articles par commande, 5 paiements en attente et 20 commandes
  par heure, par adresse IP et par compte. L'adresse vient de `X-Forwarded-For` (Caddy), stockée en empreinte et effacée après 24 h.
- Pas encore d'envoi d'e-mails : ni vérification d'adresse, ni « mot de passe oublié » pour l'instant.

### Variables

| Variable | Rôle |
| --- | --- |
| `BETTER_AUTH_SECRET` | Obligatoire. Clé des sessions et des liens de suivi envoyés par e-mail (`/suivi/…`) : `openssl rand -base64 32`. La changer invalide les liens déjà envoyés. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Facultatif. Redirection autorisée : `<SITE_URL>/api/auth/callback/google` |
| `FACEBOOK_CLIENT_ID` / `FACEBOOK_CLIENT_SECRET` | Facultatif. Redirection OAuth valide : `<SITE_URL>/api/auth/callback/facebook` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Facultatif. Compte administrateur créé par le seed (voir ci-dessous) |

Sans identifiants Google ou Facebook, le bouton correspondant n'est pas affiché.

### Compte administrateur du seed

`npm run db:seed` (et le service Docker `migrate`) crée un compte administrateur (`prisma/seed-admin.ts`) :

- **En local** : `admin@admin.com` / `admin1234`, sauf si `ADMIN_EMAIL` et `ADMIN_PASSWORD` sont renseignés.
- **En production** (`NODE_ENV=production`, image `migrate` comprise) : seulement si `ADMIN_EMAIL` et `ADMIN_PASSWORD`
  sont renseignés. Le compte de développement n'y est jamais créé.
- Un compte déjà `ADMIN` n'est jamais modifié. Un compte client existant à cette adresse devient `ADMIN` ; si son adresse
  n'est pas vérifiée (n'importe qui a pu l'ouvrir), son mot de passe est remplacé par `ADMIN_PASSWORD` et ses sessions fermées.

## Factures

- Une facture par commande payée, émise automatiquement au paiement (webhook Stripe), ou à la première ouverture pour
  une commande payée plus ancienne. Numéro `FA-2026-000001` : continu et sans trou par année (heure de Paris), protégé
  par un verrou Postgres contre deux paiements simultanés.
- Le contenu (vendeur, client, lignes, TVA) est figé dans `Invoice.data` à l'émission : modifier les paramètres ou
  un produit ne change pas une facture déjà émise. Le PDF (`@react-pdf/renderer`) est rendu à la demande.
- TVA : prix TTC, TVA comprise calculée sur le total (20 % par défaut), ou franchise en base (« TVA non applicable,
  art. 293 B du CGI »), au choix dans `/admin/parametres`.
- Client : lien « Télécharger la facture » dans `/compte` (route `/compte/commandes/<id>/facture`, réservée au client
  de la commande). Administration : fiche commande et `/admin/factures`.

## E-mails de commande

- Confirmation au paiement (récapitulatif, adresse, facture PDF jointe) et avis d'expédition au premier passage en
  « Expédiée » ou « Livrée » (transporteur, numéro et lien de suivi pour Colissimo, Chronopost, UPS, DHL, Mondial Relay).
- Envoi par SMTP (n'importe quel fournisseur) : variables `SMTP_URL` et `MAIL_FROM`. Sans `SMTP_URL`, rien ne part,
  l'e-mail est seulement résumé dans les logs.
- Chaque e-mail automatique part une seule fois (webhook reçu deux fois compris) ; un échec n'empêche ni le paiement
  ni l'expédition. La fiche commande montre les dates d'envoi et permet de renvoyer chaque e-mail.

## En-têtes de sécurité

`security-headers.ts`, appliqué par `next.config.ts` : pas d'affichage dans un cadre, HSTS, `nosniff`, etc. La politique
complète sur les scripts, images et connexions (CSP) est en observation (`Content-Security-Policy-Report-Only`) : les écarts
s'affichent dans la console du navigateur sans rien bloquer. Un nouveau service externe (script, image, iframe) doit y être ajouté.

## Pages légales et SEO

- `/mentions-legales`, `/cgv`, `/confidentialite` : textes alimentés par les paramètres de la boutique
  (`/admin/parametres` : raison sociale, SIRET, adresse, TVA…), mis en cache et rafraîchis à l'enregistrement.
  Liens dans le pied de page, mention des CGV sous le bouton « Commander » du panier. Projet fictif : les textes le
  signalent ; une vraie boutique doit les faire relire et désigner un médiateur de la consommation.
- Pas de bandeau cookies : seuls le cookie de session, celui de la commande en cours (`commande`, 2 h), ceux de Stripe au paiement et le stockage local (panier, thème)
  sont utilisés, tous exemptés de consentement. Ajouter un outil de mesure d'audience ou publicitaire imposerait un bandeau.
- `/sitemap.xml` (accueil, `/running` et ses pages par terrain, fiches en ligne, pages légales) et `/robots.txt`
  (pages privées exclues), générés à la demande avec `SITE_URL`.
- Données structurées : `Product` sur chaque fiche (prix, disponibilité, livraison offerte, retour sous 14 jours),
  `WebSite` et `OnlineStore` sur l'accueil. Balises canonical et Open Graph sur les pages publiques, `noindex` sur les
  pages privées et les combinaisons fines de filtres.

## Langues (français, anglais)

- [next-intl](https://next-intl.dev) : la boutique existe en français (langue par défaut, adresses sans préfixe :
  `/running`) et en anglais (`/en/running`). Les chemins ne sont pas traduits. Pas de redirection selon la langue du
  navigateur : le bouton FR / EN du header (et du tiroir mobile, du pied de page) bascule sur la même page dans l'autre langue.
- Pages sous `src/app/[locale]/` (layout racine de la boutique) ; l'administration `src/app/admin/` a son propre layout
  racine et reste en français. Le proxy (`src/proxy.ts`) gère à la fois les langues et la redirection vers `/connexion`.
- Textes : `messages/fr.json` et `messages/en.json` (mêmes clés). Liens et navigation de la boutique via
  `src/i18n/navigation.ts` (`Link`, `useRouter`, `redirect`, `getPathname`), qui ajoutent `/en` quand il le faut.
  Libellés du catalogue (terrains, genres, tris, tailles, prix) : `src/i18n/catalog-text.ts`.
- SEO : canonical et `hreflang` (fr, en, x-default) sur chaque page publique (`src/i18n/seo.ts`), sitemap avec les
  deux versions de chaque page. Les pages légales n'existent qu'en français (avertissement sur le site anglais).
- La commande garde sa langue (`Order.locale`) : formulaire Stripe et pages de retour dans la langue du client.
- Pas encore traduits : descriptions et noms de coloris des produits (saisis en base), e-mails et factures.

## Devises (EUR, USD, GBP, CHF)

- Le visiteur choisit sa devise (liste du header, tiroir mobile, pied de page). Elle est gardée dans le cookie
  `devise` (un an) ; sans cookie, les prix sont en euros. Elle ne dépend pas de la langue.
- Pas de conversion : chaque produit a un prix fixe par devise (table `Price`, modifiable dans l'admin). Un produit
  sans prix dans la devise choisie s'affiche sans prix et ne peut pas être commandé.
- Serveur : `getCurrency()` (`src/server/currency.ts`) lit le cookie ; navigateur : `useCurrency()` / `setCurrency()`
  (`src/stores/currency.ts`). Changer de devise relance le rendu serveur de la page et remet le panier dans la
  nouvelle devise (`/api/panier?devise=`). La commande et le paiement Stripe se font dans la devise du panier.
- Les tranches de prix des filtres (moins de 100, 100 à 150…) gardent les mêmes montants dans chaque devise.

## Suivi des colis (EasyPost)

- À l'enregistrement d'un numéro de suivi (fiche commande), un « tracker » [EasyPost](https://docs.easypost.com/docs/trackers)
  est créé. Chaque changement arrive par webhook (`/api/easypost/webhook`, signature HMAC vérifiée, tracker relu chez
  EasyPost) ou par le bouton « Actualiser ». Colis en transit : la commande passe en « Expédiée » ; colis livré : en
  « Livrée ». L'avis d'expédition (une seule fois) contient le lien vers la page de suivi publique d'EasyPost.
- Étapes, statut et lien visibles dans l'administration et dans `/compte`.
- Variables : `EASYPOST_API_KEY` (sans elle, pas de suivi automatique) et `EASYPOST_WEBHOOK_SECRET`.
- Mode test (clé `EZTK…`) : EasyPost ne fait pas avancer un colis ; chaque numéro de test a un statut fixe
  (`EZ1000000001` étiquette créée … `EZ4000000004` livré). Les boutons « Simuler l'envoi » puis « Étape suivante »
  enchaînent ces numéros pour parcourir tout le cycle jusqu'à « Livrée ».

## Administration (`/admin`)

Back-office réservé au rôle `ADMIN`, construit avec [shadcn/ui](https://ui.shadcn.com) (composants copiés dans
`src/components/admin/ui`, utilisés seulement sous `/admin` : la boutique garde son propre design).

- Tableau de bord : chiffre d'affaires et commandes payées sur 30 jours (comparés aux 30 jours précédents),
  commandes à expédier, ruptures et stock faible, commandes payées par jour, dernières commandes.
- `/admin/commandes` : tableau [TanStack Table](https://tanstack.com/table) v9, pagination, tri et filtres faits
  côté serveur (Prisma) et gardés dans l'URL (`?q=…&paiement=payee&expedition=a-expedier&tri=total&ordre=asc&page=2&par=50`).
- `/admin/commandes/[id]` : articles, client, adresse, paiement (lien vers Stripe), historique, suivi d'expédition
  (statut, transporteur, n° de suivi), note interne, annulation d'une commande en attente (stock rendu).
- `/admin/produits` : liste paginée côté serveur (recherche nom / slug / SKU, filtres univers, type, mise en ligne,
  ruptures ; tri par nom, sortie, prix EUR ou stock total).
- `/admin/produits/[id]` : informations, mise en ligne, prix fixes par devise (prix barré facultatif) et stock par
  coloris et taille. Le stock enregistre la **différence** saisie (+3, −2), pas la valeur : une commande passée
  pendant la saisie n'est pas annulée. Chaque modification vide le cache du catalogue (la boutique est à jour aussitôt).
- `/admin/produits/nouveau` : création d'un produit (nom, adresse, type et grille de tailles, univers, public, prix EUR),
  toujours **hors ligne** au départ. Sur sa fiche : ajout de coloris (code 001, 002… et SKU `SNK-<PRODUIT>-<COLORIS>-<TAILLE>`
  générés), choix des tailles (une taille ne se retire qu'à stock 0), photos et suppression d'un coloris jamais commandé.
  La mise en ligne exige un prix EUR et un coloris avec des tailles.
- Photos : envoyées par le navigateur **directement à Cloudinary** (`sneakly/products/<produit>-<coloris>-<aléa>`),
  avec une signature calculée par le serveur (`CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` ; le secret ne quitte
  jamais le serveur). JPEG, PNG, WebP ou AVIF, 10 Mo et 12 photos par coloris au plus ; la première est la photo
  principale. Sans clés, une photo déjà sur Cloudinary s'ajoute par son identifiant. Retirer une photo ne la supprime
  pas de Cloudinary.
- Import / export du catalogue (boutons sur `/admin/produits`) : export complet en **CSV** (une ligne par taille,
  séparateur `;`, s'ouvre dans Excel) ou en **XML** (`/admin/produits/export?format=csv|xml`) ; import des deux formats
  sur `/admin/produits/import`. L'import **crée et met à jour** (repérage par slug, code coloris et taille), ne supprime
  jamais rien, affiche un aperçu (créations, modifications, erreurs ligne par ligne) et n'écrit qu'après validation, en
  une transaction. Une colonne absente ne change rien (`slug;coloris_code;taille;stock` suffit pour le stock) ; le stock
  du fichier remplace le stock disponible. Format détaillé sur la page d'import, code dans `src/lib/admin/catalog-format.ts`
  (fichiers, testé par `npm test`) et `src/server/admin/catalog.ts` (base).
- Le seed ne crée que les produits, coloris, prix et tailles manquants : il ne modifie jamais ce qui a été changé ici.
- `/admin/factures` : factures émises (recherche, année, pagination), PDF, export CSV pour la comptabilité, et
  émission des factures manquantes pour les commandes payées avant leur mise en place.
- `/admin/parametres` : identité légale du vendeur (raison sociale, SIRET, adresse, TVA…) et préfixe des factures.
  Valeurs de démonstration fictives au départ (créées par la migration `factures`).
- Couleurs : jetons shadcn dans `src/app/globals.css`, actifs seulement quand la page contient `.admin-root`.
- Ajouter un composant : `npx shadcn@latest add <composant>` (réglages dans `components.json`), puis vérifier
  que `globals.css` n'a pas été réécrit.

## Structure

- `src/app/[locale]/page.tsx` : page d'accueil (voir « Langues »)
- `src/components/` : sections (bandeau, en-tête, hero, sélecteur de terrain, carrousel, blocs techno, club, catégories, newsletter, pied de page)
- `prisma/` : schéma, migrations et seed ; `prisma.config.ts` : configuration Prisma 7
- `src/data/catalog.ts` : contenus éditoriaux et navigation (les produits sont en base)
- `public/images/` : photos Unsplash (licence Unsplash) : McCarthy Beckan (hero), Henry Ren (club), Kasper Rasmussen, Venti Views, mr lee (catégories)

## CI/CD (GitHub Actions)

- **`ci.yml`** (chaque PR et push sur `main`) :
  - lint, vérification des types ;
  - migrations sur un vrai Postgres 18, puis contrôle qu'aucune migration ne manque (`prisma migrate diff`) ;
  - seed, build, démarrage de l'app et appel de `/api/health` ;
  - build des deux images Docker (sans publication).
- **`deploy.yml`** (après une CI verte sur `main`, ou à la main depuis l'onglet Actions) :
  1. publie `ghcr.io/figura01/sneakly` et `ghcr.io/figura01/sneakly-migrate` (tags `latest` et `sha-xxxxxxx`) ;
  2. se connecte au VPS en SSH, met à jour `/srv/vps-infra`, tire les images et relance Sneakly (les migrations passent avant l'app).

Site en production : https://sneakly-shop.laurent-vuillaume.ovh (VPS, derrière Caddy).

### Configuration à faire une fois

1. **Settings > Environments** : créer l'environnement `production` (nom exact), avec la règle *Deployment branches* limitée à `main`, et ces trois **Environment secrets** :

| Secret | Valeur |
|---|---|
| `VPS_HOST` | adresse IP du VPS |
| `VPS_USER` | utilisateur SSH (`ubuntu`) |
| `VPS_SSH_KEY` | clé privée SSH dédiée au déploiement, en entier (lignes `BEGIN`/`END` comprises) ; sa clé publique est dans `~/.ssh/authorized_keys` du VPS |

2. **Settings > Secrets and variables > Actions > Variables**, dans **Repository variables** :

| Variable | Valeur |
|---|---|
| `DEPLOY_ENABLED` | `true` (tant qu'elle n'existe pas, les images sont publiées mais rien n'est déployé) |
| `APP_URL` | `https://sneakly-shop.laurent-vuillaume.ovh` (sans `/` final, sert à la vérification après déploiement) |

`DEPLOY_ENABLED` doit être une variable de **repository** : la condition `if` du job est évaluée avant le chargement de l'environnement `production`, donc une variable d'environnement n'y serait pas visible.

3. Pour relancer un déploiement à la main : **Actions > Deploy > Run workflow** sur `main` (un *re-run* d'un ancien run reprend son ancien contexte).

### Sur le VPS

- Les services `sneakly-db`, `sneakly-migrate` et `sneakly` sont déclarés dans le dépôt `vps-infra` (cloné dans `/srv/vps-infra`), et l'hôte `sneakly-shop.laurent-vuillaume.ovh` dans son `Caddyfile`. Le DNS `*.laurent-vuillaume.ovh` pointe déjà vers le VPS.
- Variables de l'app dans `/srv/apps/sneakly/.env` (modèle `sneakly.env.exemple` dans `vps-infra`, `chmod 600`, jamais dans Git).
- Les images GHCR sont publiques : pas besoin de `docker login` sur le VPS. Si elles redeviennent privées, faire une fois `docker login ghcr.io` avec un token `read:packages`.
