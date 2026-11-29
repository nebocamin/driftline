import { getSetting, setSetting } from "./repository.ts";
import { DEFAULT_NETWORK_SETTINGS, type NetworkSettings } from "../domain/network.ts";

const KEY = "networkSettings";

export async function loadNetworkSettings(): Promise<NetworkSettings> {
  const raw = await getSetting(KEY);
  if (!raw) return { ...DEFAULT_NETWORK_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<NetworkSettings>;
    return {
      tcpEnabled: typeof parsed.tcpEnabled === "boolean" ? parsed.tcpEnabled : DEFAULT_NETWORK_SETTINGS.tcpEnabled,
      tcpHost: typeof parsed.tcpHost === "string" ? parsed.tcpHost : DEFAULT_NETWORK_SETTINGS.tcpHost,
      tcpPort: Number.isInteger(parsed.tcpPort) ? Number(parsed.tcpPort) : DEFAULT_NETWORK_SETTINGS.tcpPort,
      propagationNode: typeof parsed.propagationNode === "string" ? parsed.propagationNode : DEFAULT_NETWORK_SETTINGS.propagationNode,
    };
  } catch {
    return { ...DEFAULT_NETWORK_SETTINGS };
  }
}

export async function saveNetworkSettings(settings: NetworkSettings): Promise<void> {
  await setSetting(KEY, JSON.stringify(settings));
}
