import Link from "next/link";
import { footerColumns } from "@/data/catalog";

async function CurrentYear() {
  "use cache";
  return new Date().getFullYear();
}

export default function Footer() {
  return (
    <footer className="bg-deeper text-footer-ink">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 px-4 pt-12 pb-6 text-sm sm:px-8">
        {footerColumns.map((col) => (
          <div key={col.title} className="flex flex-col gap-2.5">
            <span className="font-bold text-white">{col.title}</span>
            {col.links.map((l) => (
              <Link key={l} href="#" className="text-footer-ink hover:text-white hover:underline">
                {l}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-3 border-t border-[#0D4040] px-4 pt-5 pb-9 text-xs sm:px-8">
        <span>© <CurrentYear /> Sneakly</span>
        <span>Confidentialité · Conditions · Cookies</span>
      </div>
    </footer>
  );
}
