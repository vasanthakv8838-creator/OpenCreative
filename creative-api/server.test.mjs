import test from "node:test";
import assert from "node:assert/strict";
import { createCreativeApiServer, GENERATION_KINDS } from "./server.mjs";

async function withServer(options, fn) {
  const server = createCreativeApiServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await fn("http://127.0.0.1:" + address.port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
const post = (base, body, token = "test-token-with-at-least-24-chars") => fetch(base + "/api/generate", {
  method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body: JSON.stringify(body)
});

test("health reports the supported provider-neutral capability list", async () => {
  await withServer({ token: "test-token-with-at-least-24-chars" }, async base => {
    const response = await fetch(base + "/health");
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(data.kinds, GENERATION_KINDS);
    assert.equal(data.providerReady, false);
  });
});
test("generation requires bearer authentication", async () => {
  await withServer({ token: "test-token-with-at-least-24-chars" }, async base => {
    const response = await post(base, { kind: "image", prompt: "A lighthouse" }, "wrong");
    assert.equal(response.status, 401);
  });
});
test("generation refuses unsupported kinds and missing providers", async () => {
  await withServer({ token: "test-token-with-at-least-24-chars" }, async base => {
    assert.equal((await post(base, { kind: "unknown", prompt: "test" })).status, 400);
    assert.equal((await post(base, { kind: "image", prompt: "test" })).status, 503);
  });
});
test("provider output is normalized and unsafe MIME types are rejected", async () => {
  const provider = { async generate() { return { status: "succeeded", assets: [{ url: "https://cdn.example.test/result.png", mimeType: "image/png" }] }; } };
  await withServer({ provider, token: "test-token-with-at-least-24-chars" }, async base => {
    const good = await post(base, { kind: "image", prompt: "A lighthouse" });
    assert.equal(good.status, 200);
    assert.equal((await good.json()).assets[0].mimeType, "image/png");
  });
  const badProvider = { async generate() { return { status: "succeeded", assets: [{ url: "https://cdn.example.test/file.html", mimeType: "text/html" }] }; } };
  await withServer({ provider: badProvider, token: "test-token-with-at-least-24-chars" }, async base => {
    assert.equal((await post(base, { kind: "image", prompt: "test" })).status, 502);
  });
});
test("prompt and request-size limits are enforced", async () => {
  await withServer({ token: "test-token-with-at-least-24-chars" }, async base => {
    assert.equal((await post(base, { kind: "image", prompt: " " })).status, 400);
    const response = await fetch(base + "/api/generate", { method: "POST", headers: { authorization: "Bearer test-token-with-at-least-24-chars", "content-type": "application/json" }, body: "x".repeat(12 * 1024 * 1024 + 1) });
    assert.equal(response.status, 413);
  });
});

test("browser API access requires an explicitly allowed origin and supports preflight", async () => {
  await withServer({ token: "test-token-with-at-least-24-chars", allowedOrigins: ["https://opencreative.example"] }, async base => {
    const allowed = await fetch(base + "/health", { headers: { origin: "https://opencreative.example" } });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get("access-control-allow-origin"), "https://opencreative.example");
    const preflight = await fetch(base + "/api/generate", { method: "OPTIONS", headers: { origin: "https://opencreative.example", "access-control-request-method": "POST", "access-control-request-headers": "authorization,content-type" } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "https://opencreative.example");
    const denied = await fetch(base + "/health", { headers: { origin: "https://evil.example" } });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  });
});
