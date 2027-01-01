import assert from "node:assert/strict";
import { test } from "node:test";
import { clientIp } from "./client-ip";

test("clientIp : dernière adresse de l'en-tête, celle ajoutée par le proxy", () => {
  assert.equal(clientIp("203.0.113.7"), "203.0.113.7");
  assert.equal(clientIp("1.1.1.1, 203.0.113.7"), "203.0.113.7");
  assert.equal(clientIp("::ffff:203.0.113.7"), "203.0.113.7");
});

test("clientIp : IPv6 ramenée à son réseau /64", () => {
  assert.equal(clientIp("2001:db8:1:2:aaaa::1"), "2001:db8:1:2::/64");
  assert.equal(clientIp("2001:db8:1:2:bbbb:cccc:dddd:eeee"), "2001:db8:1:2::/64");
  assert.equal(clientIp("2001:db8::1"), "2001:db8:0:0::/64");
});

test("clientIp : absente ou invalide", () => {
  for (const v of [null, "", "inconnu", "203.0.113.7, "]) assert.equal(clientIp(v), null);
});
