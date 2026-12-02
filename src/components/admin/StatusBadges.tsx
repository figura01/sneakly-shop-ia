import { Badge } from "@/components/admin/ui/badge";
import { fulfillmentLabels, paymentLabels, type FulfillmentStatus, type OrderStatus } from "@/lib/admin/orders";

const paymentVariant = { PAID: "success", PENDING: "warning", CANCELED: "secondary" } as const;
const fulfillmentVariant = { UNFULFILLED: "warning", PREPARING: "info", SHIPPED: "default", DELIVERED: "success" } as const;

export function PaymentBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={paymentVariant[status]}>{paymentLabels[status]}</Badge>;
}

/** Statut d'expédition : sans objet tant que la commande n'est pas payée. */
export function FulfillmentBadge({ status, payment }: { status: FulfillmentStatus; payment: OrderStatus }) {
  if (payment !== "PAID") return <span className="text-muted-foreground">—</span>;
  return (
    <Badge variant={fulfillmentVariant[status]} className={status === "SHIPPED" ? "bg-info text-white dark:text-background" : undefined}>
      {fulfillmentLabels[status]}
    </Badge>
  );
}
