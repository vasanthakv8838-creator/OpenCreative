import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const file = resolve(root, "." + pathname);
    if (!file.startsWith(root + sep)) throw new Error("Invalid path");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});
await new Promise(resolveListen => server.listen(4173, "127.0.0.1", resolveListen));
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("http://127.0.0.1:4173/creative-workbench.html");
  await page.getByRole("button", { name: "＋ Shape" }).click();
  assert.equal(await page.locator("#layers .layer").count(), 1, "shape layer should be created");
  page.once("dialog", dialog => dialog.accept("Creative Canvas test title"));
  await page.getByRole("button", { name: "＋ Text" }).click();
  assert.equal(await page.locator("#layers .layer").count(), 2, "text layer should be created");
  await page.locator("#imageBrightness").evaluate(el => { el.value = "125"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.getByRole("button", { name: "Moodboard" }).click();
  await page.getByRole("button", { name: "＋ Add note" }).click();
  assert.equal(await page.locator("#boardCards .board-card").count(), 1, "moodboard note should be created");
  await page.locator("#boardCards textarea").fill("Visual direction: warm colors");
  await page.getByRole("button", { name: "2D Composer" }).click();
  const [png] = await Promise.all([page.waitForEvent("download"), page.locator("#exportPng").click()]);
  assert.match(png.suggestedFilename(), /opencreative-composition\.png$/);
  const [project] = await Promise.all([page.waitForEvent("download"), page.locator("#saveProject").click()]);
  assert.match(project.suggestedFilename(), /opencreative-canvas-project\.json$/);
  assert.deepEqual(errors, [], "page should not emit uncaught JavaScript errors");
  console.log("Creative Canvas browser smoke test: PASS (mobile viewport, layers, text, moodboard, PNG and project exports)");
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
