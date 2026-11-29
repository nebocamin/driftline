const test = require("node:test");
const assert = require("node:assert/strict");
const { validateDisplayName, createIdentity } = require("../.test-build/src/domain/identity.js");

test("display name rejects empty, long and multiline values", () => {
  assert.match(validateDisplayName("   "), /Enter a name/);
  assert.match(validateDisplayName("x".repeat(41)), /40 characters/);
  assert.match(validateDisplayName("Ada\nLovelace"), /single line/);
  assert.equal(validateDisplayName("  Ada  "), null);
});

test("identity is created locally with trimmed name", () => {
  const identity = createIdentity("  Ada  ", 1234);
  assert.equal(identity.name, "Ada");
  assert.equal(identity.createdAt, 1234);
  assert.match(identity.deviceId, /^dev_/);
});
