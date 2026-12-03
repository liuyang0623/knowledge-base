#!/usr/bin/env node
/**
 * Capacitor Main.storyboard references CAPBridgeViewController in module Capacitor.
 * On newer Xcode/Simulator that often fails at launch (EXC_BREAKPOINT / black screen).
 * Use a local BridgeViewController subclass in the App module instead.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appDir = join(root, "ios", "App", "App");
const pbxPath = join(root, "ios", "App", "App.xcodeproj", "project.pbxproj");

function hid() {
  return randomBytes(12).toString("hex").toUpperCase();
}

export function patchIosBridge() {
  if (!existsSync(appDir)) return false;

  const bridgeSwift = join(appDir, "BridgeViewController.swift");
  if (!existsSync(bridgeSwift)) {
    writeFileSync(
      bridgeSwift,
      `import UIKit
import Capacitor

/// Local subclass so Main.storyboard resolves from the App module.
class BridgeViewController: CAPBridgeViewController {}
`,
    );
  }

  const storyboard = join(appDir, "Base.lproj", "Main.storyboard");
  if (existsSync(storyboard)) {
    let sb = readFileSync(storyboard, "utf8");
    if (sb.includes('customClass="CAPBridgeViewController"')) {
      sb = sb.replace(
        /customClass="CAPBridgeViewController"[^/]*/,
        'customClass="BridgeViewController" customModule="App" customModuleProvider="target" ',
      );
      writeFileSync(storyboard, sb);
      console.log("@kb/mobile: Main.storyboard → BridgeViewController (App module)");
    }
  }

  const delegate = join(appDir, "AppDelegate.swift");
  if (existsSync(delegate)) {
    let d = readFileSync(delegate, "utf8");
    if (d.includes("@UIApplicationMain")) {
      d = d.replace("@UIApplicationMain", "@main");
      writeFileSync(delegate, d);
      console.log("@kb/mobile: AppDelegate @UIApplicationMain → @main");
    }
  }

  if (existsSync(pbxPath)) {
    let text = readFileSync(pbxPath, "utf8");
    if (!text.includes("BridgeViewController.swift")) {
      const fileRef = hid();
      const buildFile = hid();
      const appDelegateRef = text.match(
        /([A-F0-9]{24}) \/\* AppDelegate\.swift \*\/ = \{isa = PBXFileReference;/,
      );
      text = text.replace(
        "/* Begin PBXBuildFile section */\n",
        `/* Begin PBXBuildFile section */\n\t\t${buildFile} /* BridgeViewController.swift in Sources */ = {isa = PBXBuildFile; fileRef = ${fileRef} /* BridgeViewController.swift */; };\n`,
      );
      if (appDelegateRef) {
        text = text.replace(
          appDelegateRef[0],
          `${fileRef} /* BridgeViewController.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = BridgeViewController.swift; sourceTree = "<group>"; };\n\t\t${appDelegateRef[0]}`,
        );
        text = text.replace(
          `${appDelegateRef[1]} /* AppDelegate.swift */,\n`,
          `${appDelegateRef[1]} /* AppDelegate.swift */,\n\t\t\t\t${fileRef} /* BridgeViewController.swift */,\n`,
        );
        text = text.replace(
          `${appDelegateRef[1]} /* AppDelegate.swift in Sources */`.replace(
            appDelegateRef[1],
            text.match(
              /([A-F0-9]{24}) \/\* AppDelegate\.swift in Sources \*\//,
            )?.[1] ?? "",
          ),
          "", // no-op safeguard
        );
        const buildRef = text.match(
          /([A-F0-9]{24}) \/\* AppDelegate\.swift in Sources \*\//,
        );
        if (buildRef) {
          text = text.replace(
            `${buildRef[0]},\n`,
            `${buildRef[0]},\n\t\t\t\t${buildFile} /* BridgeViewController.swift in Sources */,\n`,
          );
        }
      }
      writeFileSync(pbxPath, text);
      console.log("@kb/mobile: Xcode project + BridgeViewController.swift");
    }
  }

  return true;
}

const isDirect =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirect) {
  if (!patchIosBridge()) process.exit(1);
}
