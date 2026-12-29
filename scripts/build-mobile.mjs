import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Provision the Capacitor web root for the ScalDive shell.
 *
 * The Android project loads the deployed app through `server.url` in
 * capacitor.config.ts, so the native shell only needs an entry document for
 * `cap sync`. Offline, the service worker serves the last saved page and the
 * in-app banner reads "Offline — showing old data"; the branded offline page
 * belongs to the driver app alone.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(
  path.join(out, "index.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>ScalDive</title>
  </head>
  <body>
    <p>Loading ScalDive…</p>
  </body>
</html>
`,
);
console.log(`Capacitor shell entry written to ${path.join(out, "index.html")}`);
