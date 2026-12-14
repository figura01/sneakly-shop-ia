// Recherche produits : normalisation du texte, pertinence, rayons et lecture de l'URL /recherche.
// Code pur, partagé serveur / client : pas de Prisma ici, seulement des types.
//
// Le catalogue compte quelques dizaines de modèles : il est lu en une requête mise en cache puis
// cherché en mémoire (comme les filtres des pages liste). Au-delà de quelques milliers de produits,
// passer à la recherche plein texte de Postgres (tsvector + unaccent) ou à un moteur dédié.
//
// Format d'URL : /recherche?q=trail%20femme&rayon=chaussures&tri=prix-croissant
import { kindOptions } from "./accessories";
import { cushionLabels, terrains, type Activity, type Cushion, type Gender, type ProductSummary, type ProductType, type Terrain } from "./catalog";
import { DEFAULT_SORT, sortItems, sortOptions, valuesOf, type Sort } from "./listing";

export const SEARCH_BASE = "/recherche";
export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 80;
/** Produits proposés sous le champ pendant la frappe. */
export const SUGGESTION_LIMIT = 6;

// --- Texte ----------------------------------------------------------------------------------

/** Minuscules, sans accents ni ponctuation : « Récupération » → « recuperation », « T-shirt » → « t shirt ». */
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const words = (s: string) => normalize(s).split(" ").filter(Boolean);

// Mots vides ignorés, sauf si la requête n'est faite que de ça
const stopWords = new Set(["de", "des", "du", "la", "le", "les", "l", "d", "un", "une", "et", "pour", "en", "a", "au", "aux", "avec"]);

/** Singulier approximatif : « chaussettes » → « chaussette », « hommes » → « homme ». */
const stem = (w: string) => (w.length > 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w);

/** Mots de la requête, normalisés et sans mots vides. */
export function queryTokens(q: string) {
  const all = words(q.slice(0, MAX_QUERY_LENGTH));
  // Lettres isolées ignorées (« t-shirt » → « shirt »), sauf les chiffres (« pace 3 »)
  const useful = all.filter((w) => !stopWords.has(w) && (w.length > 1 || /\d/.test(w)));
  return [...new Set(useful.length ? useful : all)];
}

/** La requête telle qu'on la garde dans l'URL : espaces réduits, longueur bornée. */
export const cleanQuery = (q: string) => q.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);

/** Distance d'édition, arrêtée dès qu'elle dépasse `max` (tolérance aux fautes de frappe). */
function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]);
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/** 1 = mot identique, 0.8 = début de mot (frappe en cours), 0.5 = faute de frappe, 0 = rien. */
function wordMatch(token: string, word: string) {
  const t = stem(token);
  const w = stem(word);
  if (w === t) return 1;
  if (w.startsWith(t)) return 0.8;
  if (t.length >= 5) {
    const max = t.length >= 8 ? 2 : 1;
    // Mot entier mal tapé (« chausette »), ou début de mot mal tapé (« recupr » pour « recuperation »)
    if (editDistance(t, w, max) <= max || (w.length > t.length && editDistance(t, w.slice(0, t.length), 1) <= 1)) return 0.5;
  }
  return 0;
}

// --- Fiche de recherche d'un produit ----------------------------------------------------------

/** Rayons de la page de résultats : les chaussures, puis ceux de la page Accessoires. */
export const rayonOptions = [{ slug: "chaussures" }, ...kindOptions] as const;
export type Rayon = (typeof rayonOptions)[number]["slug"];

/** Ce qu'on sait d'un produit pour le retrouver. Les champs texte sont déjà normalisés. */
export type SearchDoc = {
  name: string[];
  keywords: string[]; // type, rayon, univers, terrain, genre, badge et synonymes
  colors: string[]; // noms des coloris
  description: string[];
};

// La fiche mêle mots français et anglais : la même recherche sert les deux langues du site
// (« trail femme » comme « women trail »). Les noms de coloris sont saisis en français ; leurs couleurs
// reçoivent aussi leur nom anglais (colorwayWords).

// Poids de chaque champ dans la pertinence
const weights: Record<keyof SearchDoc, number> = { name: 10, keywords: 5, colors: 3, description: 1 };

const typeWords: Record<ProductType, string> = {
  SHOES: "chaussure basket sneaker shoe trainer",
  APPAREL: "vetement textile clothing apparel",
  ACCESSORY: "accessoire accessory",
};
const rayonWords: Record<Rayon, string> = {
  chaussures: "chaussures shoes",
  vetements: "vetements clothing clothes",
  chaussettes: "chaussettes socks",
  "casquettes-sacs": "casquettes sacs caps hats bags",
};
const activityWords: Record<Activity, string> = {
  RUNNING: "running course run",
  TRAIL: "trail sentier montagne nature mountain",
  LIFESTYLE: "lifestyle ville urbaine streetwear casual city urban",
};
const genderWords: Record<Gender, string> = {
  MEN: "hommes homme men man",
  WOMEN: "femmes femme women woman",
  UNISEX: "unisexe homme femme mixte unisex men women",
  KIDS: "enfants enfant junior kids children",
};
const terrainWords: Record<Terrain, string> = {
  ROAD: "route road",
  TRAIL: "trail",
  RACE: "competition race racing",
  EVERYDAY: "quotidien everyday daily",
  RECOVERY: "recuperation recovery",
};
const cushionWords: Record<Cushion, string> = { LOW: "leger light", MEDIUM: "modere balanced", HIGH: "maximal max" };
const badgeWords: Record<string, string> = { nouveau: "new", promo: "sale", "meilleure vente": "best seller bestseller" };

// Couleurs des noms de coloris (en français) avec leur équivalent anglais
const colorWords: Record<string, string> = {
  noir: "black", blanc: "white", gris: "grey gray", bleu: "blue", marine: "navy", vert: "green", kaki: "khaki",
  olive: "olive", rouge: "red", orange: "orange", jaune: "yellow", rose: "pink", violet: "purple", beige: "beige",
  brun: "brown", marron: "brown", sable: "sand", creme: "cream", ecru: "ecru", argent: "silver", or: "gold",
  petrole: "petrol teal", brume: "mist", corail: "coral", turquoise: "turquoise", bordeaux: "burgundy",
};

/** Construit la fiche de recherche d'un produit à partir de ses données catalogue. */
export function buildSearchDoc(p: {
  name: string;
  description: string;
  type: ProductType;
  rayon: Rayon;
  activity: Activity;
  gender: Gender;
  terrain: Terrain | null;
  cushion: Cushion | null;
  badge: string | null;
  colorways: string[];
}): SearchDoc {
  const keywords = [
    typeWords[p.type],
    rayonWords[p.rayon],
    activityWords[p.activity],
    genderWords[p.gender],
    p.terrain ? terrainWords[p.terrain] : "",
    p.cushion ? `amorti cushioning ${cushionLabels[p.cushion]} ${cushionWords[p.cushion]}` : "",
    p.badge ? `${p.badge} ${badgeWords[p.badge.trim().toLowerCase()] ?? ""}` : "",
  ].join(" ");
  return {
    name: words(p.name),
    keywords: [...new Set(words(keywords))],
    colors: [...new Set(p.colorways.flatMap(colorwayWords))],
    description: [...new Set(words(p.description))],
  };
}

/**
 * Pertinence d'un produit pour la requête, 0 s'il ne correspond pas.
 * Chaque mot de la requête doit se retrouver quelque part (ET) ; un mot trouvé dans le nom pèse plus
 * qu'un mot trouvé dans la description. Bonus quand le nom commence par la requête (« pace 3 »).
 */
export function scoreDoc(doc: SearchDoc, tokens: string[]) {
  if (tokens.length === 0) return 0;
  let score = 0;
  for (const token of tokens) {
    let best = 0;
    for (const field of Object.keys(weights) as (keyof SearchDoc)[]) {
      for (const word of doc[field]) {
        best = Math.max(best, weights[field] * wordMatch(token, word));
      }
    }
    if (best === 0) return 0;
    score += best;
  }
  const name = doc.name.join(" ");
  const query = tokens.join(" ");
  if (name === query) score += 30;
  else if (name.startsWith(query)) score += 15;
  return score;
}

// --- Liens de rayon suggérés (« Chaussures de trail », « Chaussettes »…) ---------------------

/** Lien de rayon suggéré : `key` est traduit par l'interface (messages « search.links »). */
export type SearchLink = { key: string; href: string };

const rayonLinks: (SearchLink & { words: string[] })[] = [
  ...terrains.map((t) => ({
    key: `terrain-${t.slug}`,
    href: `/running?terrain=${t.slug}`,
    words: words(`${terrainWords[t.value]} chaussures running shoes`),
  })),
  { key: "men", href: "/running?genre=hommes", words: words("hommes homme running chaussures men man shoes") },
  { key: "women", href: "/running?genre=femmes", words: words("femmes femme running chaussures women woman shoes") },
  { key: "kids", href: "/running?genre=enfants", words: words("enfants enfant kids junior running chaussures children shoes") },
  { key: "new", href: "/running?tri=nouveautes", words: words("nouveautes nouveaute nouveau new newest") },
  { key: "clothing", href: "/accessoires?type=vetements", words: words("vetements vetement textile t shirt tee short clothing clothes apparel") },
  { key: "socks", href: "/accessoires?type=chaussettes", words: words("chaussettes chaussette socks sock") },
  { key: "caps", href: "/accessoires?type=casquettes-sacs", words: words("casquettes casquette sacs sac caps cap hat bags bag") },
  { key: "accessories", href: "/accessoires", words: words("accessoires accessoire accessories accessory") },
];

/** Rayons dont le nom répond à la requête, les plus proches d'abord (au plus `limit`). */
export function matchRayonLinks(tokens: string[], limit = 3): SearchLink[] {
  return rayonLinks
    .map((l) => ({
      link: l,
      // Seuls les vrais mots comptent ici (pas de faute de frappe) : un rayon doit être évident
      hits: tokens.filter((t) => l.words.some((w) => wordMatch(t, w) >= 0.8)).length,
      first: l.words.some((w) => wordMatch(tokens[0] ?? "", w) >= 0.8) ? 1 : 0,
    }))
    .filter((m) => m.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.first - a.first)
    .slice(0, limit)
    .map(({ link: { key, href } }) => ({ key, href }));
}

/** Idées de recherche affichées quand le champ est vide. */
export const popularSearches: Record<string, string[]> = {
  fr: ["Trail", "Récupération", "Compétition", "Femme", "Chaussettes", "Casquette"],
  en: ["Trail", "Recovery", "Race", "Women", "Socks", "Cap"],
};

// --- Page /recherche : URL, filtrage et tri --------------------------------------------------

export type SearchParams = { q: string; rayon: Rayon | null; tri: Sort };

type RawParams = Record<string, string | string[] | undefined>;

export function parseSearchParams(params: RawParams): SearchParams {
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const rayon = valuesOf(params.rayon)[0];
  const tri = valuesOf(params.tri)[0];
  return {
    q: cleanQuery(rawQ ?? ""),
    rayon: rayonOptions.some((r) => r.slug === rayon) ? (rayon as Rayon) : null,
    tri: sortOptions.some((o) => o.slug === tri) ? (tri as Sort) : DEFAULT_SORT,
  };
}

export function searchHref({ q, rayon, tri }: Partial<SearchParams> & { q: string }) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (rayon) params.set("rayon", rayon);
  if (tri && tri !== DEFAULT_SORT) params.set("tri", tri);
  const qs = params.toString();
  return qs ? `${SEARCH_BASE}?${qs}` : SEARCH_BASE;
}

/** Un produit tel que la recherche le manipule. */
export type SearchEntry = {
  doc: SearchDoc;
  rayon: Rayon;
  name: string;
  priceCents: number | null;
  bestSeller: boolean;
  releasedAt: number;
};

/**
 * Produits qui répondent à la requête, dans un rayon éventuel, triés.
 * « Pertinence » = score de la recherche, puis meilleures ventes et nouveautés à égalité.
 */
export function runSearch<T extends SearchEntry>(entries: T[], { q, rayon, tri }: SearchParams) {
  const tokens = queryTokens(q);
  const scored = entries.map((e) => ({ e, score: scoreDoc(e.doc, tokens) })).filter((s) => s.score > 0);
  const rayonCounts = Object.fromEntries(rayonOptions.map((r) => [r.slug, scored.filter((s) => s.e.rayon === r.slug).length])) as Record<Rayon, number>;
  const inRayon = rayon ? scored.filter((s) => s.e.rayon === rayon) : scored;
  const results =
    tri === "pertinence"
      ? [...inRayon]
          .sort((a, b) => b.score - a.score || Number(b.e.bestSeller) - Number(a.e.bestSeller) || b.e.releasedAt - a.e.releasedAt || a.e.name.localeCompare(b.e.name))
          .map((s) => s.e)
      : sortItems(inRayon.map((s) => s.e), tri);
  return { tokens, results, total: scored.length, rayonCounts };
}

// --- Coloris cherché (« noir jaune ») -----------------------------------------------------

/** Un coloris tel que la recherche le connaît : son nom normalisé et de quoi l'afficher. */
export type SearchColorway = {
  code: string;
  words: string[];
  upperColor: string;
  logoColor: string;
  image: { url: string; alt: string } | null;
};

/** Mots d'un nom de coloris (« Noir / Jaune »), avec le nom anglais des couleurs (« black », « yellow »). */
export const colorwayWords = (name: string) => {
  const w = words(name);
  return [...w, ...w.flatMap((x) => (colorWords[x] ?? colorWords[stem(x)] ?? "").split(" ").filter(Boolean))];
};

/**
 * Quand la requête nomme une couleur, la carte montre le coloris qui y répond le mieux
 * (photo et lien ?coloris=…) au lieu du coloris par défaut. Sinon, la carte reste telle quelle.
 */
export function summaryForQuery(summary: ProductSummary, colorways: SearchColorway[], tokens: string[]): ProductSummary {
  let best = -1;
  let bestHits = 0;
  colorways.forEach((c, i) => {
    const hits = tokens.filter((t) => c.words.some((w) => wordMatch(t, w) >= 0.8)).length;
    if (hits > bestHits) {
      best = i;
      bestHits = hits;
    }
  });
  if (best <= 0) return summary; // aucun coloris nommé, ou c'est déjà le coloris par défaut
  const c = colorways[best];
  return {
    ...summary,
    upperColor: c.upperColor,
    logoColor: c.logoColor,
    image: c.image ?? summary.image,
    href: `/produit/${summary.slug}?coloris=${encodeURIComponent(c.code)}`,
  };
}
