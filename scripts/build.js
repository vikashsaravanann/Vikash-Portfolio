"use strict";
// Copies only the public site into dist/. Personal folders, the API and tooling never ship.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");

const files = [
  "index.html",
  "404.html",
  "css/site.css",
  "css/fx.css",
  "js/site.js",
  "sw.js",
  "manifest.json",
  "robots.txt",
  "sitemap.xml",
  "assets/og.jpg",
  "assets/docs/Vikash_Saravanan_Resume.pdf",
  "assets/fonts/mona-sans.woff2",
  "assets/fonts/instrument-serif.woff2",
  "assets/fonts/instrument-serif-italic-latin.woff2",
  "assets/fonts/OFL-MonaSans.txt",
  "assets/fonts/OFL-InstrumentSerif.txt",
];
const dirs = ["effects", "playbooks", "assets/img", "assets/vid", "assets/icons"];

fs.rmSync(output, { recursive: true, force: true });
let count = 0;
function copy(rel) {
  const destination = path.join(output, rel);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(root, rel), destination);
  count++;
}
function walk(rel) {
  for (const entry of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const child = path.join(rel, entry.name);
    if (entry.isDirectory()) walk(child);
    else copy(child);
  }
}
files.forEach(copy);
dirs.forEach(walk);
// Old résumé links keep working.
fs.copyFileSync(
  path.join(output, "assets/docs/Vikash_Saravanan_Resume.pdf"),
  path.join(output, "assets/Vikash_Saravanan_Resume.pdf"),
);
console.log(`Built ${count + 1} public files into dist/`);
