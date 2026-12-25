import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync(new URL("../character-3d-studio.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
test("3D Character Pose Studio application script parses", () => {
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(scripts[0]));
});
test("3D pose studio supports editable 3D joints and camera orbit", () => {
  for (const feature of ["opencreative-3d-pose-v1", "function project(", "pointerdown", "pointermove", "Camera zoom", "Depth (front/back)", "Export pose JSON"]) {
    assert.ok(html.includes(feature), "missing " + feature);
  }
});
test("3D pose scope and portable export are disclosed", () => {
  assert.match(html, /not a skinned character mesh/);
  assert.match(html, /image\/png/);
});
