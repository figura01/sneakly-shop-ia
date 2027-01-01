import assert from "node:assert/strict";
import { test } from "node:test";
import { addCheckoutToken, readCheckoutTokens } from "./checkout-tokens";

const id = (n: number) => `cmabcdefghijklmnopqrstu${n}`;

test("cookie de commande : relu avec la bonne clé seulement", () => {
  const cookie = addCheckoutToken(undefined, id(1), "cle");
  assert.deepEqual(readCheckoutTokens(cookie, "cle"), [id(1)]);
  assert.deepEqual(readCheckoutTokens(cookie, "autre"), []);
});

test("cookie de commande : id remplacé, signature absente ou cookie illisible refusés", () => {
  const signature = addCheckoutToken(undefined, id(1), "cle").split(".")[1];
  for (const v of [`${id(2)}.${signature}`, id(1), `${id(1)}.`, `${id(1)}.${signature}.x`, "~~", "", undefined]) {
    assert.deepEqual(readCheckoutTokens(v, "cle"), [], String(v));
  }
});

test("cookie de commande : cinq au plus, sans doublon, la plus récente d'abord", () => {
  let cookie: string | undefined;
  for (const n of [1, 2, 3, 4, 5, 6, 3]) cookie = addCheckoutToken(cookie, id(n), "cle");
  assert.deepEqual(readCheckoutTokens(cookie, "cle"), [3, 6, 5, 4, 2].map(id));
});
