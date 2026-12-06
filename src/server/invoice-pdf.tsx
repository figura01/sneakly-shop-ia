import "server-only";
import { Circle, Document, G, Page, Path, Rect, renderToBuffer, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import {
  LOGO_DOT,
  LOGO_INK,
  LOGO_YELLOW,
  PASTILLE,
  S_OFFSET,
  S_PATH,
  S_SHADOW_OFFSET,
  SHOP_PATH,
  SNEAKLY_PATH,
  SPEED_LINE_HEIGHT,
  SPEED_LINES,
} from "@/components/brand/logo-paths";
import { formatPrice, type Currency } from "@/lib/catalog";
import { formatRate, VAT_EXEMPT_MENTION, type InvoiceData } from "@/lib/invoices";

// ---------------------------------------------------------------------------
// Facture PDF (@react-pdf/renderer), rendue à la demande depuis le contenu figé de la facture.
// Police Helvetica intégrée aux lecteurs PDF : pas de fichier de police à embarquer.
// ---------------------------------------------------------------------------

// Les espaces insécables fines de Intl (« 1 234,00 € ») n'existent pas dans Helvetica : espace simple
const clean = (s: string) => s.replace(/[  ]/g, " ");
const money = (cents: number, currency: Currency) => clean(formatPrice(cents, currency));
const date = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));

const INK = "#002F2F";
const MUTED = "#5A6B6A";
const LINE = "#DCE6E2";

const s = StyleSheet.create({
  page: { padding: 44, fontSize: 9.5, fontFamily: "Helvetica", color: INK },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold", textAlign: "right", marginBottom: 6 },
  muted: { color: MUTED },
  bold: { fontFamily: "Helvetica-Bold" },
  parties: { flexDirection: "row", gap: 24, marginBottom: 24 },
  party: { flex: 1, padding: 12, backgroundColor: "#F3F7F6", borderRadius: 4, gap: 2 },
  label: { fontSize: 8, color: MUTED, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 4 },
  th: { flexDirection: "row", borderBottomWidth: 1.5, borderBottomColor: INK, paddingBottom: 5, fontFamily: "Helvetica-Bold" },
  tr: { flexDirection: "row", borderBottomWidth: 0.75, borderBottomColor: LINE, paddingVertical: 7 },
  cDesc: { flex: 1 },
  cQty: { width: 40, textAlign: "right" },
  cUnit: { width: 80, textAlign: "right" },
  cTotal: { width: 80, textAlign: "right" },
  totals: { alignSelf: "flex-end", width: 240, marginTop: 14 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  grand: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1.5, borderTopColor: INK, marginTop: 4, paddingTop: 6, fontSize: 12, fontFamily: "Helvetica-Bold" },
  footer: { position: "absolute", left: 44, right: 44, bottom: 30, fontSize: 7.5, color: MUTED, textAlign: "center", borderTopWidth: 0.75, borderTopColor: LINE, paddingTop: 8 },
});

// Logo complet (texte foncé), mêmes tracés que le site : src/components/brand/logo-paths.ts
function InvoiceLogo() {
  return (
    <Svg viewBox="0 0 525 160" style={{ width: 164, height: 50 }}>
      <Circle cx={PASTILLE.cx} cy={PASTILLE.cy} r={PASTILLE.r} fill={LOGO_YELLOW} />
      <G transform={`translate(${S_SHADOW_OFFSET.x} ${S_SHADOW_OFFSET.y})`}>
        <Path d={S_PATH} fill={LOGO_INK} />
      </G>
      <G transform={`translate(${S_OFFSET.x} ${S_OFFSET.y})`}>
        <Path d={S_PATH} fill="#FFFFFF" />
      </G>
      {SPEED_LINES.map((l) => (
        <Rect key={l.y} x={l.x} y={l.y} width={l.width} height={SPEED_LINE_HEIGHT} rx={SPEED_LINE_HEIGHT / 2} fill="#FFFFFF" />
      ))}
      <Path d={SNEAKLY_PATH} fill={LOGO_INK} />
      <Path d={SHOP_PATH} fill={LOGO_INK} />
      <Circle cx={LOGO_DOT.cx} cy={LOGO_DOT.cy} r={LOGO_DOT.r} fill={LOGO_YELLOW} />
    </Svg>
  );
}

function InvoiceDocument({ number, issuedAt, d }: { number: string; issuedAt: string; d: InvoiceData }) {
  const cur = d.order.currency;
  const seller = d.seller;
  const legal = [
    `${seller.legalName}, ${seller.legalForm}${seller.shareCapital ? ` au capital de ${seller.shareCapital}` : ""}`,
    `SIRET ${seller.siret}`,
    seller.rcs,
    seller.vatNumber ? `TVA intracommunautaire ${seller.vatNumber}` : null,
  ].filter(Boolean);

  return (
    <Document title={`Facture ${number}`} author={seller.legalName} creator="Sneakly">
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <InvoiceLogo />
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.title}>Facture</Text>
            <Text style={{ textAlign: "right" }}>N° {number}</Text>
            <Text style={[s.muted, { textAlign: "right" }]}>Émise le {date(issuedAt)}</Text>
            <Text style={[s.muted, { textAlign: "right" }]}>Commande {d.order.number} du {date(d.order.paidAt)}</Text>
          </View>
        </View>

        <View style={s.parties}>
          <View style={s.party}>
            <Text style={s.label}>Vendeur</Text>
            <Text style={s.bold}>{seller.legalName}</Text>
            {seller.address.split("\n").map((l, i) => (
              <Text key={i}>{l}</Text>
            ))}
            <Text style={s.muted}>{seller.email}</Text>
            {seller.phone && <Text style={s.muted}>{seller.phone}</Text>}
          </View>
          <View style={s.party}>
            <Text style={s.label}>Client</Text>
            <Text style={s.bold}>{d.buyer.name ?? "Client"}</Text>
            {d.buyer.address.map((l, i) => (
              <Text key={i}>{l}</Text>
            ))}
            {d.buyer.email && <Text style={s.muted}>{d.buyer.email}</Text>}
          </View>
        </View>

        <View style={s.th}>
          <Text style={s.cDesc}>Désignation</Text>
          <Text style={s.cQty}>Qté</Text>
          <Text style={s.cUnit}>Prix unit. TTC</Text>
          <Text style={s.cTotal}>Total TTC</Text>
        </View>
        {d.lines.map((l, i) => (
          <View key={i} style={s.tr} wrap={false}>
            <View style={s.cDesc}>
              <Text style={s.bold}>{l.description}</Text>
              <Text style={s.muted}>
                {l.detail} · {l.sku}
              </Text>
            </View>
            <Text style={s.cQty}>{l.quantity}</Text>
            <Text style={s.cUnit}>{money(l.unitCents, cur)}</Text>
            <Text style={s.cTotal}>{money(l.totalCents, cur)}</Text>
          </View>
        ))}
        <View style={s.tr}>
          <Text style={s.cDesc}>Livraison</Text>
          <Text style={s.cQty}>1</Text>
          <Text style={s.cUnit}>{d.shippingCents === 0 ? "Offerte" : money(d.shippingCents, cur)}</Text>
          <Text style={s.cTotal}>{money(d.shippingCents, cur)}</Text>
        </View>

        <View style={s.totals}>
          {d.vat.mode === "STANDARD" ? (
            <>
              <View style={s.totalRow}>
                <Text>Total HT</Text>
                <Text>{money(d.vat.baseCents, cur)}</Text>
              </View>
              <View style={s.totalRow}>
                <Text>TVA {formatRate(d.vat.rateBps)}</Text>
                <Text>{money(d.vat.vatCents, cur)}</Text>
              </View>
            </>
          ) : null}
          <View style={s.grand}>
            <Text>Total TTC</Text>
            <Text>{money(d.totalCents, cur)}</Text>
          </View>
          <Text style={[s.muted, { marginTop: 6, textAlign: "right" }]}>Payée par carte le {date(d.order.paidAt)}</Text>
          {d.vat.mode === "EXEMPT" && <Text style={[s.muted, { textAlign: "right" }]}>{VAT_EXEMPT_MENTION}</Text>}
        </View>

        {d.note && <Text style={[s.muted, { marginTop: 28 }]}>{d.note}</Text>}

        <Text style={s.footer} fixed>
          {legal.join(" · ")}
          {"\n"}
          Pas d&apos;escompte pour paiement anticipé. Facture acquittée.
        </Text>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(invoice: { number: string; issuedAt: Date; data: unknown }) {
  return renderToBuffer(<InvoiceDocument number={invoice.number} issuedAt={invoice.issuedAt.toISOString()} d={invoice.data as InvoiceData} />);
}

/** Réponse HTTP d'une facture PDF (affichée dans le navigateur, nom de fichier = numéro). */
export async function invoiceResponse(invoice: { number: string; issuedAt: Date; data: unknown }, download = false) {
  const pdf = await renderInvoicePdf(invoice);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="facture-${invoice.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
