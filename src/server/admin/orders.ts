import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import {
  parseOrderNumberQuery,
  type AdminOrderRow,
  type OrderListParams,
} from "@/lib/admin/orders";
import { formatPrice, LOW_STOCK } from "@/lib/catalog";
import { formatOrderNumber } from "@/lib/checkout";
import { prisma } from "../db";

// ---------------------------------------------------------------------------
// Lectures de l'administration des commandes. Les pages appellent requireAdmin() AVANT ces fonctions.
// ---------------------------------------------------------------------------

function orderWhere(p: OrderListParams): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (p.payment) where.status = p.payment;
  if (p.fulfillment) {
    where.fulfillmentStatus = p.fulfillment === "TO_SHIP" ? { in: ["UNFULFILLED", "PREPARING"] } : p.fulfillment;
    // Le suivi d'expédition ne concerne que les commandes payées
    where.status = "PAID";
  }
  if (p.q) {
    const number = parseOrderNumberQuery(p.q);
    where.OR = [
      ...(number != null ? [{ number }] : []),
      { email: { contains: p.q, mode: "insensitive" } },
      { customerName: { contains: p.q, mode: "insensitive" } },
      { user: { is: { email: { contains: p.q, mode: "insensitive" } } } },
      { user: { is: { name: { contains: p.q, mode: "insensitive" } } } },
    ];
  }
  return where;
}

function orderBy(p: OrderListParams): Prisma.OrderOrderByWithRelationInput[] {
  const dir = p.dir;
  switch (p.sort) {
    case "numero":
      return [{ number: dir }];
    case "total":
      // Montants dans des devises différentes : on trie d'abord par devise pour rester lisible
      return [{ currency: "asc" }, { totalCents: dir }, { number: "desc" }];
    case "client":
      return [{ customerName: { sort: dir, nulls: "last" } }, { number: "desc" }];
    default:
      return [{ createdAt: dir }, { number: dir }];
  }
}

export type AdminOrderPage = { rows: AdminOrderRow[]; total: number; pageCount: number; page: number };

/** Liste paginée côté serveur : seules les lignes de la page demandée sont lues. */
export async function listAdminOrders(p: OrderListParams): Promise<AdminOrderPage> {
  const where = orderWhere(p);
  const total = await prisma.order.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / p.perPage));
  const page = Math.min(p.page, pageCount);
  const orders = await prisma.order.findMany({
    where,
    orderBy: orderBy(p),
    skip: (page - 1) * p.perPage,
    take: p.perPage,
    select: {
      id: true,
      number: true,
      createdAt: true,
      status: true,
      fulfillmentStatus: true,
      currency: true,
      totalCents: true,
      email: true,
      customerName: true,
      user: { select: { name: true, email: true } },
    },
  });
  const quantities = await prisma.orderItem.groupBy({
    by: ["orderId"],
    where: { orderId: { in: orders.map((o) => o.id) } },
    _sum: { quantity: true },
  });
  const qty = new Map(quantities.map((q) => [q.orderId, q._sum.quantity ?? 0]));

  return {
    total,
    pageCount,
    page,
    rows: orders.map((o) => ({
      id: o.id,
      number: formatOrderNumber(o.number),
      createdAt: o.createdAt.toISOString(),
      customer: o.customerName ?? o.user?.name ?? "—",
      email: o.email ?? o.user?.email ?? null,
      hasAccount: o.user != null,
      itemCount: qty.get(o.id) ?? 0,
      total: formatPrice(o.totalCents, o.currency),
      status: o.status,
      fulfillment: o.fulfillmentStatus,
    })),
  };
}

/** Détail d'une commande pour sa page d'administration. */
export async function getAdminOrder(id: string) {
  return prisma.order.findUnique({
    where: { id },
    include: {
      items: { orderBy: { id: "asc" } },
      invoice: { select: { number: true, issuedAt: true } },
      user: { select: { id: true, name: true, email: true, createdAt: true, _count: { select: { orders: true } } } },
    },
  });
}

export type AdminOrder = NonNullable<Awaited<ReturnType<typeof getAdminOrder>>>;

const DAY = 24 * 60 * 60 * 1000;
export const DASHBOARD_DAYS = 30;

/** Chiffres clés du tableau de bord. */
export async function getDashboard() {
  const now = Date.now();
  const since = new Date(now - DASHBOARD_DAYS * DAY);
  const previous = new Date(now - 2 * DASHBOARD_DAYS * DAY);

  const [revenue, previousRevenue, toShip, pending, outOfStock, lowStock, daily, latest, lowStockVariants] = await Promise.all([
    prisma.order.groupBy({
      by: ["currency"],
      where: { status: "PAID", paidAt: { gte: since } },
      _sum: { totalCents: true },
      _count: { _all: true },
      orderBy: { currency: "asc" },
    }),
    prisma.order.groupBy({
      by: ["currency"],
      where: { status: "PAID", paidAt: { gte: previous, lt: since } },
      _sum: { totalCents: true },
      _count: { _all: true },
      orderBy: { currency: "asc" },
    }),
    prisma.order.count({ where: { status: "PAID", fulfillmentStatus: { in: ["UNFULFILLED", "PREPARING"] } } }),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.variant.count({ where: { stock: { lte: 0 }, colorway: { product: { published: true } } } }),
    prisma.variant.count({ where: { stock: { gt: 0, lte: LOW_STOCK }, colorway: { product: { published: true } } } }),
    // Commandes payées par jour (heure de Paris), pour le graphique
    prisma.$queryRaw<{ day: string; orders: bigint }[]>`
      SELECT to_char(date_trunc('day', "paidAt" AT TIME ZONE 'Europe/Paris'), 'YYYY-MM-DD') AS day, count(*) AS orders
      FROM "Order"
      WHERE status = 'PAID' AND "paidAt" >= ${since}
      GROUP BY 1 ORDER BY 1`,
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        number: true,
        createdAt: true,
        status: true,
        fulfillmentStatus: true,
        currency: true,
        totalCents: true,
        customerName: true,
        email: true,
      },
    }),
    prisma.variant.findMany({
      where: { stock: { lte: LOW_STOCK }, colorway: { product: { published: true } } },
      orderBy: [{ stock: "asc" }, { sku: "asc" }],
      take: 8,
      select: {
        sku: true,
        size: true,
        stock: true,
        colorway: { select: { name: true, product: { select: { id: true, name: true, slug: true, sizeSystem: true } } } },
      },
    }),
  ]);

  // Une barre par jour, jours sans commande compris
  const counts = new Map(daily.map((d) => [d.day, Number(d.orders)]));
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
  const days = Array.from({ length: DASHBOARD_DAYS }, (_, i) => {
    const date = new Date(now - (DASHBOARD_DAYS - 1 - i) * DAY);
    const key = dayKey.format(date);
    return { day: key, orders: counts.get(key) ?? 0 };
  });

  const sum = (rows: typeof revenue) => rows.reduce((n, r) => n + r._count._all, 0);
  return {
    revenue: revenue.map((r) => ({ currency: r.currency, cents: r._sum.totalCents ?? 0, orders: r._count._all })),
    previousRevenue: previousRevenue.map((r) => ({ currency: r.currency, cents: r._sum.totalCents ?? 0, orders: r._count._all })),
    paidOrders: sum(revenue),
    previousPaidOrders: sum(previousRevenue),
    toShip,
    pending,
    outOfStock,
    lowStock,
    days,
    latest,
    lowStockVariants,
  };
}
