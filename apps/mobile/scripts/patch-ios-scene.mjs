#!/usr/bin/env node
/**
 * Xcode 26+/iOS 26+ aborts with NoSceneLifecycleAdoption unless the app
 * declares UIApplicationSceneManifest + SceneDelegate.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appDir = join(root, "ios", "App", "App");
const pbxPath = join(root, "ios", "App", "App.xcodeproj", "project.pbxproj");

function hid() {
  return randomBytes(12).toString("hex").toUpperCase();
}

const SCENE_SWIFT = `import UIKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard scene is UIWindowScene else { return }
    }
}
`;

const SCENE_MANIFEST = `	<key>UIApplicationSceneManifest</key>
	<dict>
		<key>UIApplicationSupportsMultipleScenes</key>
		<false/>
		<key>UISceneConfigurations</key>
		<dict>
			<key>UIWindowSceneSessionRoleApplication</key>
			<array>
				<dict>
					<key>UISceneConfigurationName</key>
					<string>Default Configuration</string>
					<key>UISceneDelegateClassName</key>
					<string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
					<key>UISceneStoryboardFile</key>
					<string>Main</string>
				</dict>
			</array>
		</dict>
	</dict>
`;

export function patchIosScene() {
  if (!existsSync(appDir)) return false;

  const scenePath = join(appDir, "SceneDelegate.swift");
  if (!existsSync(scenePath)) {
    writeFileSync(scenePath, SCENE_SWIFT);
    console.log("@kb/mobile: added SceneDelegate.swift");
  }

  const plistPath = join(appDir, "Info.plist");
  if (existsSync(plistPath)) {
    let plist = readFileSync(plistPath, "utf8");
    if (!plist.includes("UIApplicationSceneManifest")) {
      plist = plist.replace(
        /<key>UILaunchStoryboardName<\/key>/,
        `${SCENE_MANIFEST}\t<key>UILaunchStoryboardName</key>`,
      );
      // Legacy main storyboard conflicts with scene-based lifecycle on new SDKs
      plist = plist.replace(
        /\t<key>UIMainStoryboardFile<\/key>\s*\n\t<string>Main<\/string>\s*\n/,
        "",
      );
      writeFileSync(plistPath, plist);
      console.log("@kb/mobile: Info.plist → UIApplicationSceneManifest");
    }
  }

  const delegatePath = join(appDir, "AppDelegate.swift");
  if (existsSync(delegatePath)) {
    let d = readFileSync(delegatePath, "utf8");
    if (!d.includes("configurationForConnecting")) {
      const insert = `
    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
    }
`;
      if (d.includes("didFinishLaunchingWithOptions")) {
        d = d.replace(
          /func application\(\s*_ application: UIApplication,\s*didFinishLaunchingWithOptions[\s\S]*?\) -> Bool \{[\s\S]*?\n    \}/,
          (block) => `${block}\n${insert}`,
        );
        writeFileSync(delegatePath, d);
        console.log("@kb/mobile: AppDelegate + configurationForConnecting");
      }
    }
  }

  if (existsSync(pbxPath)) {
    let text = readFileSync(pbxPath, "utf8");
    if (!text.includes("SceneDelegate.swift")) {
      const fileRef = hid();
      const buildFile = hid();
      text = text.replace(
        "/* Begin PBXBuildFile section */\n",
        `/* Begin PBXBuildFile section */\n\t\t${buildFile} /* SceneDelegate.swift in Sources */ = {isa = PBXBuildFile; fileRef = ${fileRef} /* SceneDelegate.swift */; };\n`,
      );
      const bridgeRef = text.match(
        /([A-F0-9]{24}) \/\* BridgeViewController\.swift \*\/ = \{isa = PBXFileReference;[^}]+\};/,
      );
      if (bridgeRef) {
        text = text.replace(
          bridgeRef[0],
          `${bridgeRef[0]}\n\t\t${fileRef} /* SceneDelegate.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = SceneDelegate.swift; sourceTree = "<group>"; };`,
        );
        text = text.replace(
          `${bridgeRef[1]} /* BridgeViewController.swift */,\n`,
          `${bridgeRef[1]} /* BridgeViewController.swift */,\n\t\t\t\t${fileRef} /* SceneDelegate.swift */,\n`,
        );
      }
      const bridgeBuild = text.match(
        /([A-F0-9]{24}) \/\* BridgeViewController\.swift in Sources \*\//,
      );
      if (bridgeBuild) {
        text = text.replace(
          `${bridgeBuild[0]},\n`,
          `${bridgeBuild[0]},\n\t\t\t\t${buildFile} /* SceneDelegate.swift in Sources */,\n`,
        );
      }
      writeFileSync(pbxPath, text);
      console.log("@kb/mobile: Xcode project + SceneDelegate.swift");
    }
  }

  return true;
}

const isDirect =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirect) {
  if (!patchIosScene()) process.exit(1);
}
