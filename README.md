# Sneakly

Boutique en ligne de sneakers urbaines et de chaussures de running, construite avec Next.js 16 (App Router, Cache Components), TypeScript et Tailwind CSS v4.

## Démarrer

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:3000.

## Design

- Maquette de référence : « H · Running » (palette validée le 27/11/2026).
- Couleurs : `#002F2F` sarcelle profond, `#046380` bleu pétrole, `#DCE6E2` Brume (survol `#CBD9D4`), `#EFE8DC` lin, `#66703F` kaki olive, `#F5C518` jaune (CTA).
- Police : Barlow (via `next/font`).
- Mode clair / sombre : attribut `data-theme` sur `<html>`, mémorisé dans `localStorage`, préférence système par défaut. Les jetons sont dans `src/app/globals.css`.

## Structure

- `src/app/page.tsx` : page d'accueil
- `src/components/` : sections (bandeau, en-tête, hero, sélecteur de terrain, carrousel, blocs techno, club, catégories, newsletter, pied de page)
- `src/data/catalog.ts` : données d'exemple (produits, prix et coloris provisoires)
- `public/images/` : photos Unsplash (licence Unsplash) : McCarthy Beckan (hero), Henry Ren (club), Kasper Rasmussen, Venti Views, mr lee (catégories)
