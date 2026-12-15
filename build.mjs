import { build } from "vite";
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import sharp from "sharp";
import { sites } from "./src/sites.ts";
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
await build({
  build: {
    target: "chrome120",
    rollupOptions: { input: ["popup.html", "options.html"] },
  },
});
for (const name of ["content", "worker"]) {
  await build({
    publicDir: false,
    build: {
      target: "chrome120",
      emptyOutDir: false,
      lib: {
        entry: "src/" + name + ".ts",
        name,
        formats: ["iife"],
        fileName: () => name + ".js",
      },
    },
  });
}
await mkdir("dist/icons", { recursive: true });
manifest.icons = {};
for (const size of [16, 32, 48, 128]) {
  const file = "icons/" + size + ".png";
  await sharp("public/mark.svg", { density: 350 })
    .resize(size, size)
    .png()
    .toFile("dist/" + file);
  manifest.icons[size] = file;
}
manifest.action.default_icon = manifest.icons;
manifest.content_scripts = [];
const base = `
html:not([data-ss-page]) body, html[data-ss-page="lock"] body {display:none!important}
html[data-ss-page="lock"] {background:#103f38!important;background-image:none!important}
html[data-ss-page="filter"] [data-ss-covered],html[data-ss-page="filter"] [data-ss-state="hidden"] {display:none!important}
html[data-ss-page="filter"] [data-ss-state="pending"] {visibility:hidden!important;opacity:0!important}
`;
await writeFile("dist/lock.css", base);
for (const [key, { hosts, units }] of Object.entries(sites)) {
  manifest.content_scripts.push({
    matches: hosts.map((h) => "https://" + h + "/*"),
    css: [key + ".css"],
    js: ["content.js"],
    run_at: "document_start",
  });
  await writeFile(
    "dist/" + key + ".css",
    base +
      `
html[data-ss-page="filter"] :is(${units},video,audio,shreddit-player):not([data-ss-state]) {visibility:hidden!important;opacity:0!important}
`,
  );
}
await writeFile("dist/manifest.json", JSON.stringify(manifest, null, 2));
await copyFile(
  "node_modules/@fontsource-variable/geist/LICENSE",
  "dist/Geist-LICENSE.txt",
);
for (const lib of [
  "react",
  "react-dom",
  "scheduler",
  "@phosphor-icons/react",
]) {
  await copyFile(
    "node_modules/" + lib + "/LICENSE",
    "dist/" + lib.split("/").join("-") + "-LICENSE.txt",
  );
}
