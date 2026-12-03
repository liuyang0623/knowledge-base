import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createAutosaveController,
  mergePending,
  autosaveStatusLabel,
  type PendingPatch,
} from "./page-autosave-logic.ts";

describe("mergePending", () => {
  it("merges title and content independently", () => {
    const base: PendingPatch = { title: "A" };
    const next: PendingPatch = {
      contentJson: { type: "doc", content: [] },
    };
    assert.deepEqual(mergePending(base, next), {
      title: "A",
      contentJson: { type: "doc", content: [] },
    });
  });
});

describe("createAutosaveController", () => {
  it("coalesces edits while a save is in flight and persists latest after", async () => {
    const calls: PendingPatch[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const ctrl = createAutosaveController({
      save: async (_id, patch) => {
        calls.push(patch);
        if (calls.length === 1) await gate;
      },
    });

    ctrl.queue("p1", { title: "v1" });
    const first = ctrl.flush("p1");
    // While first save blocked, queue newer title
    ctrl.queue("p1", { title: "v2" });
    release();
    await first;

    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.title, "v1");
    assert.equal(calls[1]?.title, "v2");
    assert.equal(ctrl.getStatus(), "saved");
    assert.equal(ctrl.getPending(), null);
  });

  it("keeps failed patch for retry and does not auto-loop on error", async () => {
    let fail = true;
    const ctrl = createAutosaveController({
      save: async () => {
        if (fail) throw new Error("network");
      },
      toastMinIntervalMs: 0,
    });

    ctrl.queue("p1", { title: "draft" });
    await ctrl.flush("p1");
    assert.equal(ctrl.getStatus(), "error");
    assert.equal(ctrl.getPending()?.title, "draft");

    fail = false;
    await ctrl.flush("p1");
    assert.equal(ctrl.getStatus(), "saved");
    assert.equal(ctrl.getPending(), null);
  });

  it("throttles error toasts", async () => {
    let clock = 1000;
    const toasts: string[] = [];
    const ctrl = createAutosaveController({
      save: async () => {
        throw new Error("fail");
      },
      onErrorMessage: (m) => toasts.push(m),
      toastMinIntervalMs: 3000,
      now: () => clock,
    });

    ctrl.queue("p1", { title: "a" });
    await ctrl.flush("p1");
    ctrl.queue("p1", { title: "b" });
    await ctrl.flush("p1");
    assert.equal(toasts.length, 1);

    clock += 3000;
    ctrl.queue("p1", { title: "c" });
    await ctrl.flush("p1");
    assert.equal(toasts.length, 2);
  });
});

describe("autosaveStatusLabel", () => {
  it("marks error as retryable", () => {
    assert.equal(autosaveStatusLabel("error"), "保存失败，可重试");
  });
});
