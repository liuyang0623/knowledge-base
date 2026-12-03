#!/usr/bin/env node
/** Ensure Info.plist allows http://localhost for Capacitor server.url in Simulator. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const plistPath = join(root, "ios", "App", "App", "Info.plist");

export function patchIosAts() {
  if (!existsSync(plistPath)) return false;
  let xml = readFileSync(plistPath, "utf8");
  if (xml.includes("NSAllowsLocalNetworking")) return true;

  const block = `	<key>NSAppTransportSecurity</key>
	<dict>
		<key>NSAllowsLocalNetworking</key>
		<true/>
		<key>NSAllowsArbitraryLoadsInWebContent</key>
		<true/>
	</dict>
`;
  if (!xml.includes("<key>LSRequiresIPhoneOS</key>")) {
    console.warn("@kb/mobile: Info.plist missing LSRequiresIPhoneOS; skip ATS patch");
    return false;
  }
  xml = xml.replace(
    /(<key>LSRequiresIPhoneOS<\/key>\s*<true\/>\s*)/,
    `$1${block}`,
  );
  writeFileSync(plistPath, xml);
  console.log("@kb/mobile: Info.plist ATS → allow local networking (localhost HTTP)");
  return true;
}

const isDirect =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirect) {
  if (!patchIosAts()) process.exit(1);
}
