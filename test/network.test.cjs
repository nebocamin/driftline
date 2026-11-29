const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_NETWORK_SETTINGS, normalizePropagationNode, normalizedNetworkSettings, validateNetworkSettings } = require("../.test-build/src/domain/network.js");

test("network defaults use a public hub and propagation node", () => {
  assert.equal(DEFAULT_NETWORK_SETTINGS.tcpEnabled, false);
  assert.equal(DEFAULT_NETWORK_SETTINGS.tcpHost, "rns.reticulum.world");
  assert.equal(DEFAULT_NETWORK_SETTINGS.tcpPort, 6666);
  assert.equal(DEFAULT_NETWORK_SETTINGS.propagationNode, "558ebea46f877e966df2a970b071b89e");
  assert.deepEqual(validateNetworkSettings(DEFAULT_NETWORK_SETTINGS), {});
});

test("network validation checks host, port and propagation node", () => {
  const errors = validateNetworkSettings({ tcpEnabled: true, tcpHost: " ", tcpPort: 70000, propagationNode: "xyz" });
  assert.match(errors.tcpHost, /hub address/);
  assert.match(errors.tcpPort, /1 and 65535/);
  assert.match(errors.propagationNode, /32-character/);
});

test("network settings normalize node address and trim host", () => {
  assert.equal(normalizePropagationNode(" LXMF:558EBEA46F877E966DF2A970B071B89E "), "558ebea46f877e966df2a970b071b89e");
  const normalized = normalizedNetworkSettings({ tcpEnabled: true, tcpHost: " hub.test ", tcpPort: 4242, propagationNode: "lxmf:558ebea46f877e966df2a970b071b89e" });
  assert.deepEqual(normalized, { tcpEnabled: true, tcpHost: "hub.test", tcpPort: 4242, propagationNode: "558ebea46f877e966df2a970b071b89e" });
});
