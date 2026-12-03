#!/usr/bin/env node
/**
 * Capacitor needs @capacitor/cli (Node) plus at least one native toolchain
 * to open a simulator/emulator. Browser MobileShell remains the no-SDK path.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

function hasCmd(cmd, args = ["--version"]) {
  const res = spawnSync(cmd, args, { encoding: "utf8" });
  return res.status === 0;
}

function looksLikeSdk(dir) {
  return Boolean(dir) && existsSync(join(dir, "platform-tools", "adb"));
}

/** Prefer env, then android/local.properties, then OS defaults (Studio install). */
export function resolveAndroidSdk() {
  const fromEnv = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (looksLikeSdk(fromEnv)) return fromEnv;

  const localProps = join(root, "android", "local.properties");
  if (existsSync(localProps)) {
    const m = readFileSync(localProps, "utf8").match(/^\s*sdk\.dir\s*=\s*(.+)\s*$/m);
    if (m) {
      const dir = m[1].trim().replace(/\\:/g, ":").replace(/\\\\/g, "\\");
      if (looksLikeSdk(dir)) return dir;
    }
  }

  const home = homedir();
  const candidates = [
    join(home, "Library", "Android", "sdk"),
    join(home, "Android", "Sdk"),
    process.env.LOCALAPPDATA
      ? join(process.env.LOCALAPPDATA, "Android", "Sdk")
      : null,
  ].filter(Boolean);
  for (const dir of candidates) {
    if (looksLikeSdk(dir)) return dir;
  }
  return null;
}

/** Ensure Gradle / adb see the SDK when Studio installed but shell env unset. */
export function ensureAndroidEnv() {
  const sdk = resolveAndroidSdk();
  if (!sdk) return null;
  if (!process.env.ANDROID_HOME) process.env.ANDROID_HOME = sdk;
  if (!process.env.ANDROID_SDK_ROOT) process.env.ANDROID_SDK_ROOT = sdk;
  const platformTools = join(sdk, "platform-tools");
  const pathParts = (process.env.PATH ?? "").split(":");
  if (!pathParts.includes(platformTools)) {
    process.env.PATH = `${platformTools}:${process.env.PATH ?? ""}`;
  }
  return sdk;
}

export function resolveCapCli() {
  const require = createRequire(import.meta.url);
  try {
    const pkgDir = dirname(require.resolve("@capacitor/cli/package.json"));
    const bin = join(pkgDir, "bin", "capacitor");
    if (existsSync(bin)) return bin;
  } catch {
    /* fall through */
  }
  return null;
}

export function detectNativeToolchains() {
  // Command Line Tools alone expose xcodebuild but cannot build/open iOS apps.
  const xcode = spawnSync("xcodebuild", ["-version"], { encoding: "utf8" });
  const ios =
    xcode.status === 0 &&
    !/requires Xcode/i.test(`${xcode.stderr ?? ""}${xcode.stdout ?? ""}`);
  const android =
    Boolean(resolveAndroidSdk()) || hasCmd("adb", ["version"]);
  return { ios, android };
}

export function assertCapCli() {
  const cli = resolveCapCli();
  if (cli) return cli;
  console.error(`
@kb/mobile: @capacitor/cli not found.

From the repo root:
  pnpm install

Then retry. See apps/mobile/README.md
`);
  process.exit(1);
}

/** Soft check used by doctor / open: warn if no native SDK. */
export function printToolchainStatus() {
  const envHadSdk = Boolean(
    process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT,
  );
  const sdk = ensureAndroidEnv();
  const { ios, android } = detectNativeToolchains();
  const cli = resolveCapCli();
  const androidLabel = android
    ? `ok${sdk ? ` (${sdk})` : ""}`
    : "not found";
  console.log(`@kb/mobile doctor
  Capacitor CLI : ${cli ? "ok" : "MISSING"}
  Xcode (iOS)   : ${ios ? "ok" : "not found"}
  Android SDK   : ${androidLabel}
  webDir        : ${join(root, "www")}
  KB_WEB_URL    : ${process.env.KB_WEB_URL ?? "http://localhost:3000 (default)"}
`);
  if (!ios && !android) {
    console.log(`No native toolchain detected.
Without Xcode / Android SDK you can still verify MobileShell in the browser:

  pnpm start
  # Chrome DevTools → device mode, width < md

Capacitor shell requires a native SDK to open Simulator/Emulator.
Docs: apps/mobile/README.md · docs/OPS.md
`);
  } else if (android && sdk && !envHadSdk) {
    console.log(`Tip: shell has no ANDROID_HOME. Scripts auto-detect Studio SDK for this process.
For adb in any terminal, add to ~/.zshrc:

  export ANDROID_HOME="$HOME/Library/Android/sdk"
  export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
`);
  }
  return { cli: Boolean(cli), ios, android, androidSdk: sdk };
}

const isDirect =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirect) {
  const status = printToolchainStatus();
  if (!status.cli) process.exit(1);
  // doctor succeeds if CLI exists; native SDK optional for "doctor"
  process.exit(0);
}
