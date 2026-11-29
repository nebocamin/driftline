import Rns, { type RnsEvent } from "../../modules/driftline-rns";
import { DEFAULT_NETWORK_SETTINGS, type NetworkSettings } from "../domain/network.ts";
import type { Identity } from "../domain/types.ts";
import type { MessageTransport, TransportEvent, TransportTarget } from "./types.ts";

type EventHandler = (event: TransportEvent) => void | Promise<void>;

export class RnsTransport implements MessageTransport {
  readonly name = "Reticulum Wi-Fi";
  readonly description = "Messages travel directly between devices on the same Wi-Fi network.";

  private onEvent: EventHandler | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private started = false;
  private networkSettings: NetworkSettings = { ...DEFAULT_NETWORK_SETTINGS };

  constructor(private identity: Identity | null) {}

  async start(onEvent: EventHandler): Promise<void> {
    this.onEvent = onEvent;
    const address = await Rns.start("", this.identity?.name ?? "Driftline");
    this.started = true;
    await Rns.configureNetwork(this.networkSettings);
    await this.emit({ kind: "ready", address });
    this.timer = setInterval(() => this.poll(), 500);
  }

  async send(message: { id: string; body: string }, target: TransportTarget): Promise<void> {
    await Rns.send(message.id, message.body, target.address, this.identity?.name ?? "Driftline");
  }

  async retry(message: { id: string; body: string }, target: TransportTarget): Promise<void> {
    await Rns.send(message.id, message.body, target.address, this.identity?.name ?? "Driftline");
  }

  async configureNetwork(settings: NetworkSettings): Promise<void> {
    this.networkSettings = settings;
    if (this.started) await Rns.configureNetwork(settings);
  }

  async stop(): Promise<void> {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.onEvent = null;
    this.started = false;
    await Rns.stop();
  }

  async reset(): Promise<void> {
    await Rns.reset();
  }

  private poll(): void {
    this.queue = this.queue
      .then(async () => {
        if (!this.onEvent) return;
        const events = await Rns.drainEvents();
        for (const event of events) {
          const translated = this.translate(event);
          if (translated) await this.emit(translated);
        }
      })
      .catch(() => undefined);
  }

  private translate(event: RnsEvent): TransportEvent | null {
    if (event.kind === "status") {
      return { kind: "status", messageId: event.id, status: event.status };
    }
    if (event.kind === "message") {
      return {
        kind: "message",
        address: event.address,
        name: event.name || undefined,
        body: event.body,
      };
    }
    if (event.kind === "network") {
      return { kind: "network", state: event.state, message: event.message };
    }
    if (event.kind === "error") {
      return { kind: "error", message: event.message };
    }
    return null;
  }

  private async emit(event: TransportEvent): Promise<void> {
    const handler = this.onEvent;
    if (handler) await handler(event);
  }
}
