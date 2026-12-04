// Main-thread client for Alpa-Sense's Looped Transformer Web Worker.
// Mirrors web/site/js/voice.js with live streaming token events and clean cancellation.

export class SenseEngine extends EventTarget {
  constructor() {
    super();
    this.worker = new Worker(new URL("./sense-worker.js", import.meta.url), { type: "module" });
    this.state = "idle"; // idle | loading | ready | failed
    this.info = null;
    this.nextId = 1;
    this.pending = new Map();
    this.worker.onmessage = ({ data }) => this.receive(data);
    this.worker.onerror = (ev) => this.fail("start", ev.message || "sense worker failed to start");
  }

  load(localBase = null) {
    if (this.state === "loading" || this.state === "ready") return;
    this.state = "loading";
    this.worker.postMessage({ type: "load", localBase });
  }

  receive(data) {
    if (data.type === "progress") {
      this.dispatchEvent(new CustomEvent("progress", { detail: data }));
    } else if (data.type === "ready") {
      this.state = "ready";
      this.info = data;
      this.dispatchEvent(new CustomEvent("ready", { detail: data }));
    } else if (data.type === "token") {
      this.pending.get(data.id)?.onToken?.(data);
    } else if (data.type === "done") {
      this.pending.get(data.id)?.resolve(data);
      this.pending.delete(data.id);
    } else if (data.type === "error") {
      if (data.id && this.pending.has(data.id)) {
        this.pending.get(data.id).reject(new Error(data.message));
        this.pending.delete(data.id);
      } else {
        this.fail(data.stage, data.message);
      }
    }
  }

  fail(stage, message) {
    this.state = "failed";
    this.dispatchEvent(new CustomEvent("error", { detail: { stage, message } }));
  }

  cancel(id) {
    if (!id) return;
    this.pending.delete(id);
    this.worker.postMessage({ type: "cancel", id });
  }

  analyze(ids, features, { maxNewTokens = 512, stopAtWord = false, onToken = null } = {}) {
    const id = this.nextId++;
    const promise = new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onToken });
      this.worker.postMessage({ type: "analyze", id, ids, features, maxNewTokens, stopAtWord });
    });
    return { id, promise };
  }
}
