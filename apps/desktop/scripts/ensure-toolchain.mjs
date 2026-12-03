#!/usr/bin/env node
/**
 * Ensure rustc/cargo are on PATH (rustup installs to ~/.cargo/bin; many
 * IDE terminals never source ~/.cargo/env).
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cargoBin = join(homedir(), ".cargo", "bin");

export function ensureCargoPath() {
  const path = process.env.PATH ?? "";
  if (!path.split(delimiter).includes(cargoBin) && existsSync(cargoBin)) {
    process.env.PATH = `${cargoBin}${delimiter}${path}`;
  }
}

function has(cmd, args = ["--version"]) {
  const res = spawnSync(cmd, args, {
    encoding: "utf8",
    env: process.env,
  });
  return res.status === 0;
}

/** @returns {string[]} missing tool labels */
export function missingToolchain() {
  ensureCargoPath();
  const missing = [];
  if (!has("rustc")) missing.push("rustc (Rust compiler)");
  if (!has("cargo")) missing.push("cargo (Rust package manager)");
  return missing;
}

export function assertToolchain() {
  const missing = missingToolchain();
  if (missing.length === 0) return;
  console.error(`
@kb/desktop requires the Rust toolchain for Tauri 2.

Missing: ${missing.join(", ")}
Looked in PATH and: ${cargoBin}

Install (macOS/Linux):
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
  # then restart the shell, or: source "$HOME/.cargo/env"

Also see: https://v2.tauri.app/start/prerequisites/

Docs: apps/desktop/README.md and docs/OPS.md
`);
  process.exit(1);
}

const isDirect =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === process.argv[1];

if (isDirect) {
  assertToolchain();
}
