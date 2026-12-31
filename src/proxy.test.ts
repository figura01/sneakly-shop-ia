import assert from "node:assert/strict";
import { test } from "node:test";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config } from "./proxy";

const matches = (url: string) => unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });

test("proxy : les liens de suivi (jeton avec un point) passent par le système de langues", () => {
  for (const url of ["/suivi/cmabc.AbC-_1", "/suivi/cmabc.AbC-_1/facture", "/en/suivi/cmabc.AbC-_1", "/running", "/"]) assert.equal(matches(url), true, url);
});

test("proxy : API et fichiers statiques exclus", () => {
  for (const url of ["/api/panier", "/_next/static/a.js", "/favicon.ico", "/brand/logo.svg", "/sitemap.xml"]) assert.equal(matches(url), false, url);
});
