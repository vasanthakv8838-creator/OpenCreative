# OpenCreative + ChatGPT MCP integration

OpenCreative now has a source package for a Streamable HTTP MCP bridge in `creative-mcp/`. The bridge exposes status, capability discovery and generation tools to ChatGPT while forwarding generation requests to the existing `creative-api/` gateway. The browser app continues to use the REST integration page. Both surfaces therefore share one provider gateway.

## Current status

- Existing browser-side REST integration: implemented in `creative-api-integration.html`.
- Provider-neutral REST gateway: implemented in `creative-api/`.
- ChatGPT MCP bridge source: implemented in `creative-mcp/`.
- Hosted MCP endpoint: **not deployed by this repository change**.
- ChatGPT plugin: **not yet connected**; it must use a real, verified HTTPS MCP endpoint after deployment.
- Real AI provider: **not configured by default**. Generation remains unavailable until a trusted server-side provider adapter and credentials are configured.

## Deployment sequence

1. Deploy `creative-api/` privately with Node.js 20+, HTTPS, a strong `OPENCREATIVE_API_TOKEN`, a real provider adapter, distributed rate limits, quotas and billing safeguards.
2. Deploy `creative-mcp/` as a separate HTTPS service. Set `OPENCREATIVE_MCP_TOKEN`, `OPENCREATIVE_API_TOKEN` (same upstream secret), and `OPENCREATIVE_API_URL` to the private upstream gateway URL.
3. Verify `GET /health`, then connect an MCP client to the deployed `/mcp` endpoint using the MCP bearer token. Verify `opencreative_status`, `opencreative_list_capabilities` and a controlled test generation.
4. Only after the endpoint and authentication are verified, package the OpenCreative ChatGPT plugin with that exact endpoint and auth configuration.

Never put either token or any provider key in the public website, Git history, plugin manifest, or client-side JavaScript. The current bearer-token bridge is suitable for controlled testing; a public multi-user launch needs per-user identity, authorization, quotas and audit controls.

See `creative-mcp/README.md` for service configuration and deployment details, and `CREATIVE_AI_INTEGRATIONS.md` for the provider adapter contract.
