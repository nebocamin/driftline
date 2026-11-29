import type { MessageTransport, TransportEvent, TransportTarget } from "./types.ts";

type Timer = ReturnType<typeof setTimeout>;

export class DemoTransport implements MessageTransport {
  readonly name = "Demo route";
  readonly description = "Messages and replies stay on this device until a network link is connected.";

  private onEvent: ((event: TransportEvent) => void) | null = null;
  private timers = new Set<Timer>();

  async start(onEvent: (event: TransportEvent) => void): Promise<void> {
    this.onEvent = onEvent;
  }

  async send(message: { id: string; body: string }, _target: TransportTarget): Promise<void> {
    this.later(() => this.onEvent?.({ kind: "status", messageId: message.id, status: "sent" }), 450);
    this.later(() => this.onEvent?.({ kind: "status", messageId: message.id, status: "delivered" }), 1400);
    this.later(
      () => this.onEvent?.({ kind: "message", conversationId: _target.conversationId, body: `Demo echo: ${message.body}` }),
      2600,
    );
  }

  async retry(message: { id: string; body: string }, target: TransportTarget): Promise<void> {
    await this.send(message, target);
  }

  async stop(): Promise<void> {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.onEvent = null;
  }

  private later(action: () => void, delay: number): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      action();
    }, delay);
    this.timers.add(timer);
  }
}
