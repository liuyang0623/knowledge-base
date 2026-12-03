import { describe, expect, it } from "vitest";
import { evaluateChallenge, MAX_ATTEMPTS } from "./verification.js";
import { sha256 } from "./crypto.js";

describe("evaluateChallenge", () => {
  const code = "123456";
  const codeHash = sha256(code);
  const future = new Date(Date.now() + 60_000);
  const past = new Date(Date.now() - 60_000);

  it("accepts valid unexpired code", () => {
    expect(
      evaluateChallenge({
        codeHash,
        submittedHash: sha256(code),
        expiresAt: future,
        consumedAt: null,
        attempts: 0,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects expired code", () => {
    expect(
      evaluateChallenge({
        codeHash,
        submittedHash: sha256(code),
        expiresAt: past,
        consumedAt: null,
        attempts: 0,
      }),
    ).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects after max attempts", () => {
    expect(
      evaluateChallenge({
        codeHash,
        submittedHash: sha256(code),
        expiresAt: future,
        consumedAt: null,
        attempts: MAX_ATTEMPTS,
      }),
    ).toEqual({ ok: false, reason: "locked" });
  });

  it("rejects wrong code", () => {
    expect(
      evaluateChallenge({
        codeHash,
        submittedHash: sha256("000000"),
        expiresAt: future,
        consumedAt: null,
        attempts: 0,
      }),
    ).toEqual({ ok: false, reason: "invalid" });
  });
});
