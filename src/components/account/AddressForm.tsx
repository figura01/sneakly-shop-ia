"use client";

import { startTransition, useActionState, useState } from "react";
import { removeShippingAddress, saveAddress, type AddressFormState } from "@/app/compte/profil/actions";
import { addressCountries, type AddressField, type AddressInput, type AddressKind } from "@/lib/addresses";

const field =
  "h-[52px] w-full rounded-full border bg-bg px-5 text-base text-ink placeholder:text-muted focus:outline-2 focus:outline-offset-2 focus:outline-link aria-invalid:border-[#B42318]";

type Props = {
  kind: AddressKind;
  /** Adresse enregistrée (null : formulaire vide) */
  address: AddressInput | null;
  /** Nom proposé pour une nouvelle adresse (celui du compte) */
  defaultName: string;
};

/**
 * Formulaire d'adresse du profil. Envoyé par onSubmit (et non `action`) : en cas d'erreur, la saisie reste
 * dans les champs au lieu d'être effacée par React.
 */
export default function AddressForm({ kind, address, defaultName }: Props) {
  const [state, dispatch, pending] = useActionState(saveAddress.bind(null, kind), { status: "idle" } as AddressFormState);
  const errors = state.status === "error" ? (state.errors ?? {}) : {};
  const id = (name: AddressField) => `${kind.toLowerCase()}-${name}`;

  const input = (name: AddressField, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id(name)} className="text-sm font-bold">
        {label}
      </label>
      <input
        id={id(name)}
        name={name}
        defaultValue={address?.[name] ?? (name === "name" ? defaultName : "")}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `${id(name)}-error` : undefined}
        className={`${field} ${errors[name] ? "border-[#B42318]" : "border-border"}`}
        {...props}
      />
      {errors[name] && (
        <p id={`${id(name)}-error`} className="m-0 px-5 text-sm font-semibold text-[#B42318]">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      {input("name", "Prénom et nom", { autoComplete: "name", required: true, maxLength: 100 })}
      {input("line1", "Numéro et rue", { autoComplete: "address-line1", required: true, maxLength: 120 })}
      {input("line2", "Complément (bâtiment, étage, digicode…) · facultatif", { autoComplete: "address-line2", maxLength: 120 })}
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        {input("postalCode", "Code postal", { autoComplete: "postal-code", required: true, maxLength: 10 })}
        {input("city", "Ville", { autoComplete: "address-level2", required: true, maxLength: 80 })}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("country")} className="text-sm font-bold">
            Pays
          </label>
          <div className="relative">
            <select
              id={id("country")}
              name="country"
              defaultValue={address?.country ?? "FR"}
              autoComplete="country"
              aria-invalid={errors.country ? true : undefined}
              className={`${field} cursor-pointer appearance-none pr-12 ${errors.country ? "border-[#B42318]" : "border-border"}`}
            >
              {addressCountries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <svg aria-hidden="true" viewBox="0 0 12 8" className="pointer-events-none absolute top-1/2 right-5 h-2 w-3 -translate-y-1/2 text-muted">
              <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </div>
          {errors.country && <p className="m-0 px-5 text-sm font-semibold text-[#B42318]">{errors.country}</p>}
        </div>
        {input("phone", "Téléphone · facultatif, pour le livreur", { type: "tel", autoComplete: "tel", maxLength: 20 })}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="cursor-pointer rounded-full bg-ink px-7 py-3.5 font-bold text-bg disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
        {state.status !== "idle" && (
          <p role="status" className={`m-0 font-semibold ${state.status === "error" ? "text-[#B42318]" : "text-link"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

/** Adresse de livraison : formulaire affiché à la demande, ou supprimable pour livrer au domicile. */
export function ShippingAddressSection({ address, defaultName, hasHome }: { address: AddressInput | null; defaultName: string; hasHome: boolean }) {
  const [open, setOpen] = useState(address !== null);
  const [removing, setRemoving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!open) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="m-0 text-lg">
          {hasHome
            ? "Vos commandes sont livrées à votre domicile."
            : "Ajoutez une adresse de livraison si vous souhaitez recevoir vos colis ailleurs qu'à votre domicile."}
        </p>
        {message && (
          <p role="status" className="m-0 font-semibold text-link">
            {message}
          </p>
        )}
        <button type="button" onClick={() => setOpen(true)} className="cursor-pointer rounded-full border border-ink px-6 py-3 font-bold text-ink">
          Livrer à une autre adresse
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <AddressForm kind="SHIPPING" address={address} defaultName={defaultName} />
      <button
        type="button"
        disabled={removing}
        onClick={async () => {
          if (!address) {
            setOpen(false);
            return;
          }
          setRemoving(true);
          const result = await removeShippingAddress();
          setRemoving(false);
          if (result.status === "ok") {
            setMessage(result.message);
            setOpen(false);
          }
        }}
        className="w-fit cursor-pointer text-sm font-semibold text-link underline-offset-4 hover:underline disabled:opacity-60"
      >
        {address ? "Supprimer cette adresse et livrer à mon domicile" : "Annuler, livrer à mon domicile"}
      </button>
    </div>
  );
}
