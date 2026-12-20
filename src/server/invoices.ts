import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { catalogText } from "@/i18n/catalog-text";
import { countryName, orderLocale, orderText } from "@/i18n/order-text";
import type { AppLocale } from "@/i18n/routing";
import { localized } from "@/lib/catalog";
import { formatOrderNumber } from "@/lib/checkout";
import { splitVat, type InvoiceData } from "@/lib/invoices";
import { prisma } from "./db";
import { getShopSettings } from "./settings";

// ---------------------------------------------------------------------------
// Factures : une par commande payée, émise au paiement (webhook Stripe) ou, pour une commande payée
// plus ancienne, à la première demande. Numérotation continue et sans trou par année civile (heure de
// Paris) : un verrou Postgres sérialise les émissions, deux paiements simultanés ne prennent jamais
// le même numéro.
// ---------------------------------------------------------------------------

const yearInParis = (d: Date) => Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Paris", year: "numeric" }).format(d));

type Address = { name?: string; line1?: string; line2?: string | null; postal_code?: string; city?: string; state?: string | null; country?: string };
function addressLines(json: Prisma.JsonValue | null, locale: AppLocale): string[] {
  if (!json || typeof json !== "object" || Array.isArray(json)) return [];
  const a = json as Address;
  return [
    a.line1,
    a.line2,
    [a.postal_code, a.city].filter(Boolean).join(" ") + (a.state ? `, ${a.state}` : ""),
    a.country ? countryName(locale, a.country) : undefined,
  ].filter((l): l is string => Boolean(l && l.trim()));
}

/**
 * Facture de la commande, émise si besoin. Renvoie null si la commande n'existe pas ou n'est pas payée.
 * Sans effet si la facture existe déjà : on peut l'appeler autant de fois qu'on veut.
 */
export async function ensureInvoice(orderId: string) {
  const existing = await prisma.invoice.findUnique({ where: { orderId } });
  if (existing) return existing;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { orderBy: { id: "asc" } }, user: { select: { name: true, email: true } } },
  });
  if (!order || order.status !== "PAID") return null;
  const settings = await getShopSettings();
  // Facture rédigée dans la langue de la commande (libellés, désignations, pays), figée à l'émission
  const locale = orderLocale(order.locale);
  const catalog = catalogText(orderText(locale, "catalog"), locale);

  const issuedAt = new Date();
  const year = yearInParis(issuedAt);
  const { baseCents, vatCents } = splitVat(order.totalCents, settings.vatMode, settings.vatRateBps);
  const data: InvoiceData = {
    locale,
    seller: {
      legalName: settings.legalName,
      legalForm: settings.legalForm,
      shareCapital: settings.shareCapital,
      address: settings.address,
      siret: settings.siret,
      rcs: settings.rcs,
      vatNumber: settings.vatNumber,
      email: settings.email,
      phone: settings.phone,
    },
    buyer: {
      name: order.customerName ?? order.user?.name ?? null,
      email: order.email ?? order.user?.email ?? null,
      address: addressLines(order.shippingAddress, locale),
    },
    order: {
      number: formatOrderNumber(order.number),
      paidAt: (order.paidAt ?? order.createdAt).toISOString(),
      currency: order.currency,
      paymentRef: order.stripePaymentIntentId,
    },
    lines: order.items.map((i) => ({
      description: localized(locale, i.productName, i.productNameEn),
      detail: `${localized(locale, i.colorwayName, i.colorwayNameEn)} · ${catalog.sizeLabel(i.sizeLabel)}`,
      sku: i.sku,
      quantity: i.quantity,
      unitCents: i.unitPriceCents,
      totalCents: i.unitPriceCents * i.quantity,
    })),
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    vat: { mode: settings.vatMode, rateBps: settings.vatRateBps, baseCents, vatCents },
    note: settings.invoiceNote,
  };

  try {
    return await prisma.$transaction(async (tx) => {
      // Verrou propre aux factures, relâché à la fin de la transaction
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('sneakly-invoice-number'))`;
      const again = await tx.invoice.findUnique({ where: { orderId } });
      if (again) return again;
      const last = await tx.invoice.aggregate({ where: { year }, _max: { sequence: true } });
      const sequence = (last._max.sequence ?? 0) + 1;
      return tx.invoice.create({
        data: {
          number: `${settings.invoicePrefix}-${year}-${String(sequence).padStart(6, "0")}`,
          year,
          sequence,
          orderId,
          issuedAt,
          currency: order.currency,
          totalCents: order.totalCents,
          vatCents,
          data: data as unknown as Prisma.InputJsonValue,
        },
      });
    });
  } catch (error) {
    // Émise en même temps par une autre requête (contrainte unique sur orderId) : on renvoie celle-là
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return prisma.invoice.findUnique({ where: { orderId } });
    }
    throw error;
  }
}

export type Invoice = NonNullable<Awaited<ReturnType<typeof ensureInvoice>>>;
