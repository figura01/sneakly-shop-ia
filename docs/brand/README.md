# Logo Sneakly

- `public/brand/logo.svg` : logo complet (icône + « SNEAKLY SHOP »), dessiné pour fond sombre #002F2F.
- `public/brand/logo-min.svg` : icône seule, utilisée sur mobile (< 640 px).
- `public/brand/logo-email.png` : rendu PNG 440 × 120 du logo complet pour les e-mails (Gmail n'affiche pas le SVG).
  À régénérer si `logo.svg` change.
- `src/app/icon.svg` : favicon (icône sur carré #002F2F).
- Composant React : `src/components/brand/Logo.tsx` (couleurs adaptées au header clair/sombre via `.logo-on-page`).

## Ancienne version

- Ancien logo texte « sneakly. » : `src/components/brand/archive/LogoOld.tsx`.
- Ancien favicon (celui par défaut de Next.js) : `docs/brand/ancien-logo/favicon-next-par-defaut.ico`.
