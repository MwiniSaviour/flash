import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Provision the Capacitor web root for the ScalDive shell.
 *
 * The Android project loads the deployed app through `server.url` in
 * capacitor.config.ts, so the native shell only needs an entry document for
 * `cap sync` plus the bundled offline page that Capacitor shows through
 * `server.errorPath` when the WebView cannot reach the deployment.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out");

const live = process.env.FLASH_CAP_LIVE;
const appOrigin = live ? new URL(`http://${live}`).origin : "https://scaldive.scalmint.com";
const originMarker = '<meta name="scaldive-app-origin" content="" />';

const offlineSource = fs.readFileSync(path.join(root, "public", "offline.html"), "utf8");
if (!offlineSource.includes(originMarker)) {
  throw new Error(
    "public/offline.html must keep the scaldive-app-origin meta placeholder for the Capacitor bundle",
  );
}
const offlineHtml = offlineSource.replace(
  originMarker,
  `<meta name="scaldive-app-origin" content="${appOrigin}" />`,
);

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
fs.writeFileSync(path.join(out, "offline.html"), offlineHtml);

console.log(`Capacitor shell entry written to ${path.join(out, "index.html")}`);
console.log(`Capacitor offline page written to ${path.join(out, "offline.html")} (${appOrigin})`);
