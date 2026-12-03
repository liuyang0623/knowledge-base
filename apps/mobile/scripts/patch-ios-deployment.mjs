#!/usr/bin/env node
/**
 * Xcode 16+/27 Simulator SDKs reject IPHONEOS_DEPLOYMENT_TARGET < 15.0.
 * Capacitor scaffolds iOS 14.0 — bump after `cap add` / before open.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MIN = "15.0";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const iosApp = join(root, "ios", "App");

export function patchIosDeploymentTarget() {
  if (!existsSync(iosApp)) return false;

  const podfilePath = join(iosApp, "Podfile");
  if (existsSync(podfilePath)) {
    let pod = readFileSync(podfilePath, "utf8");
    pod = pod.replace(/platform :ios,\s*'[\d.]+'/, `platform :ios, '${MIN}'`);
    const bumpHook = `
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${MIN}'
    end
  end
`;
    if (!pod.includes(`IPHONEOS_DEPLOYMENT_TARGET'] = '${MIN}'`)) {
      if (pod.includes("assertDeploymentTarget(installer)")) {
        pod = pod.replace(
          "assertDeploymentTarget(installer)",
          `assertDeploymentTarget(installer)\n${bumpHook}`,
        );
      } else if (pod.includes("post_install do |installer|")) {
        pod = pod.replace(
          /post_install do \|installer\|/,
          `post_install do |installer|\n${bumpHook}`,
        );
      } else {
        pod += `\npost_install do |installer|\n${bumpHook}end\n`;
      }
    }
    writeFileSync(podfilePath, pod);
  }

  const pbx = join(iosApp, "App.xcodeproj", "project.pbxproj");
  if (existsSync(pbx)) {
    let text = readFileSync(pbx, "utf8");
    text = text.replace(
      /IPHONEOS_DEPLOYMENT_TARGET = [\d.]+;/g,
      `IPHONEOS_DEPLOYMENT_TARGET = ${MIN};`,
    );
    writeFileSync(pbx, text);
  }

  console.log(`@kb/mobile: iOS deployment target → ${MIN} (Xcode Simulator SDK)`);
  return true;
}

const isDirect =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirect) {
  if (!patchIosDeploymentTarget()) {
    console.error("No ios/App — run: cd apps/mobile && pnpm exec cap add ios");
    process.exit(1);
  }
}
