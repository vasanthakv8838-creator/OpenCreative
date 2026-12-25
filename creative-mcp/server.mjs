import http from "node:http";
import { timingSafeEqual, randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const KINDS = ["image", "video", "music", "speech", "background-removal", "image-to-3d", "pose", "scene"];
const MAX_BODY = 12 * 1024 * 1024;

function authorized(req, token) {
  if (!token) return false;
  const supplied = Buffer.from(req.headers.authorization || "");
  const expected = Buffer.from("Bearer " + token);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request body too large"), { statusCode: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return undefined;
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Invalid JSON body"), { statusCode: 400 }); }
}

function createMcpServer({ apiUrl, apiToken, fetchImpl = fetch }) {
  const server = new McpServer({ name: "opencreative", version: "0.1.0" });

  server.registerTool("opencreative_status", {
    description: "Check whether the connected OpenCreative AI gateway is reachable and whether a real generation provider is configured."
  }, async () => {
    const response = await fetchImpl(apiUrl + "/health", {
      headers: { authorization: "Bearer " + apiToken },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) return { isError: true, content: [{ type: "text", text: "OpenCreative gateway health check failed with HTTP " + response.status }] };
    const data = await response.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  });

  server.registerTool("opencreative_list_capabilities", {
    description: "List the creative-generation capabilities exposed by the connected OpenCreative gateway. A listed capability is not proof that a provider is configured."
  }, async () => ({
    content: [{ type: "text", text: JSON.stringify({ capabilities: KINDS, note: "Provider readiness is reported separately by opencreative_status." }, null, 2) }]
  }));

  server.registerTool("opencreative_generate_asset", {
    description: "Submit a creative generation job to the user's configured OpenCreative provider gateway. Requires a real provider adapter and valid provider credentials on that server. Never claims success if the provider is unavailable.",
    inputSchema: {
      kind: z.enum(KINDS),
      prompt: z.string().min(1).max(8000),
      inputs: z.array(z.string().max(2_000_000)).max(8).optional(),
      options: z.record(z.string(), z.unknown()).optional()
    }
  }, async ({ kind, prompt, inputs = [], options = {} }) => {
    const response = await fetchImpl(apiUrl + "/api/generate", {
      method: "POST",
      headers: { authorization: "Bearer " + apiToken, "content-type": "application/json" },
      body: JSON.stringify({ kind, prompt, inputs, options }),
      signal: AbortSignal.timeout(120000)
    });
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); } catch { data = { error: "Gateway returned a non-JSON response." }; }
    if (!response.ok) return { isError: true, content: [{ type: "text", text: JSON.stringify({ httpStatus: response.status, ...data }, null, 2) }] };
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  });

  return server;
}

export function createOpenCreativeMcpHttpServer({
  apiUrl = process.env.OPENCREATIVE_API_URL || "http://127.0.0.1:8787",
  apiToken = process.env.OPENCREATIVE_API_TOKEN,
  mcpToken = process.env.OPENCREATIVE_MCP_TOKEN,
  fetchImpl = fetch
} = {}) {
  const upstream = new URL(apiUrl);
  if (!["http:", "https:"].includes(upstream.protocol)) throw new Error("OPENCREATIVE_API_URL must use HTTP or HTTPS.");
  const httpServer = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://localhost");
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("cache-control", "no-store");

    if (req.method === "GET" && url.pathname === "/health") {
      const body = JSON.stringify({ ok: true, service: "opencreative-mcp", upstreamConfigured: Boolean(apiToken) });
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(body) });
      return res.end(body);
    }
    if (url.pathname !== "/mcp") {
      res.writeHead(404, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: "Not found" }));
    }
    if (!authorized(req, mcpToken)) {
      res.writeHead(401, { "content-type": "application/json", "www-authenticate": "Bearer" });
      return res.end(JSON.stringify({ error: "Valid MCP bearer token required." }));
    }
    if (!apiToken) {
      res.writeHead(503, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: "OPENCREATIVE_API_TOKEN is not configured." }));
    }
    if (req.method !== "POST") {
      res.writeHead(405, { allow: "POST", "content-type": "application/json" });
      return res.end(JSON.stringify({ error: "Use POST for Streamable HTTP MCP requests." }));
    }

    let body;
    try { body = await readBody(req); }
    catch (error) {
      res.writeHead(error.statusCode || 400, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: error.message }));
    }

    const mcp = createMcpServer({ apiUrl: upstream.origin + upstream.pathname.replace(/\/$/, ""), apiToken, fetchImpl });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "MCP request failed.", requestId: randomUUID() }));
      }
    } finally {
      await transport.close().catch(() => {});
      await mcp.close().catch(() => {});
    }
  });
  return httpServer;
}

if (import.meta.url === new URL(process.argv[1] || "", "file://").href) {
  if (!process.env.OPENCREATIVE_MCP_TOKEN || process.env.OPENCREATIVE_MCP_TOKEN.length < 24) {
    throw new Error("Set OPENCREATIVE_MCP_TOKEN to a random value of at least 24 characters.");
  }
  if (!process.env.OPENCREATIVE_API_TOKEN || process.env.OPENCREATIVE_API_TOKEN.length < 24) {
    throw new Error("Set OPENCREATIVE_API_TOKEN to a random value of at least 24 characters.");
  }
  const server = createOpenCreativeMcpHttpServer();
  const port = Number(process.env.PORT || 8788);
  server.listen(port, "0.0.0.0", () => console.log("OpenCreative MCP listening on port " + port));
}
