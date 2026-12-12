"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../dist");
const pages = [
  "index.html",
  "404.html",
  "effects/index.html",
  ...fs
    .readdirSync(path.join(root, "playbooks"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => `playbooks/${d.name}/index.html`),
];
test("all internal page links, anchors and asset references resolve in the publish output", () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    assert.equal(
      (html.match(/<h1[\s>]/g) || []).length,
      1,
      `${page}: one primary heading`,
    );
    for (const [, reference] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|tel:|data:)/.test(reference)) continue;
      const [file, hash] = reference.split("#");
      let target = file ? path.join(root, file.startsWith("/") ? file : path.join(path.dirname(page), file)) : path.join(root, page);
      if (file && file.endsWith("/")) target = path.join(target, "index.html");
      assert.ok(fs.existsSync(target), `${page}: missing ${reference}`);
      if (hash)
        assert.ok(
          fs.readFileSync(target, "utf8").includes(`id="${hash}"`),
          `${page}: missing anchor ${reference}`,
        );
    }
    assert.ok(!html.includes("vikash07052008@gmail.com"), `${page}: no private email`);
    assert.ok(!/meta global|meta's|hackathon 2026 —|muse spark/i.test(html), `${page}: no Meta hackathon references`);
    assert.ok(
      !html.includes("github.com/vikashsaravanann/logic-voice"),
      "Do not link visitors to the private repository",
    );
  }
});
test("current résumé is a PDF and the old download path serves identical bytes", () => {
  const current = fs.readFileSync(
    path.join(root, "assets/docs/Vikash_Saravanan_Resume.pdf"),
  );
  assert.equal(current.subarray(0, 5).toString(), "%PDF-");
  assert.deepEqual(
    current,
    fs.readFileSync(path.join(root, "assets/Vikash_Saravanan_Resume.pdf")),
  );
});
test("only intended public content is included in the deployable build", () => {
  for (const name of [
    ".env",
    ".git",
    "api",
    "lib",
    "server.js",
    "package.json",
    "assets/family",
    "assets/friends",
    "assets/childhood",
    "assets/certs",
  ])
    assert.equal(fs.existsSync(path.join(root, name)), false, name);
});
test("home page shows the contact details and the playbooks it links to", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.includes("vikash@logicintelligencetechnologies.in"));
  assert.ok(html.includes("wa.me/917550067712"));
  for (const slug of ["system-basics", "ai-agents", "cdn", "blast-radius", "stack", "premium-web"])
    assert.ok(html.includes(`/playbooks/${slug}/`), slug);
});
test("the service worker only removes the old offline cache", () => {
  const worker = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  assert.ok(worker.includes("unregister()"));
  assert.ok(!worker.includes("fetch"), "no request interception");
});
