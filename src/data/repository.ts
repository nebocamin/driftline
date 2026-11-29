import { createId } from "../domain/ids.ts";
import { getDatabase, initDatabase } from "./database.ts";
import type { Contact, Conversation, Identity, Message, MessageStatus } from "../domain/types.ts";
import type { ConversationInput } from "../domain/messages.ts";

interface IdentityRow {
  device_id: string;
  name: string;
  network_address: string | null;
  created_at: number;
}

interface ContactRow {
  id: string;
  name: string;
  address: string;
  created_at: number;
}

interface ConversationRow {
  id: string;
  contact_id: string;
  created_at: number;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  body: string;
  direction: "in" | "out";
  status: MessageStatus;
  created_at: number;
  read_at: number | null;
}

export async function getIdentity(): Promise<Identity | null> {
  await initDatabase();
  const row = await getDatabase().getFirstAsync<IdentityRow>("SELECT * FROM identity WHERE slot = 1");
  return row
    ? {
        deviceId: row.device_id,
        name: row.name,
        createdAt: row.created_at,
        networkAddress: row.network_address ?? undefined,
      }
    : null;
}

export async function saveIdentity(identity: Identity): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync(
    "INSERT OR REPLACE INTO identity (slot, device_id, name, network_address, created_at) VALUES (1, ?, ?, ?, ?)",
    identity.deviceId,
    identity.name,
    identity.networkAddress ?? null,
    identity.createdAt,
  );
}

export async function updateIdentityName(name: string): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync("UPDATE identity SET name = ? WHERE slot = 1", name);
}

export async function updateIdentityAddress(address: string): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync("UPDATE identity SET network_address = ? WHERE slot = 1", address);
}

export async function updateContactName(id: string, name: string): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync("UPDATE contacts SET name = ? WHERE id = ?", name, id);
}

export async function findContactByAddress(address: string): Promise<Contact | null> {
  await initDatabase();
  const row = await getDatabase().getFirstAsync<ContactRow>("SELECT * FROM contacts WHERE address = ?", address);
  return row ? toContact(row) : null;
}

export async function openContact(contact: Contact): Promise<Conversation> {
  await initDatabase();
  await getDatabase().runAsync(
    "INSERT OR IGNORE INTO contacts (id, name, address, created_at) VALUES (?, ?, ?, ?)",
    contact.id,
    contact.name,
    contact.address,
    contact.createdAt,
  );
  const existing = await getDatabase().getFirstAsync<ConversationRow>(
    "SELECT * FROM conversations WHERE contact_id = ?",
    contact.id,
  );
  if (existing) return toConversation(existing);
  const conversation: Conversation = { id: createId("conv"), contactId: contact.id, createdAt: Date.now() };
  await getDatabase().runAsync(
    "INSERT INTO conversations (id, contact_id, created_at) VALUES (?, ?, ?)",
    conversation.id,
    conversation.contactId,
    conversation.createdAt,
  );
  return conversation;
}

export async function listConversationInputs(): Promise<ConversationInput[]> {
  await initDatabase();
  const db = getDatabase();
  const [conversationRows, contactRows, messageRows] = await Promise.all([
    db.getAllAsync<ConversationRow>("SELECT * FROM conversations"),
    db.getAllAsync<ContactRow>("SELECT * FROM contacts"),
    db.getAllAsync<MessageRow>("SELECT * FROM messages ORDER BY created_at ASC"),
  ]);
  const contacts = new Map(contactRows.map((row) => [row.id, toContact(row)]));
  const messagesByConversation = new Map<string, Message[]>();
  for (const row of messageRows) {
    const list = messagesByConversation.get(row.conversation_id) ?? [];
    list.push(toMessage(row));
    messagesByConversation.set(row.conversation_id, list);
  }
  return conversationRows.flatMap((row) => {
    const contact = contacts.get(row.contact_id);
    if (!contact) return [];
    return [{ conversation: toConversation(row), contact, messages: messagesByConversation.get(row.id) ?? [] }];
  });
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  await initDatabase();
  const rows = await getDatabase().getAllAsync<MessageRow>(
    "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
    conversationId,
  );
  return rows.map(toMessage);
}

export async function appendMessage(message: Message): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync(
    "INSERT INTO messages (id, conversation_id, body, direction, status, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    message.id,
    message.conversationId,
    message.body,
    message.direction,
    message.status,
    message.createdAt,
    message.readAt,
  );
}

export async function setMessageStatus(id: string, status: MessageStatus): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync("UPDATE messages SET status = ? WHERE id = ?", status, id);
}

export async function getMessage(id: string): Promise<Message | null> {
  await initDatabase();
  const row = await getDatabase().getFirstAsync<MessageRow>("SELECT * FROM messages WHERE id = ?", id);
  return row ? toMessage(row) : null;
}

export async function markConversationRead(conversationId: string, now: number = Date.now()): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync(
    "UPDATE messages SET read_at = ? WHERE conversation_id = ? AND direction = 'in' AND read_at IS NULL",
    now,
    conversationId,
  );
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await initDatabase();
  const db = getDatabase();
  const conversation = await db.getFirstAsync<ConversationRow>("SELECT * FROM conversations WHERE id = ?", conversationId);
  if (!conversation) return;
  await db.execAsync("BEGIN");
  try {
    await db.runAsync("DELETE FROM messages WHERE conversation_id = ?", conversationId);
    await db.runAsync("DELETE FROM conversations WHERE id = ?", conversationId);
    await db.runAsync("DELETE FROM contacts WHERE id = ?", conversation.contact_id);
    await db.execAsync("COMMIT");
  } catch (error) {
    await db.execAsync("ROLLBACK");
    throw error;
  }
}

export async function getSetting(key: string): Promise<string | null> {
  await initDatabase();
  const row = await getDatabase().getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await initDatabase();
  await getDatabase().runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", key, value);
}

export async function eraseAllData(): Promise<void> {
  await initDatabase();
  const db = getDatabase();
  await db.execAsync(`
    DELETE FROM messages;
    DELETE FROM conversations;
    DELETE FROM contacts;
    DELETE FROM identity;
    DELETE FROM settings;
  `);
}

function toContact(row: ContactRow): Contact {
  return { id: row.id, name: row.name, address: row.address, createdAt: row.created_at };
}

function toConversation(row: ConversationRow): Conversation {
  return { id: row.id, contactId: row.contact_id, createdAt: row.created_at };
}

function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    body: row.body,
    direction: row.direction,
    status: row.status,
    createdAt: row.created_at,
    readAt: row.read_at,
  };
}
