const test = require("node:test");
const assert = require("node:assert/strict");
const { encodeContactQr, parseContactQr } = require("../.test-build/src/domain/qr.js");

test("contact QR contains the full LXMF address", () => {
  const address = "a".repeat(32);
  const payload = encodeContactQr(` RNS://${address.toUpperCase()} `);
  assert.equal(payload, address);
  assert.deepEqual(parseContactQr(payload), { address });
});

test("contact QR accepts plain, lxmf and driftline prefixed addresses", () => {
  const address = "b".repeat(64);
  assert.deepEqual(parseContactQr(address), { address });
  assert.deepEqual(parseContactQr(`lxmf:${address.toUpperCase()}`), { address });
  assert.deepEqual(parseContactQr(`driftline:${address}`), { address });
});

test("legacy contact QR still provides the name", () => {
  const payload = "driftline:contact?address=cccccccccccccccccccccccccccccccc&name=Robin";
  assert.deepEqual(parseContactQr(payload), { address: "c".repeat(32), name: "Robin" });
});

test("contact QR rejects invalid or unrelated content", () => {
  assert.equal(parseContactQr(""), null);
  assert.equal(parseContactQr("hello world"), null);
  assert.equal(parseContactQr("driftline:contact?address=xyz"), null);
  assert.equal(parseContactQr("https://example.com"), null);
});
