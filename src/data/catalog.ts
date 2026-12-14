// Contenus éditoriaux et navigation de la page d'accueil (textes dans messages/*.json).
// Les produits sont en base (voir prisma/seed-data.ts et src/server/products.ts).

// Blocs technologie : textes sous « home.tech.<key> »
export const tech = ["cushioning", "stability", "lightness"] as const;

// Tuiles « Achetez par catégorie » : textes sous « home.categories.<key> »
export const categories = [
  { key: "shoes", href: "/running", img: "/images/cat-chaussures.jpg", pos: "center 75%" },
  { key: "clothing", href: "/accessoires?type=vetements", img: "/images/cat-vetements.jpg", pos: "center 30%" },
  { key: "accessories", href: "/accessoires", img: "/images/cat-accessoires.jpg", pos: "center" },
] as const;

// Menu principal (libellés sous « nav.<key> »). Les chaussures passent par /running avec le bon filtre ;
// vêtements et accessoires par /accessoires.
export const navLinks = [
  { key: "new", href: "/running?tri=nouveautes" },
  { key: "men", href: "/running?genre=hommes" },
  { key: "women", href: "/running?genre=femmes" },
  { key: "kids", href: "/running?genre=enfants" },
  { key: "running", href: "/running" },
  { key: "trail", href: "/running?terrain=trail" },
  { key: "accessories", href: "/accessoires" },
] as const;

// Pied de page (libellés sous « footer.<key> ») ; href absent = page pas encore écrite
export const footerColumns: { key: string; links: { key: string; href?: string }[] }[] = [
  { key: "service", links: [{ key: "contact", href: "/mentions-legales#contact" }, { key: "sizeGuide" }, { key: "faq" }] },
  { key: "orders", links: [{ key: "tracking", href: "/compte" }, { key: "delivery", href: "/cgv#livraison" }, { key: "returns", href: "/cgv#retractation" }] },
  { key: "running", links: [{ key: "club" }, { key: "quiz" }, { key: "advice" }] },
  { key: "sneakly", links: [{ key: "about" }, { key: "membership" }, { key: "giftCards" }] },
];
