// ARCHIVE : logo « chaussure » utilisé du 4 au 5 décembre 2026 (PR 27), remplacé par la version flat.
// Fichiers d’origine : docs/brand/ancien-logo/v2-chaussure/. Pour le remettre, renommer ce fichier en ../Logo.tsx.
// Logo Sneakly (fichiers d'origine : public/brand/logo.svg et logo-min.svg).
// Dessiné pour un fond sombre (#002F2F) : texte et chaussure en blanc.
// Les deux teintes passent par des variables CSS pour suivre le fond :
//   --logo-fg  : texte + chaussure (blanc par défaut)
//   --logo-cut : découpes dans la chaussure (bleu canard foncé par défaut)
// La classe .logo-on-page (globals.css) les adapte au header blanc / sombre.

const FG = "var(--logo-fg, #fff)";
const CUT = "var(--logo-cut, #002F2F)";

function Mark() {
  return (
    <>
      <path d="M103 101 A127 127 0 0 1 349 111" fill="none" stroke="#F5C518" strokeWidth="8" />
      <path d="M66 112 H125 L116 127 H66 A7.5 7.5 0 0 1 66 112Z" fill="#F5C518" />
      <path d="M19 143 H110 L100 159 H19 A8 8 0 0 1 19 143ZM48 174 H102 L113 190 H48 A8 8 0 0 1 48 174Z" fill="#00A5C9" />
      <path
        d="M113 159 C124 145 137 125 149 101 L165 69 C169 61 176 61 181 70 C194 94 202 103 217 105 C233 106 244 95 255 92 C262 90 267 93 272 98 C283 109 291 114 304 118 L319 125 C333 133 343 140 354 145 L376 155 C386 159 390 168 386 175 C379 186 360 189 338 189 C305 188 284 182 261 172 L199 146 C165 132 147 130 127 141Z"
        fill={FG}
      />
      <path
        d="M129 143 C153 125 173 132 205 146 L267 171 C295 183 318 190 342 190 C360 191 376 186 386 178 C384 191 365 204 344 207 C318 211 289 204 260 193 L187 164 C161 154 144 151 121 159 C111 162 106 175 115 183 C132 198 172 208 210 214 C165 213 126 206 108 191 C92 178 101 153 129 143Z"
        fill="#F5C518"
      />
      <path
        d="M126 145 C153 131 172 135 201 148 L264 174 C298 188 325 195 350 193 C365 192 378 188 386 180"
        fill="none"
        stroke={CUT}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M183 78 C193 97 202 108 217 109 C231 110 243 100 252 96 C258 94 264 96 269 101 C277 110 283 114 292 118 C277 120 265 121 250 121 C226 119 213 115 202 105 C192 96 187 87 183 78Z"
        fill={CUT}
      />
      <path d="M275 105 l14 5 -10 13 -14 -5z M297 115 l15 7 -10 13 -15 -6z M319 126 l15 8 -10 13 -15 -7z" fill={CUT} />
    </>
  );
}

/** Logo complet : icône + « SNEAKLY SHOP ». */
export function LogoFull({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1100 300" className={className} aria-hidden="true" focusable="false">
      <g transform="translate(0 10)">
        <Mark />
      </g>
      <g fill={FG} fontFamily="Arial, Helvetica, sans-serif" fontWeight="900" fontStyle="italic" letterSpacing="-5">
        <text x="418" y="143" fontSize="106" textLength="664" lengthAdjust="spacingAndGlyphs">
          SNEAKLY
        </text>
        <text x="418" y="249" fontSize="106" textLength="439" lengthAdjust="spacingAndGlyphs">
          SHOP
        </text>
      </g>
      <circle cx="891" cy="237" r="17" fill="#F5C518" />
    </svg>
  );
}

/** Icône seule (logo-min), pour le mobile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="8 0 388 220" className={className} aria-hidden="true" focusable="false">
      <Mark />
    </svg>
  );
}

/**
 * Logo responsive : icône seule sous 640 px, logo complet au-delà.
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
