import { createId } from "./ids.ts";
import type { Conversation, Contact, Message, MessageStatus, ConversationSummary } from "./types.ts";

const transitions: Record<MessageStatus, MessageStatus[]> = {
  sending: ["sent", "failed"],
  sent: ["delivered", "failed"],
  delivered: [],
  failed: ["sending"],
};

export function canTransition(from: MessageStatus, to: MessageStatus): boolean {
  return transitions[from].includes(to);
}

export function nextStatus(from: MessageStatus, to: MessageStatus): MessageStatus {
  return canTransition(from, to) ? to : from;
}

export function createMessage(
  conversationId: string,
  body: string,
  direction: "in" | "out",
  now: number = Date.now(),
): Message {
  return {
    id: createId("msg"),
    conversationId,
    body: body.trim(),
    direction,
    status: direction === "in" ? "delivered" : "sending",
    createdAt: now,
    readAt: null,
  };
}

export function statusLabel(status: MessageStatus): string {
  switch (status) {
    case "sending":
      return "Sending…";
    case "sent":
      return "Sent";
    case "delivered":
      return "Delivered";
    case "failed":
      return "Not sent — tap to retry";
  }
}

export interface ConversationInput {
  conversation: Conversation;
  contact: Contact;
  messages: Message[];
}

export function summarizeConversations(inputs: ConversationInput[]): ConversationSummary[] {
  return inputs
    .map(({ conversation, contact, messages }) => {
      const ordered = [...messages].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
      const lastMessage = ordered.at(-1) ?? null;
      const unreadCount = ordered.filter((message) => message.direction === "in" && message.readAt === null).length;
      return { conversation, contact, lastMessage, unreadCount };
    })
    .sort((a, b) => (b.lastMessage?.createdAt ?? b.conversation.createdAt) - (a.lastMessage?.createdAt ?? a.conversation.createdAt));
}

export function filterConversations(summaries: ConversationSummary[], query: string): ConversationSummary[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return summaries;
  return summaries.filter(({ contact, lastMessage }) =>
    [contact.name, contact.address, lastMessage?.body ?? ""].some((value) => value.toLowerCase().includes(needle)),
  );
}

export function formatClock(timestamp: number): string {
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(timestamp);
}

export function formatListTime(timestamp: number, now: number = Date.now()): string {
  const day = new Date(timestamp);
  const today = new Date(now);
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOfDay(today) - startOfDay(day)) / 86_400_000);
  if (days === 0) return formatClock(timestamp);
  if (days === 1) return "Yesterday";
  if (days < 7) return new Intl.DateTimeFormat("en", { weekday: "short" }).format(timestamp);
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(timestamp);
}
