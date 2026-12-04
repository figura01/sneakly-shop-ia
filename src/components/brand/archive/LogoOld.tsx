// Ancien logo Sneakly (jusqu'au 4 décembre 2026), gardé de côté.
// Ce n'était pas un fichier : juste le mot « sneakly. » en Barlow extra-gras italique,
// point en jaune (text-signal), couleur du texte du thème (text-ink).
// Utilisé dans src/components/Header.tsx et src/components/nav/MobileMenu.tsx.
// Pour le remettre : remplacer <Logo /> par <LogoOld /> dans ces deux fichiers.
export default function LogoOld({ className = "text-[26px] lg:text-[30px]" }: { className?: string }) {
  return (
    <span className={`font-extrabold italic tracking-[-0.03em] text-ink ${className}`}>
      sneakly<span className="text-signal">.</span>
    </span>
  );
}
