import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { InvoiceListParams } from "@/lib/admin/invoices";
import { parseOrderNumberQuery } from "@/lib/admin/orders";
import type { InvoiceData } from "@/lib/invoices";
import { prisma } from "../db";

function invoiceWhere(p: Pick<InvoiceListParams, "q" | "year">): Prisma.InvoiceWhereInput {
  const where: Prisma.InvoiceWhereInput = {};
  if (p.year) where.year = p.year;
  if (p.q) {
    const orderNumber = parseOrderNumberQuery(p.q);
    where.OR = [
      { number: { contains: p.q, mode: "insensitive" } },
      ...(orderNumber != null ? [{ order: { is: { number: orderNumber } } }] : []),
      { order: { is: { customerName: { contains: p.q, mode: "insensitive" } } } },
      { order: { is: { email: { contains: p.q, mode: "insensitive" } } } },
    ];
  }
  return where;
}

const rowSelect = {
  id: true,
  number: true,
  issuedAt: true,
  currency: true,
  totalCents: true,
  vatCents: true,
  orderId: true,
  data: true,
} satisfies Prisma.InvoiceSelect;

function toRow(i: Prisma.InvoiceGetPayload<{ select: typeof rowSelect }>) {
  const d = i.data as unknown as InvoiceData;
  return {
    id: i.id,
    number: i.number,
    issuedAt: i.issuedAt,
    currency: i.currency,
    totalCents: i.totalCents,
    vatCents: i.vatCents,
    baseCents: i.totalCents - i.vatCents,
    orderId: i.orderId,
    orderNumber: d.order.number,
    customer: d.buyer.name ?? d.buyer.email ?? "—",
  };
}

export async function listAdminInvoices(p: InvoiceListParams) {
  const where = invoiceWhere(p);
  const [total, years] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.groupBy({ by: ["year"], orderBy: { year: "desc" } }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / p.perPage));
  const page = Math.min(p.page, pageCount);
  const invoices = await prisma.invoice.findMany({
    where,
    orderBy: [{ year: "desc" }, { sequence: "desc" }],
    skip: (page - 1) * p.perPage,
    take: p.perPage,
    select: rowSelect,
  });
  return { rows: invoices.map(toRow), total, page, pageCount, years: years.map((y) => y.year) };
}

/** Toutes les factures filtrées, dans l'ordre des numéros (export CSV pour la comptabilité). */
export async function exportAdminInvoices(p: Pick<InvoiceListParams, "q" | "year">) {
  const invoices = await prisma.invoice.findMany({
    where: invoiceWhere(p),
    orderBy: [{ year: "asc" }, { sequence: "asc" }],
    take: 50_000,
    select: rowSelect,
  });
  return invoices.map(toRow);
}

/** Nombre de commandes payées sans facture (antérieures aux factures, ou émission en échec). */
export function countPaidOrdersWithoutInvoice() {
  return prisma.order.count({ where: { status: "PAID", invoice: { is: null } } });
}

export async function paidOrdersWithoutInvoice(take: number) {
  return prisma.order.findMany({
    where: { status: "PAID", invoice: { is: null } },
    orderBy: [{ paidAt: "asc" }, { number: "asc" }],
    take,
    select: { id: true },
  });
}
