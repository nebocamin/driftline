import { NativeModule, requireNativeModule } from "expo";

export type RnsStatus = "sent" | "delivered" | "failed";

export type RnsNetworkState = "off" | "connecting" | "connected" | "error";

export interface RnsNetworkConfig {
  tcpEnabled: boolean;
  tcpHost: string;
  tcpPort: number;
  propagationNode: string;
}

export type RnsEvent =
  | { kind: "status"; id: string; status: RnsStatus }
  | { kind: "message"; address: string; body: string; name: string; remoteId: string }
  | { kind: "network"; state: RnsNetworkState; message: string }
  | { kind: "error"; message: string };

declare class DriftlineRnsModule extends NativeModule<{}> {
  start(storagePath: string, displayName: string): Promise<string>;
  address(): Promise<string>;
  send(messageId: string, body: string, address: string, senderName: string): Promise<void>;
  configureNetwork(config: RnsNetworkConfig): Promise<void>;
  drainEvents(): Promise<RnsEvent[]>;
  stop(): Promise<void>;
  reset(): Promise<void>;
}

export default requireNativeModule<DriftlineRnsModule>("DriftlineRns");
