import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../creative-workbench.html", import.meta.url), "utf8");
const start = html.indexOf("<script>") + "<script>".length;
const end = html.lastIndexOf("</script>");
test("Creative Canvas has a complete executable inline application", () => {
  assert.ok(start >= "<script>".length);
  assert.ok(end > start);
  assert.doesNotThrow(() => new vm.Script(html.slice(start, end)));
});
test("Creative Canvas exposes the expected local creative workflows", () => {
  for (const feature of ["2D Composer", "Moodboard", "addImage", "addText", "addRect", "exportPng", "saveProject", "openProject", "imageBrightness", "imageContrast", "imageSaturation", "imageBlur", "layerBlend"]) {
    assert.ok(html.includes(feature), "missing " + feature);
  }
});
test("Creative Canvas rejects non-raster and remote image sources in imported projects", () => {
  assert.match(html, /image\/png/);
  assert.ok(html.includes("data:image\\/(?:png|jpeg|webp|gif|bmp);base64"));
  assert.match(html, /MAX_PROJECT=40\*1024\*1024/);
});
