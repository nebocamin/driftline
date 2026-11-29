import { normalizeAddress, validateAddress } from "./contacts.ts";

export interface ContactQr {
  address: string;
  name?: string;
}

const DRIFTLINE_PREFIX = "driftline:contact?";
const ADDRESS_PREFIXES = ["driftline:", "lxmf:", "rns://"];

export function encodeContactQr(address: string): string {
  return normalizeAddress(address);
}

export function parseContactQr(value: string): ContactQr | null {
  const raw = value.trim();
  if (!raw) return null;

  if (raw.toLowerCase().startsWith(DRIFTLINE_PREFIX)) {
    const params = parseQuery(raw.slice(DRIFTLINE_PREFIX.length));
    const address = params.address;
    if (!address || validateAddress(address) !== null) return null;
    const name = params.name?.trim().slice(0, 40) || undefined;
    return name ? { address: normalizeAddress(address), name } : { address: normalizeAddress(address) };
  }

  let address = raw;
  const lower = raw.toLowerCase();
  for (const prefix of ADDRESS_PREFIXES) {
    if (lower.startsWith(prefix)) {
      address = raw.slice(prefix.length);
      break;
    }
  }
  if (validateAddress(address) !== null) return null;
  return { address: normalizeAddress(address) };
}

function parseQuery(query: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const part of query.split("&")) {
    if (!part) continue;
    const separator = part.indexOf("=");
    const key = separator >= 0 ? part.slice(0, separator) : part;
    const value = separator >= 0 ? part.slice(separator + 1) : "";
    try {
      params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, " "));
    } catch {
      return {};
    }
  }
  return params;
}
