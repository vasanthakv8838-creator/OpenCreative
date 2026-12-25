import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync(new URL("../creative-lab.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
test("Creative Lab has one parseable application script", () => {
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(scripts[0]));
});
test("Creative Lab exposes the local creator workflows", () => {
  for (const feature of [
    "Character Pose Reference", "Image to 3D Relief Mesh", "Multitrack Audio Mixer",
    "Background Cutout", "Video Frame Extractor", "Moodboard", "360° Panorama Viewer"
  ]) assert.ok(html.includes(feature), "missing " + feature);
});
test("Creative Lab exports portable local assets", () => {
  for (const format of ["opencreative-pose-v1", "opencreative-moodboard-v1", "opencreative-image-relief.obj", "audio/wav", "image/png"]) {
    assert.ok(html.includes(format), "missing export " + format);
  }
});
test("AI generation limitations are disclosed rather than mocked", () => {
  assert.match(html, /AI image\/video\/music generation/);
  assert.match(html, /does not pretend to provide those services/);
  assert.ok(html.includes("Start offset (s)"));
  assert.ok(html.includes("Fade in (s)"));
  assert.ok(html.includes("Fade out (s)"));
  assert.match(html, /scheduleTrackGain/);
  assert.match(html, /waveform/);
});
