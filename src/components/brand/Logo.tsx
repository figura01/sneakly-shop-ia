// Logo Sneakly Shop, version flat : pastille jaune avec S stylisé (ombre bleu canard + traits de vitesse),
// « SNEAKLY / SHOP » sur deux lignes (Barlow ExtraBold vectorisé) et point jaune final.
// Fichiers : public/brand/logo.svg, logo-blanc.svg, logo-min.svg.
// Couleur du texte : --logo-fg (bleu canard foncé par défaut, couleur du thème dans le header via
// .logo-on-page), blanc avec `onDark` (pied de page).

import { S_PATH as S, SNEAKLY_PATH as SNEAKLY, SHOP_PATH as SHOP } from "./logo-paths";

function Pastille() {
  return (
    <>
      <circle cx="80" cy="80" r="80" fill="#F5C518" />
      <path d={S} fill="#002F2F" transform="translate(15 5)" />
      <path d={S} fill="#fff" transform="translate(10 0)" />
      <g fill="#fff">
        <rect x="18" y="62" width="22" height="7" rx="3.5" />
        <rect x="12" y="78" width="26" height="7" rx="3.5" />
        <rect x="20" y="94" width="16" height="7" rx="3.5" />
      </g>
    </>
  );
}

/** Logo complet : pastille + « SNEAKLY SHOP. ». `onDark` met le texte en blanc. */
export function LogoFull({ className, onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <svg viewBox="0 0 525 160" className={className} aria-hidden="true" focusable="false">
      <Pastille />
      <g fill={onDark ? "#fff" : "var(--logo-fg, #002F2F)"}>
        <path d={SNEAKLY} />
        <path d={SHOP} />
      </g>
      <circle cx="383" cy="138" r="11" fill="#F5C518" />
    </svg>
  );
}

/** Pastille seule (logo-min), pour le mobile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" className={className} aria-hidden="true" focusable="false">
      <Pastille />
    </svg>
  );
}

/**
 * Logo responsive : pastille seule sous 640 px, logo complet au-delà.
 * À placer dans un lien qui porte le nom accessible (« Sneakly Shop, accueil »).
 */
export default function Logo({ fullClassName = "h-10 w-auto", markClassName = "h-9 w-auto" }: { fullClassName?: string; markClassName?: string }) {
  return (
    <>
      <LogoMark className={`${markClassName} sm:hidden`} />
      <LogoFull className={`${fullClassName} hidden sm:block`} />
    </>
  );
}
