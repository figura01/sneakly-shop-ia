import assert from "node:assert/strict";
import { test } from "node:test";
import { csvText } from "./csv";

test("csvText : les formules deviennent du texte", () => {
  assert.equal(csvText('=HYPERLINK("http://x";"y")'), `"'=HYPERLINK(""http://x"";""y"")"`);
  for (const v of ["+1", "-1", "@SUM(A1)", " =1+1", "\t=1"]) assert.ok(csvText(v).startsWith("'"), v);
});

test("csvText : texte ordinaire inchangé, séparateur protégé", () => {
  assert.equal(csvText("Zoé Le-Goff"), "Zoé Le-Goff");
  assert.equal(csvText("Dupont ; fils"), '"Dupont ; fils"');
});
