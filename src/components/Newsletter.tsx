"use client";

import { useState } from "react";

export default function Newsletter() {
  const [sent, setSent] = useState(false);
  return (
    <section className="bg-deep text-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-12 gap-y-6 px-4 py-14 sm:px-8">
        <div className="flex flex-[1_1_420px] flex-col gap-1.5">
          <h2 className="m-0 text-[32px] font-extrabold">Recevez les plans d’entraînement et les nouveautés</h2>
          <p className="m-0 text-on-deep-muted">Un e-mail par semaine, désinscription en un clic.</p>
        </div>
        {sent ? (
          <p role="status" className="flex-[1_1_460px] text-lg font-semibold">
            Merci, votre inscription est prise en compte.
          </p>
        ) : (
          <form
            className="flex flex-[1_1_460px] flex-wrap gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              // TODO : brancher le service d'e-mailing
              setSent(true);
            }}
          >
            <label htmlFor="newsletter-email" className="sr-only">
              Adresse e-mail
            </label>
            <input
              id="newsletter-email"
              type="email"
              required
              placeholder="Adresse e-mail"
              className="h-[52px] flex-[1_1_240px] rounded-full border-0 bg-white px-5 text-base text-[#002F2F] placeholder:text-[#3D5050]"
            />
            <button type="submit" className="h-[52px] cursor-pointer rounded-full bg-signal px-7 font-bold text-[#002F2F] transition-opacity hover:opacity-90">
              S’inscrire
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
