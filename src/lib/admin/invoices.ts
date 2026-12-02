// Liste des factures : /admin/factures?q=…&annee=2026&page=2&par=50

export const INVOICE_PAGE_SIZES = [20, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 20;

export type InvoiceListParams = { q: string; year: number | null; page: number; perPage: number };

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseInvoiceListParams(raw: RawParams): InvoiceListParams {
  const year = Number.parseInt(first(raw.annee), 10);
  const page = Number.parseInt(first(raw.page), 10);
  const perPage = Number.parseInt(first(raw.par), 10);
  return {
    q: first(raw.q).trim().slice(0, 100),
    year: year >= 2000 && year <= 2100 ? year : null,
    page: page > 0 ? Math.min(page, 10_000) : 1,
    perPage: (INVOICE_PAGE_SIZES as readonly number[]).includes(perPage) ? perPage : DEFAULT_PAGE_SIZE,
  };
}

export function invoiceListHref(p: InvoiceListParams) {
  const s = new URLSearchParams();
  if (p.q) s.set("q", p.q);
  if (p.year) s.set("annee", String(p.year));
  if (p.page > 1) s.set("page", String(p.page));
  if (p.perPage !== DEFAULT_PAGE_SIZE) s.set("par", String(p.perPage));
  const qs = s.toString();
  return qs ? `/admin/factures?${qs}` : "/admin/factures";
}
