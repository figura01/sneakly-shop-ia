// Catalogue de démonstration : modèles, coloris, tailles et prix fictifs mais cohérents.
// Les 6 premiers produits sont les « meilleures ventes » de la page d'accueil.
import type { Activity, Cushion, Gender, ProductType, SizeSystem, Terrain } from "../src/generated/prisma/enums";

export type SeedColorway = { code: string; name: string; upper: string; logo: string };

export type SizeGrid = { system: SizeSystem; values: string[] };

export type SeedProduct = {
  slug: string;
  name: string;
  description: string;
  /** Nom anglais, s'il diffère du nom français (« T-shirt technique » → « Technical T-shirt ») */
  nameEn?: string;
  /** Description anglaise (site /en), en anglais britannique */
  descriptionEn: string;
  type?: ProductType;
  activity: Activity;
  gender: Gender;
  terrain?: Terrain;
  cushion?: Cushion;
  dropMm?: number;
  weightGrams?: number;
  badge?: string;
  bestSeller?: boolean;
  /** Prix en euros ; les autres devises sont fixées par `pricesFor` */
  price: number;
  /** Prix barré en euros (promotion) */
  compareAt?: number;
  /** Jours écoulés depuis la sortie (pour « Nouveautés ») */
  releasedDaysAgo: number;
  /** Grille de tailles : chaque taille devient un SKU par coloris, avec son propre stock */
  sizes: SizeGrid;
  colorways: SeedColorway[];
};

// Noms anglais des couleurs utilisées dans les noms de coloris (« Brume / Pétrole » → « Mist / Petrol »)
const colourNames: Record<string, string> = {
  Ardoise: "Slate", Blanc: "White", Brume: "Mist", Corail: "Coral", Crème: "Cream", Gris: "Grey", Jaune: "Yellow",
  Kaki: "Khaki", Lilas: "Lilac", Noir: "Black", Pétrole: "Petrol", Sable: "Sand", Sarcelle: "Teal",
};

/** Nom anglais d'un coloris du catalogue de départ ; une couleur inconnue fait échouer le seed (à ajouter ci-dessus). */
export function colourwayNameEn(name: string) {
  return name
    .split(" / ")
    .map((c) => {
      const en = colourNames[c];
      if (!en) throw new Error(`Couleur sans nom anglais dans prisma/seed-data.ts : « ${c} »`);
      return en;
    })
    .join(" / ");
}

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => String(from + i * step));

// Pointures EU (chaussures)
const shoe = (values: string[]): SizeGrid => ({ system: "SHOE_EU", values });
const MEN = shoe(range(40, 47, 0.5));
const WOMEN = shoe(range(36, 42, 0.5));
const UNISEX = shoe(range(36, 47, 0.5));
const KIDS = shoe(range(28, 35));
// Vêtements, chaussettes (par tranche de pointure) et taille unique
const APPAREL: SizeGrid = { system: "APPAREL", values: ["XS", "S", "M", "L", "XL", "XXL"] };
const SOCKS: SizeGrid = { system: "SOCK", values: ["35-38", "39-42", "43-46"] };
const ONE_SIZE: SizeGrid = { system: "ONE_SIZE", values: ["TU"] };

export const products: SeedProduct[] = [
  // --- Meilleures ventes (page d'accueil) ---
  {
    slug: "racer-90",
    name: "Racer 90",
    description: "Notre chaussure de route la plus amortie, pour enchaîner les sorties longues sans y penser.",
    descriptionEn: "Our most cushioned road shoe, built to rack up long runs without a second thought.",
    activity: "RUNNING", gender: "MEN", terrain: "ROAD", cushion: "HIGH", dropMm: 8, weightGrams: 285,
    badge: "Nouveau", bestSeller: true, price: 149, releasedDaysAgo: 12, sizes: MEN,
    colorways: [
      { code: "001", name: "Sable / Pétrole", upper: "#CFCBA0", logo: "#046380" },
      { code: "002", name: "Sarcelle / Jaune", upper: "#002F2F", logo: "#F5C518" },
      { code: "003", name: "Brume / Kaki", upper: "#DCE6E2", logo: "#66703F" },
      { code: "004", name: "Noir / Blanc", upper: "#1E2326", logo: "#FFFFFF" },
    ],
  },
  {
    slug: "runner-02",
    name: "Runner 02",
    description: "Polyvalente et légère, elle passe du footing du matin à la journée en ville.",
    descriptionEn: "Versatile and light, it takes you from your morning jog to a full day in town.",
    activity: "RUNNING", gender: "WOMEN", terrain: "EVERYDAY", cushion: "MEDIUM", dropMm: 10, weightGrams: 230,
    bestSeller: true, price: 119, releasedDaysAgo: 120, sizes: WOMEN,
    colorways: [
      { code: "001", name: "Crème / Jaune", upper: "#F7F5E6", logo: "#F5C518" },
      { code: "002", name: "Corail / Sarcelle", upper: "#FF8F6B", logo: "#002F2F" },
      { code: "003", name: "Brume / Pétrole", upper: "#DCE6E2", logo: "#046380" },
      { code: "004", name: "Lilas / Blanc", upper: "#B9A7D6", logo: "#FFFFFF" },
      { code: "005", name: "Noir / Corail", upper: "#1E2326", logo: "#FF8F6B" },
      { code: "006", name: "Blanc / Kaki", upper: "#FFFFFF", logo: "#66703F" },
    ],
  },
  {
    slug: "trail-city",
    name: "Trail City",
    description: "Une semelle crantée pour les chemins, une tige sobre pour la ville.",
    descriptionEn: "A lugged sole for the trails, a clean upper for the city.",
    activity: "TRAIL", gender: "MEN", terrain: "TRAIL", cushion: "MEDIUM", dropMm: 6, weightGrams: 310,
    bestSeller: true, price: 139, releasedDaysAgo: 200, sizes: MEN,
    colorways: [
      { code: "001", name: "Kaki / Sarcelle", upper: "#7E8A6C", logo: "#002F2F" },
      { code: "002", name: "Ardoise / Jaune", upper: "#4A5560", logo: "#F5C518" },
      { code: "003", name: "Sable / Kaki", upper: "#CFCBA0", logo: "#66703F" },
    ],
  },
  {
    slug: "tempo-lite",
    name: "Tempo Lite",
    description: "Ferme et réactive, faite pour le fractionné et les allures rapides.",
    descriptionEn: "Firm and responsive, made for intervals and fast paces.",
    activity: "RUNNING", gender: "UNISEX", terrain: "RACE", cushion: "LOW", dropMm: 6, weightGrams: 205,
    badge: "Meilleure vente", bestSeller: true, price: 169, releasedDaysAgo: 90, sizes: UNISEX,
    colorways: [
      { code: "001", name: "Corail / Sarcelle", upper: "#FF8F6B", logo: "#002F2F" },
      { code: "002", name: "Jaune / Noir", upper: "#F5C518", logo: "#1E2326" },
    ],
  },
  {
    slug: "recover",
    name: "Recover",
    description: "Une mousse épaisse et souple pour les jours de récupération.",
    descriptionEn: "Thick, soft foam for your recovery days.",
    activity: "RUNNING", gender: "UNISEX", terrain: "RECOVERY", cushion: "HIGH", dropMm: 4, weightGrams: 260,
    bestSeller: true, price: 99, releasedDaysAgo: 300, sizes: UNISEX,
    colorways: [
      { code: "001", name: "Ardoise / Blanc", upper: "#2E3A46", logo: "#FFFFFF" },
      { code: "002", name: "Brume / Sarcelle", upper: "#DCE6E2", logo: "#002F2F" },
      { code: "003", name: "Sable / Corail", upper: "#CFCBA0", logo: "#FF8F6B" },
      { code: "004", name: "Kaki / Jaune", upper: "#7E8A6C", logo: "#F5C518" },
      { code: "005", name: "Noir / Noir", upper: "#1E2326", logo: "#4A5560" },
    ],
  },
  {
    slug: "street-01",
    name: "Street 01",
    description: "La silhouette running des années 2000, revue pour tous les jours.",
    descriptionEn: "The 2000s running silhouette, reworked for every day.",
    activity: "LIFESTYLE", gender: "UNISEX", terrain: "EVERYDAY", cushion: "MEDIUM", dropMm: 10, weightGrams: 320,
    bestSeller: true, price: 109, releasedDaysAgo: 60, sizes: UNISEX,
    colorways: [
      { code: "001", name: "Brume / Pétrole", upper: "#DCE6E2", logo: "#046380" },
      { code: "002", name: "Blanc / Sarcelle", upper: "#FFFFFF", logo: "#002F2F" },
      { code: "003", name: "Gris / Jaune", upper: "#B8BDB5", logo: "#F5C518" },
      { code: "004", name: "Sable / Kaki", upper: "#CFCBA0", logo: "#66703F" },
      { code: "005", name: "Noir / Blanc", upper: "#1E2326", logo: "#FFFFFF" },
      { code: "006", name: "Sarcelle / Crème", upper: "#002F2F", logo: "#F7F5E6" },
      { code: "007", name: "Corail / Blanc", upper: "#FF8F6B", logo: "#FFFFFF" },
    ],
  },

  // --- Running ---
  {
    slug: "pace-3",
    name: "Pace 3",
    description: "Le bon compromis entre amorti et dynamisme pour progresser sur route.",
    descriptionEn: "The right balance of cushioning and energy to keep improving on the road.",
    activity: "RUNNING", gender: "WOMEN", terrain: "ROAD", cushion: "MEDIUM", dropMm: 8, weightGrams: 225,
    price: 129, releasedDaysAgo: 45, sizes: WOMEN,
    colorways: [
      { code: "001", name: "Pétrole / Blanc", upper: "#046380", logo: "#FFFFFF" },
      { code: "002", name: "Brume / Corail", upper: "#DCE6E2", logo: "#FF8F6B" },
      { code: "003", name: "Noir / Jaune", upper: "#1E2326", logo: "#F5C518" },
    ],
  },
  {
    slug: "long-run",
    name: "Long Run",
    description: "Stable et très amortie, pensée pour la préparation marathon.",
    descriptionEn: "Stable and highly cushioned, designed for marathon training.",
    activity: "RUNNING", gender: "MEN", terrain: "ROAD", cushion: "HIGH", dropMm: 10, weightGrams: 300,
    price: 159, releasedDaysAgo: 150, sizes: MEN,
    colorways: [
      { code: "001", name: "Sarcelle / Jaune", upper: "#002F2F", logo: "#F5C518" },
      { code: "002", name: "Gris / Pétrole", upper: "#B8BDB5", logo: "#046380" },
    ],
  },
  {
    slug: "sprint-carbon",
    name: "Sprint Carbon",
    description: "Plaque carbone et mousse haut rendement pour aller chercher un record.",
    descriptionEn: "Carbon plate and high-rebound foam to chase a personal best.",
    activity: "RUNNING", gender: "UNISEX", terrain: "RACE", cushion: "MEDIUM", dropMm: 8, weightGrams: 190,
    badge: "Nouveau", price: 229, releasedDaysAgo: 5, sizes: UNISEX,
    colorways: [
      { code: "001", name: "Jaune / Sarcelle", upper: "#F5C518", logo: "#002F2F" },
      { code: "002", name: "Blanc / Corail", upper: "#FFFFFF", logo: "#FF8F6B" },
    ],
  },
  {
    slug: "daily-5",
    name: "Daily 5",
    description: "Une chaussure d'entraînement simple et durable pour courir trois fois par semaine.",
    descriptionEn: "A simple, hard-wearing training shoe for running three times a week.",
    activity: "RUNNING", gender: "MEN", terrain: "EVERYDAY", cushion: "MEDIUM", dropMm: 10, weightGrams: 275,
    price: 109, compareAt: 129, badge: "Promo", releasedDaysAgo: 400, sizes: MEN,
    colorways: [
      { code: "001", name: "Ardoise / Jaune", upper: "#4A5560", logo: "#F5C518" },
      { code: "002", name: "Brume / Sarcelle", upper: "#DCE6E2", logo: "#002F2F" },
      { code: "003", name: "Noir / Blanc", upper: "#1E2326", logo: "#FFFFFF" },
    ],
  },
  {
    slug: "kids-run",
    name: "Kids Run",
    description: "Légère et facile à enfiler, avec une fermeture à scratch.",
    descriptionEn: "Light and easy to slip on, with a hook-and-loop fastening.",
    activity: "RUNNING", gender: "KIDS", terrain: "EVERYDAY", cushion: "MEDIUM", dropMm: 6, weightGrams: 180,
    price: 69, releasedDaysAgo: 80, sizes: KIDS,
    colorways: [
      { code: "001", name: "Corail / Jaune", upper: "#FF8F6B", logo: "#F5C518" },
      { code: "002", name: "Pétrole / Blanc", upper: "#046380", logo: "#FFFFFF" },
    ],
  },

  // --- Trail ---
  {
    slug: "ridge",
    name: "Ridge",
    description: "Membrane imperméable et crampons de 5 mm pour les sentiers gras.",
    descriptionEn: "Waterproof membrane and 5 mm lugs for muddy trails.",
    activity: "TRAIL", gender: "WOMEN", terrain: "TRAIL", cushion: "HIGH", dropMm: 6, weightGrams: 280,
    price: 159, releasedDaysAgo: 30, sizes: WOMEN,
    colorways: [
      { code: "001", name: "Kaki / Corail", upper: "#66703F", logo: "#FF8F6B" },
      { code: "002", name: "Ardoise / Brume", upper: "#4A5560", logo: "#DCE6E2" },
    ],
  },
  {
    slug: "summit",
    name: "Summit",
    description: "Protection et amorti pour l'ultra et les longues journées en montagne.",
    descriptionEn: "Protection and cushioning for ultras and long days in the mountains.",
    activity: "TRAIL", gender: "MEN", terrain: "TRAIL", cushion: "HIGH", dropMm: 4, weightGrams: 330,
    price: 179, releasedDaysAgo: 18, sizes: MEN,
    colorways: [
      { code: "001", name: "Sarcelle / Kaki", upper: "#002F2F", logo: "#7E8A6C" },
      { code: "002", name: "Jaune / Ardoise", upper: "#F5C518", logo: "#4A5560" },
    ],
  },
  {
    slug: "mud-lite",
    name: "Mud Lite",
    description: "Minimaliste et accrocheuse, pour les courses courtes en terrain technique.",
    descriptionEn: "Minimal and grippy, for short races on technical ground.",
    activity: "TRAIL", gender: "UNISEX", terrain: "TRAIL", cushion: "LOW", dropMm: 4, weightGrams: 240,
    price: 119, compareAt: 149, badge: "Promo", releasedDaysAgo: 365, sizes: UNISEX,
    colorways: [{ code: "001", name: "Corail / Noir", upper: "#FF8F6B", logo: "#1E2326" }],
  },

  // --- Lifestyle ---
  {
    slug: "court-76",
    name: "Court 76",
    description: "Une basket de tennis vintage en cuir, semelle gomme.",
    descriptionEn: "A vintage leather tennis trainer with a gum sole.",
    activity: "LIFESTYLE", gender: "UNISEX", terrain: "EVERYDAY", cushion: "LOW", weightGrams: 380,
    price: 99, releasedDaysAgo: 220, sizes: UNISEX,
    colorways: [
      { code: "001", name: "Blanc / Sarcelle", upper: "#FFFFFF", logo: "#002F2F" },
      { code: "002", name: "Crème / Kaki", upper: "#F7F5E6", logo: "#66703F" },
      { code: "003", name: "Blanc / Jaune", upper: "#FFFFFF", logo: "#F5C518" },
    ],
  },
  {
    slug: "canal",
    name: "Canal",
    description: "Daim et mesh, une silhouette fine pour la ville.",
    descriptionEn: "Suede and mesh, a slim silhouette for the city.",
    activity: "LIFESTYLE", gender: "WOMEN", terrain: "EVERYDAY", cushion: "MEDIUM", weightGrams: 290,
    badge: "Nouveau", price: 119, releasedDaysAgo: 8, sizes: WOMEN,
    colorways: [
      { code: "001", name: "Sable / Pétrole", upper: "#CFCBA0", logo: "#046380" },
      { code: "002", name: "Lilas / Crème", upper: "#B9A7D6", logo: "#F7F5E6" },
    ],
  },
  {
    slug: "heritage-84",
    name: "Heritage 84",
    description: "Le modèle running des débuts de la marque, réédité à l'identique.",
    descriptionEn: "The brand's original running model, reissued exactly as it was.",
    activity: "LIFESTYLE", gender: "MEN", terrain: "EVERYDAY", cushion: "MEDIUM", weightGrams: 340,
    price: 129, releasedDaysAgo: 500, sizes: MEN,
    colorways: [
      { code: "001", name: "Gris / Pétrole", upper: "#B8BDB5", logo: "#046380" },
      { code: "002", name: "Sarcelle / Sable", upper: "#002F2F", logo: "#CFCBA0" },
      { code: "003", name: "Kaki / Crème", upper: "#66703F", logo: "#F7F5E6" },
    ],
  },

  // --- Vêtements et accessoires ---
  {
    slug: "tee-technique",
    name: "T-shirt technique",
    description: "Maille respirante et coutures plates.",
    nameEn: "Technical T-shirt",
    descriptionEn: "Breathable knit with flat seams.",
    type: "APPAREL", activity: "RUNNING", gender: "UNISEX",
    price: 35, releasedDaysAgo: 100, sizes: APPAREL,
    colorways: [
      { code: "001", name: "Sarcelle", upper: "#002F2F", logo: "#F5C518" },
      { code: "002", name: "Brume", upper: "#DCE6E2", logo: "#046380" },
    ],
  },
  {
    slug: "short-5",
    name: "Short 5 pouces",
    description: "Short léger avec poche zippée au dos.",
    nameEn: "5-inch shorts",
    descriptionEn: "Lightweight shorts with a zipped back pocket.",
    type: "APPAREL", activity: "RUNNING", gender: "MEN",
    price: 45, releasedDaysAgo: 100, sizes: APPAREL,
    colorways: [{ code: "001", name: "Noir", upper: "#1E2326", logo: "#F5C518" }],
  },
  {
    slug: "chaussettes-run",
    name: "Chaussettes running (x3)",
    description: "Renforts au talon et à la pointe, maintien de la voûte plantaire.",
    nameEn: "Running socks (x3)",
    descriptionEn: "Reinforced heel and toe, with arch support.",
    type: "ACCESSORY", activity: "RUNNING", gender: "UNISEX",
    price: 15, releasedDaysAgo: 250, sizes: SOCKS,
    colorways: [{ code: "001", name: "Blanc", upper: "#FFFFFF", logo: "#046380" }],
  },
  {
    slug: "casquette-run",
    name: "Casquette de course",
    description: "Légère, séchage rapide, bande anti-transpiration.",
    nameEn: "Running cap",
    descriptionEn: "Lightweight and quick-drying, with a sweatband.",
    type: "ACCESSORY", activity: "RUNNING", gender: "UNISEX",
    price: 29, releasedDaysAgo: 70, sizes: ONE_SIZE,
    colorways: [
      { code: "001", name: "Sarcelle", upper: "#002F2F", logo: "#F5C518" },
      { code: "002", name: "Sable", upper: "#CFCBA0", logo: "#046380" },
    ],
  },
];

// Prix fixes par devise (pas de conversion au taux du jour) : arrondis « commerciaux » à 5 près.
const roundTo5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
export function pricesFor(eur: number) {
  return {
    EUR: eur,
    USD: roundTo5(eur * 1.1),
    GBP: roundTo5(eur * 0.85),
    CHF: roundTo5(eur * 0.95),
  } as const;
}

// Stock pseudo-aléatoire mais stable d'un seed à l'autre : 0 à 12 paires, environ une taille sur huit épuisée.
export function stockFor(sku: string) {
  let h = 2166136261;
  for (const c of sku) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const n = (h >>> 0) % 104;
  return n < 13 ? 0 : 1 + (n % 12);
}
