import { prisma } from "./prisma.js";
import { randomDigits, sha256, safeEqualHex } from "./crypto.js";
import { sendMail } from "./mailer.js";
import { AppError } from "./errors.js";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_INTERVAL_MS = 60 * 1000;
const HOURLY_SEND_LIMIT = 10;
const PURPOSE = "register";

export async function issueRegistrationCode(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await prisma.emailVerificationChallenge.count({
    where: {
      email: normalized,
      purpose: PURPOSE,
      createdAt: { gte: oneHourAgo },
    },
  });
  if (recentCount >= HOURLY_SEND_LIMIT) {
    throw new AppError("RATE_LIMITED", "Too many verification emails. Try again later.", 429);
  }

  const latest = await prisma.emailVerificationChallenge.findFirst({
    where: { email: normalized, purpose: PURPOSE, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (latest && Date.now() - latest.createdAt.getTime() < RESEND_INTERVAL_MS) {
    throw new AppError("RATE_LIMITED", "Please wait before requesting another code.", 429);
  }

  const code = randomDigits(6);
  await prisma.emailVerificationChallenge.create({
    data: {
      email: normalized,
      codeHash: sha256(code),
      purpose: PURPOSE,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });

  await sendMail({
    to: normalized,
    subject: "Knowledge Base verification code",
    text: `Your verification code is ${code}. It expires in 10 minutes.`,
  });

  return code;
}

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "expired" | "consumed" | "invalid" | "locked" };

/** Pure helpers for unit tests */
export function evaluateChallenge(input: {
  codeHash: string;
  submittedHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  attempts: number;
  now?: Date;
}): VerifyResult {
  const now = input.now ?? new Date();
  if (input.consumedAt) return { ok: false, reason: "consumed" };
  if (input.expiresAt.getTime() <= now.getTime()) return { ok: false, reason: "expired" };
  if (input.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "locked" };
  if (!safeEqualHex(input.codeHash, input.submittedHash)) {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true };
}

export async function consumeRegistrationCode(
  email: string,
  code: string,
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const challenge = await prisma.emailVerificationChallenge.findFirst({
    where: { email: normalized, purpose: PURPOSE, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!challenge) {
    throw new AppError("INVALID_CODE", "Invalid or expired verification code", 400);
  }

  const result = evaluateChallenge({
    codeHash: challenge.codeHash,
    submittedHash: sha256(code),
    expiresAt: challenge.expiresAt,
    consumedAt: challenge.consumedAt,
    attempts: challenge.attempts,
  });

  if (!result.ok) {
    if (result.reason === "invalid") {
      await prisma.emailVerificationChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
    }
    const message =
      result.reason === "expired"
        ? "Verification code expired"
        : result.reason === "locked"
          ? "Too many invalid attempts"
          : "Invalid or expired verification code";
    throw new AppError("INVALID_CODE", message, 400);
  }

  await prisma.emailVerificationChallenge.update({
    where: { id: challenge.id },
    data: { consumedAt: new Date() },
  });
}

export { MAX_ATTEMPTS, CODE_TTL_MS };
