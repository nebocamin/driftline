const test = require("node:test");
const assert = require("node:assert/strict");
const {
  canTransition,
  nextStatus,
  createMessage,
  statusLabel,
  summarizeConversations,
  filterConversations,
  formatListTime,
} = require("../.test-build/src/domain/messages.js");

const conversation = (id, createdAt = 0) => ({ id, contactId: `c_${id}`, createdAt });
const contact = (id, name) => ({ id: `c_${id}`, name, address: "a".repeat(32), createdAt: 0 });
const message = (id, conversationId, body, direction, createdAt, readAt = null) => ({
  id,
  conversationId,
  body,
  direction,
  status: direction === "in" ? "delivered" : "sending",
  createdAt,
  readAt,
});

test("delivery states only move forward", () => {
  assert.equal(canTransition("sending", "sent"), true);
  assert.equal(canTransition("sent", "delivered"), true);
  assert.equal(canTransition("delivered", "sent"), false);
  assert.equal(nextStatus("delivered", "sending"), "delivered");
  assert.equal(nextStatus("failed", "sending"), "sending");
});

test("outgoing messages start as sending and are trimmed", () => {
  const created = createMessage("conv_1", "  Hello there  ", "out", 500);
  assert.equal(created.body, "Hello there");
  assert.equal(created.status, "sending");
  assert.equal(created.readAt, null);
  assert.equal(statusLabel("failed"), "Not sent — tap to retry");
});

test("conversation summaries order by last message and count unread", () => {
  const summaries = summarizeConversations([
    { conversation: conversation("old"), contact: contact("old", "Robin"), messages: [message("m1", "old", "Hi", "in", 100)] },
    {
      conversation: conversation("new"),
      contact: contact("new", "Sam"),
      messages: [
        message("m2", "new", "Hello", "out", 50),
        message("m3", "new", "Hey", "in", 200),
        message("m4", "new", "Read", "in", 210, 220),
      ],
    },
  ]);
  assert.deepEqual(summaries.map((item) => item.conversation.id), ["new", "old"]);
  assert.equal(summaries[0].lastMessage.body, "Read");
  assert.equal(summaries[0].unreadCount, 1);
  assert.equal(summaries[1].unreadCount, 1);
});

test("search matches names, addresses and message text", () => {
  const summaries = summarizeConversations([
    { conversation: conversation("a"), contact: contact("a", "Robin"), messages: [message("m1", "a", "See you soon", "out", 1)] },
  ]);
  assert.equal(filterConversations(summaries, "robin").length, 1);
  assert.equal(filterConversations(summaries, "SOON").length, 1);
  assert.equal(filterConversations(summaries, "aaa").length, 1);
  assert.equal(filterConversations(summaries, "nobody").length, 0);
  assert.equal(filterConversations(summaries, "  ").length, 1);
});

test("list timestamps use plain language for recent days", () => {
  const now = new Date(2026, 0, 10, 12, 0).getTime();
  assert.equal(formatListTime(new Date(2026, 0, 9, 9, 0).getTime(), now), "Yesterday");
  assert.equal(formatListTime(new Date(2026, 0, 5, 9, 0).getTime(), now), "Mon");
  assert.equal(formatListTime(new Date(2025, 11, 1, 9, 0).getTime(), now), "Dec 1");
});
