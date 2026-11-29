import { createId } from "./ids.ts";
import type { Contact } from "./types.ts";

export function normalizeAddress(value: string): string {
  return value.trim().replace(/\s+/g, "").replace(/^rns:\/\//i, "").toLowerCase();
}

export function validateAddress(value: string): string | null {
  const address = normalizeAddress(value);
  if (!address) return "Enter the address your friend shared with you.";
  if (!/^[0-9a-f]+$/.test(address)) return "An address uses only 0-9 and a-f.";
  if (address.length !== 32 && address.length !== 64) {
    return "That address looks incomplete. Check it with your friend.";
  }
  return null;
}

export function validateContactName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Give this person a name for your list.";
  if (name.length > 40) return "Keep the name under 40 characters.";
  return null;
}

export function createContact(name: string, address: string, now: number = Date.now()): Contact {
  return {
    id: createId("contact"),
    name: name.trim(),
    address: normalizeAddress(address),
    createdAt: now,
  };
}

export function shortAddress(address: string): string {
  return address.length > 14 ? `${address.slice(0, 8)}…${address.slice(-4)}` : address;
}
