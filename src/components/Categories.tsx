import Image from "next/image";
import Link from "next/link";
import { categories } from "@/data/catalog";

export default function Categories() {
  return (
    <section className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-4 pb-16 sm:px-8">
      <h2 className="m-0 text-[32px] font-bold tracking-[-0.02em]">Achetez par catégorie</h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-4">
        {categories.map((c) => (
          <Link key={c.name} href={c.href} className="group relative flex aspect-[4/3] items-end overflow-hidden bg-surface p-5">
            <Image
              src={c.img}
              alt={c.alt}
              fill
              sizes="(min-width: 1080px) 33vw, (min-width: 700px) 50vw, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              style={{ objectPosition: c.pos }}
            />
            <span className="relative rounded-full bg-chip px-5 py-3 font-bold text-ink">{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
