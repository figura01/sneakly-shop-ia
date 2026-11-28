export type Product = {
  slug: string;
  name: string;
  category: string;
  use: string;
  cushion: "+" | "++" | "+++";
  colors: number;
  price: number;
  badge?: string;
  /** Couleurs de la silhouette en attendant les vraies photos produit */
  upper: string;
  logo: string;
};

// Données d'exemple : noms, prix et nombre de coloris sont provisoires.
export const bestSellers: Product[] = [
  { slug: "racer-90", name: "Racer 90", category: "Running · Hommes", use: "Route", cushion: "+++", colors: 4, price: 149, badge: "Nouveau", upper: "#CFCBA0", logo: "#046380" },
  { slug: "runner-02", name: "Runner 02", category: "Running · Femmes", use: "Quotidien", cushion: "++", colors: 6, price: 119, upper: "#F7F5E6", logo: "#F5C518" },
  { slug: "trail-city", name: "Trail City", category: "Trail · Hommes", use: "Trail", cushion: "++", colors: 3, price: 139, upper: "#7E8A6C", logo: "#002F2F" },
  { slug: "tempo-lite", name: "Tempo Lite", category: "Running · Unisexe", use: "Compétition", cushion: "+", colors: 2, price: 169, badge: "Meilleure vente", upper: "#FF8F6B", logo: "#002F2F" },
  { slug: "recover", name: "Recover", category: "Running · Unisexe", use: "Récupération", cushion: "+++", colors: 5, price: 99, upper: "#2E3A46", logo: "#FFFFFF" },
  { slug: "street-01", name: "Street 01", category: "Lifestyle · Unisexe", use: "Quotidien", cushion: "++", colors: 7, price: 109, upper: "#DCE6E2", logo: "#046380" },
];

export const terrains = ["Route", "Trail", "Compétition", "Quotidien", "Récupération"];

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

export const formatPrice = (price: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);
