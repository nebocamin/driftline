const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeAddress, validateAddress, validateContactName, createContact, shortAddress } = require("../.test-build/src/domain/contacts.js");

test("addresses are normalized before storage", () => {
  assert.equal(normalizeAddress(" RNS://AB CD 1234 "), "abcd1234");
});

test("address validation accepts 32 and 64 hex characters only", () => {
  assert.equal(validateAddress("a".repeat(32)), null);
  assert.equal(validateAddress("f".repeat(64)), null);
  assert.match(validateAddress(""), /Enter the address/);
  assert.match(validateAddress("xyz".repeat(11)), /0-9 and a-f/);
  assert.match(validateAddress("a".repeat(31)), /incomplete/);
});

test("contact names are bounded and contacts keep normalized addresses", () => {
  assert.match(validateContactName(" "), /Give this person/);
  assert.match(validateContactName("a".repeat(41)), /40 characters/);
  const contact = createContact(" Robin ", " A".repeat(32), 99);
  assert.equal(contact.name, "Robin");
  assert.equal(contact.address, "a".repeat(32));
  assert.equal(contact.createdAt, 99);
  assert.equal(shortAddress("a".repeat(32)), "aaaaaaaa…aaaa");
});
