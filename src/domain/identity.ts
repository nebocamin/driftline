import { createId } from "./ids.ts";
import type { Identity } from "./types.ts";

export function validateDisplayName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter a name so people know who is writing.";
  if (name.length > 40) return "Keep the name under 40 characters.";
  if (/[\r\n]/.test(name)) return "Use a single line for the name.";
  return null;
}

export function createIdentity(name: string, now: number = Date.now()): Identity {
  return {
    deviceId: createId("dev"),
    name: name.trim(),
    createdAt: now,
  };
}
