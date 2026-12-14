"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { CheckIcon, CloseIcon } from "../Icons";
import { getPathname, Link, usePathname, useRouter } from "@/i18n/navigation";
import ClearCart from "./ClearCart";

export type OrderModalProps = {
  /** paid : payée · pending : paiement différé en cours · failed : refusé/expiré · unpaid : pas encore payée · unknown : lien invalide */
  kind: "paid" | "pending" | "failed" | "unpaid" | "unknown";
  number?: string;
  email?: string | null;
  total?: string;
  items?: { sku: string; label: string; detail: string }[];
  /** Page de suivi de la commande (lien signé /suivi/…, valable sans connexion) */
  trackingPath?: string | null;
};

// Modale affichée sur le catalogue au retour de Stripe. <dialog> modal comme le tiroir panier :
// focus piégé, fond inerte, Échap pour fermer. À la fermeture, le paramètre ?paiement= est retiré
// de l'URL (une actualisation ou un partage du lien ne la réaffiche pas).
export default function OrderModal({ kind, number, email, total, items = [], trackingPath = null }: OrderModalProps) {
  const t = useTranslations("orderModal");
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Fermeture due à une navigation (lien « Suivre ma commande », menu…) : pas de nettoyage d'URL
  const leaving = useRef(false);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    leaving.current = false;
    if (!dialog.open) dialog.showModal();
    // Page quittée : Next.js la garde cachée pour le retour arrière, et une <dialog> modale restée ouverte
    // y deviendrait un calque invisible qui bloque tout le site. On la ferme donc en partant.
    return () => {
      leaving.current = true;
      if (dialog.open) dialog.close();
    };
  }, []);

  const cleanUrl = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("paiement");
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };
  // Bouton, fond ou Échap : le <dialog> se ferme, puis onClose nettoie l'URL (une seule fois)
  const close = () => ref.current?.close();
  const onClosed = () => {
    if (!leaving.current) router.replace(cleanUrl(), { scroll: false });
  };

  const ordered = kind === "paid" || kind === "pending";
  const retry = kind === "failed" || kind === "unpaid";

  return (
    <dialog
      ref={ref}
      aria-labelledby="order-modal-title"
      aria-describedby="order-modal-text"
      onClose={onClosed}
      onClick={(e) => {
        if (e.target === e.currentTarget) close(); // clic sur le fond
      }}
      className="m-auto w-[calc(100%-32px)] max-w-[520px] bg-bg p-0 text-ink shadow-2xl backdrop:bg-[#001f1f]/60"
    >
      {/* Panier vidé seulement si la commande est passée (payée ou paiement différé en cours) */}
      {ordered && <ClearCart />}
      <div className="relative flex flex-col gap-5 p-6 sm:p-8">
        <button
          type="button"
          onClick={close}
          aria-label={t("close")}
          className="absolute top-3 right-3 flex h-11 w-11 cursor-pointer items-center justify-center text-ink"
        >
          <CloseIcon size={22} />
        </button>

        {ordered && (
          <span
            aria-hidden="true"
            className={`flex h-12 w-12 items-center justify-center rounded-full ${
              kind === "paid" ? "bg-signal text-[#002F2F]" : "bg-surface text-ink"
            }`}
          >
            {kind === "paid" ? <CheckIcon size={24} /> : <span className="text-2xl leading-none font-extrabold">…</span>}
          </span>
        )}

        <div className="flex flex-col gap-2 pr-8">
          {number && <p className="m-0 text-sm font-bold tracking-[0.08em] text-link uppercase">{t("order", { number })}</p>}
          <h2 id="order-modal-title" className="m-0 text-[28px] leading-tight font-extrabold tracking-[-0.01em]">
            {t(`title.${kind}`)}
          </h2>
        </div>

        <p id="order-modal-text" className="m-0 text-base text-muted">
          {t(`text.${kind}`)}
          {ordered && email && (
            <>
              {" "}
              {t.rich("receipt", { email, strong: (chunks) => <strong className="text-ink">{chunks}</strong> })}
            </>
          )}
        </p>

        {ordered && items.length > 0 && (
          <div className="bg-surface p-4">
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {items.map((item) => (
                <li key={item.sku} className="flex flex-col">
                  <span className="font-semibold">{item.label}</span>
                  <span className="text-sm text-muted">{item.detail}</span>
                </li>
              ))}
            </ul>
            {total && (
              <p className="m-0 mt-3 flex justify-between border-t border-border pt-3 font-bold">
                <span>{t("total")}</span>
                <span>{total}</span>
              </p>
            )}
          </div>
        )}

        {kind === "paid" && trackingPath && (
          <a href={`${getPathname({ href: trackingPath, locale })}/facture?telecharger`} className="link-hover -mt-1 w-fit font-semibold text-link">
            {t("invoice")}
          </a>
        )}

        <div className="flex flex-wrap gap-3">
          {ordered && trackingPath && (
            <Link href={trackingPath} className="rounded-full bg-signal px-6 py-3 font-bold text-[#002F2F]">
              {t("track")}
            </Link>
          )}
          {retry && (
            <Link href="/panier" className="rounded-full bg-signal px-6 py-3 font-bold text-[#002F2F]">
              {t("backToCart")}
            </Link>
          )}
          <button
            type="button"
            onClick={close}
            className="cursor-pointer rounded-full border border-ink bg-transparent px-6 py-3 font-bold text-ink"
          >
            {t("continue")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
