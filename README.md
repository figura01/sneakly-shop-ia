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

## Structure

- `src/app/page.tsx` : page d'accueil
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
