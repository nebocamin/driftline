import type { NetworkSettings, NetworkState } from "../domain/network.ts";
import type { MessageStatus } from "../domain/types.ts";

export interface TransportTarget {
  conversationId: string;
  address: string;
  name: string;
}

export type TransportEvent =
  | { kind: "ready"; address: string }
  | { kind: "error"; message: string }
  | { kind: "status"; messageId: string; status: MessageStatus }
  | { kind: "network"; state: NetworkState; message: string }
  | { kind: "message"; conversationId?: string; address?: string; name?: string; body: string };

export interface MessageTransport {
  readonly name: string;
  readonly description: string;
  start(onEvent: (event: TransportEvent) => void | Promise<void>): Promise<void>;
  send(message: { id: string; body: string }, target: TransportTarget): Promise<void>;
  retry(message: { id: string; body: string }, target: TransportTarget): Promise<void>;
  stop(): Promise<void>;
  configureNetwork?(settings: NetworkSettings): Promise<void>;
  reset?(): Promise<void>;
}
