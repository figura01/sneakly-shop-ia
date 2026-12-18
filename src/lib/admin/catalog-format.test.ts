import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type CatalogProduct, catalogToCsv, catalogToXml, parseCatalog, parseCatalogCsv, parseCsvRows } from "./catalog-format";

// Tests de lecture / écriture des fichiers d'import-export (sans base) : npm test

const product: CatalogProduct = {
  slug: "pace-3",
  name: "Pace 3",
  nameEn: null,
  description: 'Légère ; "rapide"\nsur route.',
  descriptionEn: "Light and fast.",
  type: "SHOES",
  sizeSystem: "SHOE_EU",
  activity: "RUNNING",
  gender: "UNISEX",
  terrain: "ROAD",
  cushion: null,
  dropMm: 8,
  weightGrams: null,
  badge: "Nouveau",
  bestSeller: true,
  published: true,
  releasedAt: new Date("2026-03-01T10:00:00Z"),
  prices: [
    { currency: "EUR", amountCents: 14990, compareAtCents: 17900 },
    { currency: "USD", amountCents: 16000, compareAtCents: null },
  ],
  colorways: [
    {
      code: "001",
      name: "Brume / Pétrole",
      nameEn: "Mist / Petrol",
      upperColor: "#DCE6E2",
      logoColor: "#046380",
      images: ["sneakly/products/pace-3-001-1", "sneakly/products/pace-3-001-2"],
      variants: [
        { size: "42", sku: "SNK-PACE3-001-42", stock: 5 },
        { size: "42.5", sku: "SNK-PACE3-001-425", stock: 0 },
      ],
    },
  ],
};

function expectRoundTrip(name: string, text: string) {
  const parsed = parseCatalog(name, text);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.products.length, 1);
  const p = parsed.products[0];
  assert.equal(p.slug, "pace-3");
  assert.equal(p.description, product.description);
  assert.equal(p.nameEn, null);
  assert.equal(p.cushion, null);
  assert.equal(p.dropMm, 8);
  assert.equal(p.bestSeller, true);
  assert.equal(p.releasedAt?.toISOString().slice(0, 10), "2026-03-01");
  assert.deepEqual(p.prices.EUR, { amountCents: 14990, compareAtCents: 17900 });
  assert.deepEqual(p.prices.USD, { amountCents: 16000, compareAtCents: null });
  assert.equal(p.colorways.length, 1);
  assert.deepEqual(p.colorways[0].images, product.colorways[0].images);
  assert.deepEqual(
    p.colorways[0].variants.map((v) => [v.size, v.sku, v.stock]),
    [
      ["42", "SNK-PACE3-001-42", 5],
      ["42.5", "SNK-PACE3-001-425", 0],
    ],
  );
  assert.equal(parsed.rows, 2);
}

describe("catalogue CSV", () => {
  it("relit ce qu'il exporte", () => expectRoundTrip("catalogue.csv", catalogToCsv([product])));

  it("découpe guillemets, séparateurs et retours à la ligne dans une cellule", () => {
    assert.deepEqual(parseCsvRows('a;b\r\n"x;1";"dit ""oui""\nfin"\n'), [
      ["a", "b"],
      ["x;1", 'dit "oui"\nfin'],
    ]);
    assert.deepEqual(parseCsvRows("a,b\n1,2"), [
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("une colonne absente laisse le champ inchangé, une cellule vide efface un champ facultatif", () => {
    const { products, errors } = parseCatalogCsv("slug;badge;taille;coloris_code;stock\npace-3;;43;001;7\n");
    assert.deepEqual(errors, []);
    const p = products[0];
    assert.equal(p.name, undefined);
    assert.equal(p.badge, null);
    assert.deepEqual(p.colorways[0].variants, [{ where: "ligne 2", size: "43", sku: undefined, stock: 7 }]);
  });

  it("signale les valeurs différentes d'un même produit et les doublons", () => {
    const { errors } = parseCatalogCsv(
      ["slug;nom;coloris_code;taille", "pace-3;Pace 3;001;42", "pace-3;Pace 4;001;43", "pace-3;;001;42"].join("\n"),
    );
    assert.deepEqual(
      errors.map((e) => e.where),
      ["ligne 3", "ligne 4"],
    );
  });

  it("refuse les valeurs invalides", () => {
    const { errors } = parseCatalogCsv("slug;type;prix_eur;coloris_code;couleur_tige;taille;stock\npace-3;BOOTS;12,345;001;rouge;42;-2\n");
    assert.equal(errors.length, 4);
  });
});

describe("catalogue XML", () => {
  it("relit ce qu'il exporte", () => expectRoundTrip("catalogue.xml", catalogToXml([product])));

  it("signale un XML mal formé avec sa ligne", () => {
    const { errors } = parseCatalog("x.xml", "<catalogue>\n<produit slug='a'>\n</catalogue>");
    assert.equal(errors.length, 1);
    assert.match(errors[0].where, /^ligne \d+$/);
  });

  it("met à jour le stock d'une taille avec un fichier minimal", () => {
    const { products, errors } = parseCatalog(
      "stock.xml",
      `<catalogue><produit slug="pace-3"><coloris code="001"><taille valeur="42" stock="3"/></coloris></produit></catalogue>`,
    );
    assert.deepEqual(errors, []);
    assert.equal(products[0].name, undefined);
    assert.deepEqual(products[0].prices, {});
    assert.equal(products[0].colorways[0].images, undefined);
    assert.equal(products[0].colorways[0].variants[0].stock, 3);
  });
});
