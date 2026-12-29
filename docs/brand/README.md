# Logo Sneakly

Version actuelle : **flat, pastille jaune avec S stylisé** (depuis le 5 décembre 2026) : S blanc à ombre bleu canard et traits de vitesse, « SNEAKLY / SHOP » sur deux lignes, même taille et même graisse, point jaune final légèrement sous la ligne.

- `public/brand/logo.svg` : logo complet, texte bleu canard foncé (#002F2F), pour fond clair.
- `public/brand/logo-blanc.svg` : logo complet, texte blanc, pour fond sombre.
- `public/brand/logo-min.svg` : pastille seule, utilisée sur mobile (< 640 px).
- `public/brand/logo-email.png` : rendu PNG (420 × 128, affiché en 210 × 64) du logo blanc pour l'en-tête des e-mails.
- `src/app/icon.svg` (pastille), `src/app/favicon.ico` (16, 32, 48 px) et `src/app/apple-icon.png` (180 px, fond jaune plein).
- Le texte « SNEAKLY SHOP » est vectorisé à partir de Barlow ExtraBold (800) ; le S vient de Barlow Black Italic (900) : les fichiers ne dépendent d'aucune police.
- Composant React : `src/components/brand/Logo.tsx` (`Logo`, `LogoFull`, `LogoMark`).
- Les PNG et l'ICO sont des rendus des SVG : à régénérer si ceux-ci changent.

## Anciennes versions

- v2, logo « chaussure » (4 décembre 2026) : `docs/brand/ancien-logo/v2-chaussure/` (SVG, PNG e-mail, favicons)
  et composant `src/components/brand/archive/LogoChaussure.tsx`.
- v1, texte « sneakly. » : `src/components/brand/archive/LogoOld.tsx`.
- Favicon d'origine (celui par défaut de Next.js) : `docs/brand/ancien-logo/favicon-next-par-defaut.ico`.

## Autres usages du logo

- Facture PDF (`src/server/invoice-pdf.tsx`) : logo complet dessiné en SVG avec les mêmes tracés
  que le site (`src/components/brand/logo-paths.ts`).
- Administration : `src/app/admin/layout.tsx` et `src/components/admin/MobileNav.tsx` (logo complet + « Admin », pastille seule sur mobile).
- Manifeste web `src/app/manifest.ts` : icônes Android `public/icons/icon-192.png`, `icon-512.png` (pastille) et
  `icon-maskable-512.png` (S sur fond jaune plein, avec marge de sécurité). Rendus de `logo-min.svg`, à régénérer s'il change.
- Image de partage (Open Graph / Twitter) : `public/opengraph-image.png` (texte alternatif : `meta.shareImageAlt` dans `messages/`)
  (1200 × 630, logo blanc sur #002F2F). Ce sont des rendus statiques : à régénérer si le logo change.
