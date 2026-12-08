import { readFileSync, writeFileSync } from "fs";

const pkg = JSON.parse(readFileSync("./package.json", "utf-8"));
const major = pkg.version.split(".")[0];
const cacheName = `zuca-v${major}`;

const swPath = "./public/sw.js";
const sw = readFileSync(swPath, "utf-8");

const updated = sw.replace(/zuca-v__CACHE_VERSION__|zuca-v\d+/g, cacheName);

if (updated !== sw) {
  writeFileSync(swPath, updated);
  console.log(`[sync-cache-version] sw.js cache name → ${cacheName}`);
} else {
  console.log(`[sync-cache-version] sw.js already on ${cacheName}`);
}