type P = { size?: number };
const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  "aria-hidden": true as const,
});

export const MenuIcon = ({ size = 24 }: P) => (<svg {...base(size)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const SearchIcon = ({ size = 22 }: P) => (<svg {...base(size)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>);
export const UserIcon = ({ size = 22 }: P) => (<svg {...base(size)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const BagIcon = ({ size = 22 }: P) => (<svg {...base(size)}><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>);
export const HeartIcon = ({ size = 20 }: P) => (<svg {...base(size)} strokeWidth={1.7}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>);
export const SunIcon = ({ size = 20 }: P) => (<svg {...base(size)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>);
export const MoonIcon = ({ size = 20 }: P) => (<svg {...base(size)}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>);
// Burger qui se transforme en croix : les traits sont animés par CSS (.burger-line dans globals.css)
// selon l'état du tiroir (.mobile-drawer[open]).
export const MorphMenuIcon = ({ size = 24 }: P) => (
  <svg {...base(size)}>
    <path className="burger-line burger-top" d="M4 7h16" />
    <path className="burger-line burger-mid" d="M4 12h16" />
    <path className="burger-line burger-bottom" d="M4 17h16" />
  </svg>
);
export const CloseIcon = ({ size = 20 }: P) => (<svg {...base(size)}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const CheckIcon = ({ size = 14 }: P) => (<svg {...base(size)} strokeWidth={3}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>);
export const FilterIcon = ({ size = 20 }: P) => (<svg {...base(size)}><path d="M4 6h16M7 12h10M10 18h4" /></svg>);
export const PlusIcon = ({ size = 18 }: P) => (<svg {...base(size)} strokeWidth={2}><path d="M12 5v14M5 12h14" /></svg>);
export const MinusIcon = ({ size = 18 }: P) => (<svg {...base(size)} strokeWidth={2}><path d="M5 12h14" /></svg>);
export const ChevronRightIcon = ({ size = 20 }: P) => (<svg {...base(size)}><path d="M9 5l7 7-7 7" /></svg>);
