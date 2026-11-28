// Silhouette provisoire en attendant les photos produit.
export default function ShoeSilhouette({ upper, logo }: { upper: string; logo: string }) {
  return (
    <svg viewBox="0 0 200 100" className="w-[82%]" aria-hidden="true">
      <path
        d="M14 74 L18 50 Q20 40 30 40 L58 40 Q70 40 78 31 L94 18 Q102 12 110 19 L126 35 Q134 43 148 46 L176 53 Q192 57 192 70 L192 74 Z"
        fill={upper}
        stroke="var(--ink)"
        strokeWidth="1.1"
      />
      <path d="M10 66 L194 66 L194 80 Q194 88 186 88 L22 88 Q10 88 10 80 Z" fill="#FFFFFF" stroke="var(--ink)" strokeWidth="1.1" />
      <path d="M58 58 Q100 40 150 52" fill="none" stroke={logo} strokeWidth="4" />
    </svg>
  );
}
