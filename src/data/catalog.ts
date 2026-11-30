// Contenus éditoriaux et navigation de la page d'accueil.
// Les produits sont en base (voir prisma/seed-data.ts et src/server/products.ts).

export const tech = [
  { title: "Amorti", text: "Des mousses plus épaisses pour encaisser les kilomètres." },
  { title: "Stabilité", text: "Des semelles qui guident le pied sur la durée." },
  { title: "Légèreté", text: "Des tiges fines pour les allures rapides." },
];

export const categories = [
  { name: "Chaussures de running", href: "/running/chaussures", img: "/images/cat-chaussures.jpg", alt: "Chaussures de running grises portées en ville", pos: "center 75%" },
  { name: "Vêtements de course", href: "/running/vetements", img: "/images/cat-vetements.jpg", alt: "Coureuse en tenue de sport sur une colline", pos: "center 30%" },
  { name: "Accessoires", href: "/running/accessoires", img: "/images/cat-accessoires.jpg", alt: "Accessoires de sport disposés à plat", pos: "center" },
];

export const navLinks = [
  { label: "Nouveautés", href: "/nouveautes" },
  { label: "Hommes", href: "/hommes" },
  { label: "Femmes", href: "/femmes" },
  { label: "Enfants", href: "/enfants" },
  { label: "Running", href: "/running", active: true },
  { label: "Trail", href: "/trail" },
  { label: "Promotions", href: "/promotions" },
];

export const footerColumns = [
  { title: "Service client", links: ["Contact", "Guide des tailles", "FAQ"] },
  { title: "Commandes", links: ["Suivi", "Livraison", "Retours"] },
  { title: "Running", links: ["Club de course", "Quiz chaussure", "Conseils"] },
  { title: "Sneakly", links: ["À propos", "Devenir membre", "Cartes cadeaux"] },
];
