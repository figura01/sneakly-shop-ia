import { AlertTriangle, ArrowRight, Clock, PackageCheck, Receipt, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { FulfillmentBadge, PaymentBadge } from "@/components/admin/StatusBadges";
import { Button } from "@/components/admin/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { formatAdminDate } from "@/lib/admin/orders";
import { formatPrice, formatSize, type Currency } from "@/lib/catalog";
import { formatOrderNumber } from "@/lib/checkout";
import { cn } from "@/lib/utils";
import { DASHBOARD_DAYS, getDashboard } from "@/server/admin/orders";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Tableau de bord" };

export default function AdminDashboardPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div>
        <h1 className="m-0 text-2xl font-bold tracking-tight">Tableau de bord</h1>
        <p className="m-0 text-sm text-muted-foreground">Activité des {DASHBOARD_DAYS} derniers jours.</p>
      </div>
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

type Amounts = { currency: Currency; cents: number }[];
const formatAmounts = (rows: Amounts) => (rows.length ? rows.map((r) => formatPrice(r.cents, r.currency, { whole: true })) : ["0 €"]);

/** Évolution par rapport aux 30 jours précédents (en euros, devise principale). */
function trend(current: number, previous: number) {
  if (previous === 0) return current > 0 ? "nouveau" : null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return `${pct > 0 ? "+" : ""}${pct} %`;
}

async function Dashboard() {
  await requireAdmin();
  const d = await getDashboard();
  const eur = d.revenue.find((r) => r.currency === "EUR");
  const prevEur = d.previousRevenue.find((r) => r.currency === "EUR");
  const average = eur && eur.orders > 0 ? formatPrice(Math.round(eur.cents / eur.orders), "EUR") : "—";
  const revenueTrend = trend(eur?.cents ?? 0, prevEur?.cents ?? 0);
  const ordersTrend = trend(d.paidOrders, d.previousPaidOrders);
  const max = Math.max(1, ...d.days.map((x) => x.orders));
  const [first, ...others] = formatAmounts(d.revenue);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Chiffre d'affaires" icon={Receipt} value={first} hint={others.length ? `+ ${others.join(" · ")}` : undefined} trend={revenueTrend} />
        <Kpi title="Commandes payées" icon={ShoppingBag} value={String(d.paidOrders)} hint={`Panier moyen ${average}`} trend={ordersTrend} />
        <Kpi
          title="À expédier"
          icon={PackageCheck}
          value={String(d.toShip)}
          hint="Payées, pas encore expédiées"
          href="/admin/commandes?expedition=a-expedier"
          highlight={d.toShip > 0}
        />
        <Kpi
          title="Stock"
          icon={AlertTriangle}
          value={`${d.outOfStock} en rupture`}
          hint={`${d.lowStock} taille${d.lowStock > 1 ? "s" : ""} presque épuisée${d.lowStock > 1 ? "s" : ""}`}
          href="/admin/produits?stock=rupture"
          highlight={d.outOfStock > 0}
        />
      </div>

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Commandes payées par jour</CardTitle>
          <CardDescription>{DASHBOARD_DAYS} derniers jours, heure de Paris</CardDescription>
          {d.pending > 0 && (
            <CardAction className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock className="size-4" aria-hidden="true" />
              {d.pending} en attente de paiement
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <div className="flex h-40 items-end gap-[3px]" role="img" aria-label={`Commandes payées par jour : ${d.paidOrders} au total`}>
            {d.days.map((day) => (
              <div key={day.day} className="group relative flex h-full flex-1 items-end">
                <div
                  className={cn("w-full rounded-t-sm bg-chart transition-opacity group-hover:opacity-80", day.orders === 0 && "bg-muted")}
                  style={{ height: day.orders === 0 ? "2px" : `${Math.max(6, (day.orders / max) * 100)}%` }}
                />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background group-hover:block">
                  {formatAdminDate(`${day.day}T12:00:00Z`, false)} · {day.orders}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>{formatAdminDate(`${d.days[0].day}T12:00:00Z`, false)}</span>
            <span>Aujourd&apos;hui</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="gap-2">
          <CardHeader>
            <CardTitle>Dernières commandes</CardTitle>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/commandes">
                  Tout voir <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {d.latest.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">Aucune commande pour l&apos;instant.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Commande</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Paiement</TableHead>
                    <TableHead>Expédition</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.latest.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link href={`/admin/commandes/${o.id}`} className="font-semibold text-info hover:underline">
                          {formatOrderNumber(o.number)}
                        </Link>
                        <div className="text-xs text-muted-foreground">{formatAdminDate(o.createdAt)}</div>
                      </TableCell>
                      <TableCell className="max-w-48 truncate">{o.customerName ?? o.email ?? "—"}</TableCell>
                      <TableCell>
                        <PaymentBadge status={o.status} />
                      </TableCell>
                      <TableCell>
                        <FulfillmentBadge status={o.fulfillmentStatus} payment={o.status} />
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{formatPrice(o.totalCents, o.currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader>
            <CardTitle>Stock faible</CardTitle>
            <CardDescription>Tailles en ligne avec 3 paires ou moins</CardDescription>
          </CardHeader>
          <CardContent>
            {d.lowStockVariants.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">Aucune taille en stock faible.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y p-0">
                {d.lowStockVariants.map((v) => (
                  <li key={v.sku} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <Link href={`/admin/produits/${v.colorway.product.id}`} className="block truncate font-semibold hover:underline">
                        {v.colorway.product.name}
                      </Link>
                      <div className="truncate text-xs text-muted-foreground">
                        {v.colorway.name} · {formatSize(v.colorway.product.sizeSystem, v.size)}
                      </div>
                    </div>
                    <span className={cn("shrink-0 font-bold tabular-nums", v.stock <= 0 ? "text-destructive" : "text-warning-foreground")}>
                      {v.stock <= 0 ? "Rupture" : `${v.stock} en stock`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Kpi({
  title,
  icon: Icon,
  value,
  hint,
  trend,
  href,
  highlight,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  hint?: string;
  trend?: string | null;
  href?: string;
  highlight?: boolean;
}) {
  const card = (
    <Card className={cn("h-full gap-2 py-5", href && "transition-colors hover:bg-accent/50", highlight && "border-warning")}>
      <CardHeader className="px-5">
        <CardDescription className="flex items-center gap-2 font-medium">
          <Icon className="size-4" />
          {title}
        </CardDescription>
        {trend && (
          <CardAction>
            <span
              title="Par rapport aux 30 jours précédents"
              className={cn("text-xs font-semibold", trend.startsWith("-") ? "text-destructive" : "text-success")}
            >
              {trend}
            </span>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="px-5">
        <div className="text-2xl font-bold tracking-tight tabular-nums">{value}</div>
        {hint && <p className="m-0 mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block">
      {card}
    </Link>
  ) : (
    card
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
