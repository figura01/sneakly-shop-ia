import { getCurrency } from "@/server/currency";
import CurrencySwitcher from "./CurrencySwitcher";

// Lit le cookie côté serveur pour que le sélecteur s'affiche directement sur la bonne devise.
// À placer dans un <Suspense> : la lecture du cookie rend ce bout de page dynamique.
export default async function CurrencySwitcherServer(props: { variant?: "compact" | "footer"; className?: string }) {
  return <CurrencySwitcher {...props} initial={await getCurrency()} />;
}
