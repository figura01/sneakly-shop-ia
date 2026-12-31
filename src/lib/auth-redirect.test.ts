import assert from "node:assert/strict";
import { test } from "node:test";
import { safeRedirect } from "./auth-redirect";

test("safeRedirect : pages du site acceptées telles quelles", () => {
  for (const v of ["/compte", "/en/compte/profil?retour=panier", "/admin/commandes?q=a%20b&page=2", "/produit/pace-3?coloris=001#avis"]) {
    assert.equal(safeRedirect(v), v);
  }
});

test("safeRedirect : aucun autre domaine", () => {
  for (const v of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/\n/evil.test", "\t//evil.test", "/.//evil.test", "/x/..//evil.test", "javascript:alert(1)", "", null, ["/compte"]]) {
    assert.equal(safeRedirect(v), "/compte", JSON.stringify(v));
  }
});

test("safeRedirect : pas de retour vers la connexion", () => {
  for (const v of ["/connexion", "/en/inscription?x=1", "/x/../connexion"]) assert.equal(safeRedirect(v), "/compte");
});
