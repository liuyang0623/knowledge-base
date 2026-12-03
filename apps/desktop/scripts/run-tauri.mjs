#!/usr/bin/env node
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const { assertToolchain, ensureCargoPath } = await import(
  pathToFileURL(join(__dirname, "ensure-toolchain.mjs")).href
);

ensureCargoPath();
assertToolchain();

const require = createRequire(import.meta.url);
let tauriBin;
try {
  // @tauri-apps/cli exposes bin via package.json; resolve the JS entry
  const pkgDir = dirname(require.resolve("@tauri-apps/cli/package.json"));
  tauriBin = join(pkgDir, "tauri.js");
} catch {
  console.error(
    "Cannot resolve @tauri-apps/cli. Run pnpm install from the repo root.",
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const child = spawn(process.execPath, [tauriBin, ...args], {
  stdio: "inherit",
  env: process.env,
  cwd: join(__dirname, ".."),
});
child.on("exit", (code, signal) => {
  if (signal) process.exit(1);
  process.exit(code ?? 0);
});
