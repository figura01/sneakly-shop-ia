import Image from "next/image";
import Link from "next/link";

export default function Hero() {
  return (
    <section className="flex flex-wrap bg-deep text-white">
      <div className="flex flex-[1_1_520px] flex-col justify-center gap-5 px-[clamp(24px,4vw,64px)] py-[clamp(40px,6vw,96px)]">
        <span className="text-sm font-semibold tracking-[0.12em] text-signal uppercase">Nouveau · Running</span>
        <h1 className="m-0 text-[clamp(48px,6vw,92px)] leading-[0.95] font-extrabold tracking-[-0.03em]">
          Plus d’amorti.
          <br />
          Moins d’excuses.
        </h1>
        <p className="m-0 max-w-[440px] text-[19px] leading-normal text-on-deep-muted">
          La nouvelle génération de chaussures de route, pensée pour les sorties longues comme pour le trajet du matin.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1.5">
          <Link href="/running" className="rounded-full bg-signal px-[30px] py-4 font-bold text-[#002F2F] transition-opacity hover:opacity-90">
            Acheter
          </Link>
          <Link href="/technologie" className="rounded-full border-2 border-white px-7 py-3.5 font-bold text-white transition-colors hover:bg-white hover:text-[#002F2F]">
            Voir la technologie
          </Link>
        </div>
      </div>
      <div className="relative min-h-[360px] flex-[1_1_560px] overflow-hidden bg-[linear-gradient(160deg,#0B5A6E_0%,#002F2F_100%)] md:min-h-[560px]">
        <Image
          src="/images/hero-coureuse.jpg"
          alt="Coureuse au coucher du soleil"
          fill
          priority
          sizes="(min-width: 1080px) 50vw, 100vw"
          className="object-cover object-[center_40%]"
        />
      </div>
    </section>
  );
}
