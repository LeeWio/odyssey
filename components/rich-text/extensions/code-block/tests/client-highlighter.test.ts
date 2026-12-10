import { afterEach, describe, expect, it, vi } from "vitest";
import { createClientHighlighter } from "../highlighting/client-highlighter";

class WorkerDouble {
  static instances: WorkerDouble[] = [];
  messages: { id: number }[] = [];
  onmessage?: (event: { data: { id: number; tokens: null } }) => void;
  onerror?: () => void;
  onmessageerror?: () => void;
  postMessage(message: { id: number }) {
    this.messages.push(message);
  }
  terminate = vi.fn();
  constructor() {
    WorkerDouble.instances.push(this);
  }
}
afterEach(() => {
  vi.unstubAllGlobals();
  WorkerDouble.instances = [];
});
describe("client code highlighter lifecycle", () => {
  it("settles cancelled work and discards late results without affecting newer requests", async () => {
    vi.stubGlobal("Worker", WorkerDouble);
    const client = createClientHighlighter();
    const first = client.highlight({ code: "first", language: "ts" });
    const worker = WorkerDouble.instances[0]!;
    client.cancel();
    await expect(first).resolves.toBeNull();
    const second = client.highlight({ code: "second", language: "ts" });
    worker.onmessage!({ data: { id: worker.messages[0]!.id, tokens: null } });
    worker.onmessage!({ data: { id: worker.messages[1]!.id, tokens: null } });
    await expect(second).resolves.toBeNull();
    client.destroy();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it("settles failures and destruction and keeps separate editors isolated", async () => {
    vi.stubGlobal("Worker", WorkerDouble);
    const first = createClientHighlighter(),
      second = createClientHighlighter();
    const a = first.highlight({ code: "a", language: "ts" }),
      b = second.highlight({ code: "b", language: "ts" });
    first.destroy();
    await expect(a).resolves.toBeNull();
    expect(WorkerDouble.instances[1]!.terminate).not.toHaveBeenCalled();
    WorkerDouble.instances[1]!.onerror!();
    await expect(b).resolves.toBeNull();
    await expect(second.highlight({ code: "c", language: "ts" })).resolves.toBeNull();
  });
  it("falls back to native plain text when workers are unavailable", async () => {
    vi.stubGlobal("Worker", undefined);
    const client = createClientHighlighter();
    await expect(client.highlight({ code: "a", language: "ts" })).resolves.toBeNull();
    client.destroy();
  });
});
