import assert from "node:assert/strict";
import { test } from "node:test";
import { photoAlt } from "./catalog";

test("photoAlt : nom et coloris, dans la langue du site", () => {
  assert.equal(photoAlt("fr", "Pace 3", "Rouge"), "Pace 3, coloris Rouge");
  assert.equal(photoAlt("en", "Pace 3", "Red"), "Pace 3 in Red");
});

test("photoAlt : numéro de vue selon le rang de la photo", () => {
  assert.equal(photoAlt("fr", "Pace 3", "Rouge", 0), "Pace 3, coloris Rouge");
  assert.equal(photoAlt("fr", "Pace 3", "Rouge", 1), "Pace 3, coloris Rouge, vue 2");
  assert.equal(photoAlt("en", "Pace 3", "Red", 2), "Pace 3 in Red, view 3");
});
