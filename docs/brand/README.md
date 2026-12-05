# Logo Sneakly

Version actuelle : **flat, pastille jaune** (depuis le 5 décembre 2026).

- `public/brand/logo.svg` : logo complet, texte bleu canard foncé (#002F2F), pour fond clair.
- `public/brand/logo-blanc.svg` : logo complet, texte blanc, pour fond sombre.
- `public/brand/logo-min.svg` : pastille seule, utilisée sur mobile (< 640 px).
- `public/brand/logo-email.png` : rendu PNG (416 × 128, affiché en 208 × 64) du logo blanc pour l'en-tête des e-mails.
- `src/app/icon.svg` (pastille), `src/app/favicon.ico` (16, 32, 48 px) et `src/app/apple-icon.png` (180 px, fond jaune plein).
- Le texte « SNEAKLY SHOP » est vectorisé à partir de Barlow ExtraBold (800) et SemiBold (600) : les fichiers ne dépendent d'aucune police.
- Composant React : `src/components/brand/Logo.tsx` (`Logo`, `LogoFull`, `LogoMark`).
- Les PNG et l'ICO sont des rendus des SVG : à régénérer si ceux-ci changent.

## Anciennes versions

- v2, logo « chaussure » (4 décembre 2026) : `docs/brand/ancien-logo/v2-chaussure/` (SVG, PNG e-mail, favicons)
  et composant `src/components/brand/archive/LogoChaussure.tsx`.
- v1, texte « sneakly. » : `src/components/brand/archive/LogoOld.tsx`.
- Favicon d'origine (celui par défaut de Next.js) : `docs/brand/ancien-logo/favicon-next-par-defaut.ico`.
