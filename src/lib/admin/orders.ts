import type { FulfillmentStatus, OrderStatus } from "@/generated/prisma/enums";

// ---------------------------------------------------------------------------
// Administration des commandes : libellés et lecture des paramètres d'URL de la liste
// (/admin/commandes?q=…&paiement=payee&expedition=a-preparer&tri=total&ordre=desc&page=2&par=20).
// Partagé entre le serveur (requêtes Prisma) et le navigateur (filtres, en-têtes de colonnes).
// ---------------------------------------------------------------------------

export type { FulfillmentStatus, OrderStatus };

export const paymentStatuses: { value: OrderStatus; slug: string; label: string }[] = [
  { value: "PAID", slug: "payee", label: "Payée" },
  { value: "PENDING", slug: "en-attente", label: "En attente" },
  { value: "CANCELED", slug: "annulee", label: "Annulée" },
];

export const fulfillmentStatuses: { value: FulfillmentStatus; slug: string; label: string }[] = [
  { value: "UNFULFILLED", slug: "a-preparer", label: "À préparer" },
  { value: "PREPARING", slug: "en-preparation", label: "En préparation" },
  { value: "SHIPPED", slug: "expediee", label: "Expédiée" },
  { value: "DELIVERED", slug: "livree", label: "Livrée" },
];

/** Filtre « expédition » de la liste : un statut, ou toutes les commandes payées pas encore parties. */
export type FulfillmentFilter = FulfillmentStatus | "TO_SHIP";
export const fulfillmentFilters: { value: FulfillmentFilter; slug: string; label: string }[] = [
  { value: "TO_SHIP", slug: "a-expedier", label: "À expédier" },
  ...fulfillmentStatuses,
];

export const paymentLabels = Object.fromEntries(paymentStatuses.map((s) => [s.value, s.label])) as Record<OrderStatus, string>;
export const fulfillmentLabels = Object.fromEntries(fulfillmentStatuses.map((s) => [s.value, s.label])) as Record<FulfillmentStatus, string>;

export const ORDER_SORTS = ["date", "numero", "total", "client"] as const;
export type OrderSort = (typeof ORDER_SORTS)[number];
export type SortDir = "asc" | "desc";

export const PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_PAGE_SIZE = 20;

export type OrderListParams = {
  q: string;
  payment: OrderStatus | null;
  fulfillment: FulfillmentFilter | null;
  sort: OrderSort;
  dir: SortDir;
  page: number;
  perPage: number;
};

export const defaultOrderListParams: OrderListParams = {
  q: "",
  payment: null,
  fulfillment: null,
  sort: "date",
  dir: "desc",
  page: 1,
  perPage: DEFAULT_PAGE_SIZE,
};

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseOrderListParams(raw: RawParams): OrderListParams {
  const sort = first(raw.tri) as OrderSort;
  const page = Number.parseInt(first(raw.page), 10);
  const perPage = Number.parseInt(first(raw.par), 10);
  return {
    q: first(raw.q).trim().slice(0, 100),
    payment: paymentStatuses.find((s) => s.slug === first(raw.paiement))?.value ?? null,
    fulfillment: fulfillmentFilters.find((s) => s.slug === first(raw.expedition))?.value ?? null,
    sort: ORDER_SORTS.includes(sort) ? sort : "date",
    dir: first(raw.ordre) === "asc" ? "asc" : "desc",
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1,
    perPage: (PAGE_SIZES as readonly number[]).includes(perPage) ? perPage : DEFAULT_PAGE_SIZE,
  };
}

/** Adresse de la liste pour ces paramètres (seuls ceux différents des valeurs par défaut figurent dans l'URL). */
export function orderListHref(p: OrderListParams) {
  const s = new URLSearchParams();
  if (p.q) s.set("q", p.q);
  if (p.payment) s.set("paiement", paymentStatuses.find((x) => x.value === p.payment)!.slug);
  if (p.fulfillment) s.set("expedition", fulfillmentFilters.find((x) => x.value === p.fulfillment)!.slug);
  if (p.sort !== "date") s.set("tri", p.sort);
  if (p.dir !== "desc") s.set("ordre", p.dir);
  if (p.page > 1) s.set("page", String(p.page));
  if (p.perPage !== DEFAULT_PAGE_SIZE) s.set("par", String(p.perPage));
  const qs = s.toString();
  return qs ? `/admin/commandes?${qs}` : "/admin/commandes";
}

/** Numéro saisi dans la recherche (« SNK-001042 », « snk1042 », « 1042 ») : sinon null. */
export function parseOrderNumberQuery(q: string) {
  const m = /^(?:snk-?)?0*(\d{1,9})$/i.exec(q.replace(/\s+/g, ""));
  return m ? Number(m[1]) : null;
}

/** Une ligne de la liste des commandes, sérialisable vers le tableau (composant client). */
export type AdminOrderRow = {
  id: string;
  number: string;
  createdAt: string; // ISO
  customer: string;
  email: string | null;
  hasAccount: boolean;
  itemCount: number;
  total: string;
  status: OrderStatus;
  fulfillment: FulfillmentStatus;
};

export const MAX_CARRIER = 60;
export const MAX_TRACKING = 80;
export const MAX_NOTE = 2000;

/** Dates de l'administration : toujours à l'heure de Paris (le serveur tourne en UTC). */
export const ADMIN_TIME_ZONE = "Europe/Paris";

export const formatAdminDate = (d: Date | string, withTime = true) =>
  new Intl.DateTimeFormat("fr-FR", {
    timeZone: ADMIN_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime && { hour: "2-digit", minute: "2-digit" }),
  }).format(new Date(d));
