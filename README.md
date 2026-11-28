# Sneakly

Boutique en ligne de sneakers urbaines et de chaussures de running, construite avec Next.js 16 (App Router, Cache Components), TypeScript et Tailwind CSS v4.

## Démarrer

### Tout en Docker

```bash
cp .env.example .env        # puis changer le mot de passe
docker compose up -d --build
docker compose run --rm migrate npx prisma db seed   # données d'exemple (facultatif)
```

Trois services : `db` (Postgres 18), `migrate` (applique les migrations Prisma puis s'arrête) et `web` (Next.js en mode `standalone`, http://localhost:3000). État de l'app et de la base : http://localhost:3000/api/health.

### En local avec la base dans Docker

```bash
cp .env.example .env
docker compose up -d db
npm install                 # lance aussi `prisma generate`
npm run db:migrate          # applique / crée les migrations
npm run db:seed
npm run dev
```

### Commandes base de données

| Commande | Rôle |
|---|---|
| `npm run db:migrate` | crée une migration après une modification de `prisma/schema.prisma` (dev) |
| `npm run db:deploy` | applique les migrations existantes (prod, utilisé par le service `migrate`) |
| `npm run db:seed` | insère les produits d'exemple |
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
- `src/server/products.ts` : accès aux produits. Les pages n'appellent jamais Prisma directement.

## Structure

- `src/app/page.tsx` : page d'accueil
- `src/components/` : sections (bandeau, en-tête, hero, sélecteur de terrain, carrousel, blocs techno, club, catégories, newsletter, pied de page)
- `prisma/` : schéma, migrations et seed ; `prisma.config.ts` : configuration Prisma 7
- `src/data/catalog.ts` : données d'exemple (produits, prix et coloris provisoires)
- `public/images/` : photos Unsplash (licence Unsplash) : McCarthy Beckan (hero), Henry Ren (club), Kasper Rasmussen, Venti Views, mr lee (catégories)
