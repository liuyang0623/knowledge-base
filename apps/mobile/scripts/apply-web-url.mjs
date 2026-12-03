#!/usr/bin/env node
/** Patch capacitor.config.json server.url from KB_WEB_URL (default localhost:3000). */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const confPath = join(root, "capacitor.config.json");
// Android emulator cannot reach the host via localhost — use 10.0.2.2.
// Override: KB_WEB_URL=http://localhost:3000 (iOS sim) or http://<LAN-IP>:3000 (device).
const webUrl = process.env.KB_WEB_URL ?? "http://10.0.2.2:3000";

const conf = JSON.parse(readFileSync(confPath, "utf8"));
conf.server = conf.server ?? {};
conf.server.url = webUrl;
conf.server.cleartext = true;
writeFileSync(confPath, `${JSON.stringify(conf, null, 2)}\n`);
console.log(`@kb/mobile: server.url → ${webUrl}`);
