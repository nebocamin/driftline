export interface NetworkSettings {
  tcpEnabled: boolean;
  tcpHost: string;
  tcpPort: number;
  propagationNode: string;
}

export type NetworkField = "tcpHost" | "tcpPort" | "propagationNode";

export type NetworkState = "off" | "connecting" | "connected" | "error";

export interface NetworkStatus {
  state: NetworkState;
  message: string;
}

export const DEFAULT_NETWORK_SETTINGS: NetworkSettings = {
  tcpEnabled: false,
  tcpHost: "rns.reticulum.world",
  tcpPort: 6666,
  propagationNode: "558ebea46f877e966df2a970b071b89e",
};

export function normalizePropagationNode(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, "")
    .replace(/^lxmf:/i, "")
    .replace(/^rns:\/\//i, "")
    .toLowerCase();
}

export function validateNetworkSettings(settings: NetworkSettings): Partial<Record<NetworkField, string | null>> {
  const errors: Partial<Record<NetworkField, string | null>> = {};
  const host = settings.tcpHost.trim();
  if (settings.tcpEnabled && !host) {
    errors.tcpHost = "Enter the hub address.";
  } else if (host && !/^[A-Za-z0-9.-]+$/.test(host)) {
    errors.tcpHost = "Use a host name or IPv4 address.";
  }

  if (settings.tcpEnabled && !Number.isInteger(settings.tcpPort)) {
    errors.tcpPort = "Enter a port number.";
  } else if (settings.tcpPort < 1 || settings.tcpPort > 65535) {
    errors.tcpPort = "Use a port between 1 and 65535.";
  }

  const node = normalizePropagationNode(settings.propagationNode);
  if (node && !/^[0-9a-f]{32}$/.test(node)) {
    errors.propagationNode = "Use the 32-character node address.";
  }
  return errors;
}

export function normalizedNetworkSettings(settings: NetworkSettings): NetworkSettings {
  return {
    tcpEnabled: settings.tcpEnabled,
    tcpHost: settings.tcpHost.trim(),
    tcpPort: settings.tcpPort,
    propagationNode: normalizePropagationNode(settings.propagationNode),
  };
}
