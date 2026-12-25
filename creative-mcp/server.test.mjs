import test from "node:test";
import assert from "node:assert/strict";
import { createOpenCreativeMcpHttpServer } from "./server.mjs";

async function withServer(options, run) {
  const server = createOpenCreativeMcpHttpServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run("http://127.0.0.1:" + address.port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("health endpoint reports MCP service without exposing secrets", async () => {
  await withServer({ apiToken: "upstream-secret" }, async base => {
    const response = await fetch(base + "/health");
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.service, "opencreative-mcp");
    assert.equal(body.upstreamConfigured, true);
    assert.equal(JSON.stringify(body).includes("upstream-secret"), false);
  });
});

test("MCP endpoint rejects missing and incorrect bearer credentials", async () => {
  await withServer({ apiToken: "upstream-secret", mcpToken: "a-valid-mcp-secret-with-32chars" }, async base => {
    const missing = await fetch(base + "/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert.equal(missing.status, 401);
    const wrong = await fetch(base + "/mcp", { method: "POST", headers: { authorization: "Bearer wrong", "content-type": "application/json" }, body: "{}" });
    assert.equal(wrong.status, 401);
  });
});

test("MCP endpoint requires an upstream API token before handling requests", async () => {
  await withServer({ mcpToken: "a-valid-mcp-secret-with-32chars" }, async base => {
    const response = await fetch(base + "/mcp", { method: "POST", headers: { authorization: "Bearer a-valid-mcp-secret-with-32chars", "content-type": "application/json" }, body: "{}" });
    assert.equal(response.status, 503);
  });
});
