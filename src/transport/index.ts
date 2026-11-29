import type { Identity } from "../domain/types.ts";
import { RnsTransport } from "./rnsTransport.ts";
import type { MessageTransport } from "./types.ts";

export function createTransport(identity: Identity | null): MessageTransport {
  return new RnsTransport(identity);
}
