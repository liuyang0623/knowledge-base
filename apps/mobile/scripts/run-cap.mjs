#!/usr/bin/env node
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const {
  assertCapCli,
  detectNativeToolchains,
  ensureAndroidEnv,
  printToolchainStatus,
} = await import(pathToFileURL(join(__dirname, "ensure-toolchain.mjs")).href);

const cli = assertCapCli();
const args = process.argv.slice(2);
const cmd = args[0] ?? "sync";
const platformArg = args[1]; // open|dev → optional android|ios

/** iOS Simulator reaches host via localhost; Android emulator needs 10.0.2.2. */
function defaultWebUrl(platform) {
  if (platform === "ios") return "http://localhost:3000";
  if (platform === "android") return "http://10.0.2.2:3000";
  return process.env.KB_WEB_URL;
}

function runCap(capArgs) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cli, ...capArgs], {
      stdio: "inherit",
      env: process.env,
      cwd: root,
    });
    child.on("exit", (code, signal) => {
      if (signal) process.exit(1);
      resolve(code ?? 0);
    });
  });
}

async function applyWebUrl() {
  await import(pathToFileURL(join(__dirname, "apply-web-url.mjs")).href);
}

async function openPlatform(preferred) {
  ensureAndroidEnv();
  printToolchainStatus();
  const { ios, android } = detectNativeToolchains();
  const hasIosProject = existsSync(join(root, "ios"));
  const hasAndroidProject = existsSync(join(root, "android"));

  if (!ios && !android) {
    console.error(`
Cannot open a native shell: no usable Xcode / Android SDK.

Browser fallback (MobileShell, T-120):
  pnpm start
  # Chrome DevTools → device mode, width < md

Then install tooling and:
  pnpm --filter @kb/mobile sync
  pnpm --filter @kb/mobile cap add ios      # needs CocoaPods + full Xcode
  pnpm --filter @kb/mobile cap add android  # needs Android Studio / SDK
  pnpm dev:ios    # or pnpm dev:android / pnpm dev:mobile
`);
    process.exit(1);
  }

  let platform = preferred ?? null;
  if (platform === "ios") {
    if (!ios) {
      console.error("Xcode not available. Install full Xcode, then retry pnpm dev:ios");
      process.exit(1);
    }
    if (!hasIosProject) {
      console.error(`
No ios/ project yet. Generate once (CocoaPods required):

  cd apps/mobile && KB_WEB_URL=http://localhost:3000 pnpm exec cap add ios && pnpm exec cap sync ios
`);
      process.exit(1);
    }
  } else if (platform === "android") {
    if (!android) {
      console.error("Android SDK not found. Install Android Studio / SDK, then retry.");
      process.exit(1);
    }
    if (!hasAndroidProject) {
      console.error(`
No android/ project. Generate once:

  cd apps/mobile && pnpm exec cap add android && pnpm exec cap sync
`);
      process.exit(1);
    }
  } else {
    // Prefer android when both exist (historical default for pnpm dev:mobile).
    if (android && hasAndroidProject) platform = "android";
    else if (ios && hasIosProject) platform = "ios";
    else if (android && !hasAndroidProject) {
      console.error(`
Android SDK detected but no android/ project. Generate once:

  cd apps/mobile && pnpm exec cap add android && pnpm exec cap sync
`);
      process.exit(1);
    } else if (ios && !hasIosProject) {
      console.error(`
Xcode detected but no ios/ project. Generate once (CocoaPods required):

  cd apps/mobile && KB_WEB_URL=http://localhost:3000 pnpm exec cap add ios && pnpm exec cap sync ios
`);
      process.exit(1);
    }
  }

  if (!process.env.KB_WEB_URL) {
    process.env.KB_WEB_URL = defaultWebUrl(platform);
  }
  await applyWebUrl();

  if (platform === "ios") {
    const { patchIosDeploymentTarget } = await import(
      pathToFileURL(join(__dirname, "patch-ios-deployment.mjs")).href
    );
    const { patchIosAts } = await import(
      pathToFileURL(join(__dirname, "patch-ios-ats.mjs")).href
    );
    const { patchIosBridge } = await import(
      pathToFileURL(join(__dirname, "patch-ios-bridge.mjs")).href
    );
    const { patchIosScene } = await import(
      pathToFileURL(join(__dirname, "patch-ios-scene.mjs")).href
    );
    patchIosDeploymentTarget();
    patchIosAts();
    patchIosBridge();
    patchIosScene();
  }

  const syncCode = await runCap(["sync", platform]);
  if (syncCode !== 0) process.exit(syncCode);

  if (platform === "ios") {
    const { patchIosDeploymentTarget } = await import(
      pathToFileURL(join(__dirname, "patch-ios-deployment.mjs")).href
    );
    const { patchIosAts } = await import(
      pathToFileURL(join(__dirname, "patch-ios-ats.mjs")).href
    );
    const { patchIosBridge } = await import(
      pathToFileURL(join(__dirname, "patch-ios-bridge.mjs")).href
    );
    const { patchIosScene } = await import(
      pathToFileURL(join(__dirname, "patch-ios-scene.mjs")).href
    );
    patchIosDeploymentTarget();
    patchIosAts();
    patchIosBridge();
    patchIosScene();
    // Re-run pod install so Pods.xcodeproj picks up deployment target
    await new Promise((resolve) => {
      const child = spawn("pod", ["install"], {
        stdio: "inherit",
        env: process.env,
        cwd: join(root, "ios", "App"),
      });
      child.on("exit", (code) => resolve(code ?? 0));
    });
  }

  const openCode = await runCap(["open", platform]);
  process.exit(openCode);
}

if (cmd === "ios" || (cmd === "open" && platformArg === "ios") || (cmd === "dev" && platformArg === "ios")) {
  await openPlatform("ios");
}

if (
  cmd === "android" ||
  (cmd === "open" && platformArg === "android") ||
  (cmd === "dev" && platformArg === "android")
) {
  await openPlatform("android");
}

if (cmd === "open" || cmd === "dev") {
  await openPlatform(undefined);
}

if (cmd === "sync") {
  ensureAndroidEnv();
  if (!process.env.KB_WEB_URL && platformArg === "ios") {
    process.env.KB_WEB_URL = defaultWebUrl("ios");
  }
  await applyWebUrl();
  process.exit(await runCap(["sync", ...args.slice(1)]));
}

ensureAndroidEnv();
await applyWebUrl();
process.exit(await runCap(args));
