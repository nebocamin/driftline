export type MessageStatus = "sending" | "sent" | "delivered" | "failed";

export interface Identity {
  deviceId: string;
  name: string;
  createdAt: number;
  networkAddress?: string;
}

export interface Contact {
  id: string;
  name: string;
  address: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  contactId: string;
  createdAt: number;
}

export interface Message {
  id: string;
  conversationId: string;
  body: string;
  direction: "in" | "out";
  status: MessageStatus;
  createdAt: number;
  readAt: number | null;
}

export interface ConversationSummary {
  conversation: Conversation;
  contact: Contact;
  lastMessage: Message | null;
  unreadCount: number;
}
