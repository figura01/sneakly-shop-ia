import Link from "next/link";
import { terrains } from "@/data/catalog";

export default function ShoeFinder() {
  return (
    <section className="bg-warm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-4 px-4 py-10 sm:px-8">
        <h2 className="m-0 text-[26px] font-bold">Trouvez votre chaussure</h2>
        <div className="flex flex-[1_1_520px] flex-wrap gap-2">
          {terrains.map((t) => (
            <Link
              key={t}
              href={`/running?terrain=${encodeURIComponent(t.toLowerCase())}`}
              className="rounded-full border border-border bg-chip px-5 py-3 font-semibold text-ink transition-colors hover:bg-surface"
            >
              {t}
            </Link>
          ))}
        </div>
        <Link href="/quiz" className="rounded-full bg-teal px-[26px] py-3.5 font-bold text-white transition-opacity hover:opacity-90">
          Faire le quiz →
        </Link>
      </div>
    </section>
  );
}
