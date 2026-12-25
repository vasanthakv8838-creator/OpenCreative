# OpenCreative MCP bridge

This service exposes OpenCreative's existing AI gateway to ChatGPT-compatible MCP clients using **Streamable HTTP**. It is a bridge, not an AI model or provider. Actual generation works only after a trusted provider adapter is configured on the upstream OpenCreative API.

## Tools

- `opencreative_status` — checks upstream gateway/provider readiness.
- `opencreative_list_capabilities` — lists the gateway's supported generation kinds.
- `opencreative_generate_asset` — submits a prompt and optional reference inputs to `POST /api/generate`.

The service does not store projects, upload user media to a third party, or invent generated results. The upstream gateway remains responsible for provider execution and output validation.

## Run locally

Requires Node.js 20+.

```sh
cd creative-mcp
npm install
export OPENCREATIVE_MCP_TOKEN="$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"
export OPENCREATIVE_API_TOKEN="<same secret configured on the upstream creative-api server>"
export OPENCREATIVE_API_URL="http://127.0.0.1:8787"
npm start
```

The MCP service listens on port 8788. Check `GET /health`; the MCP endpoint is `POST /mcp`. Keep both tokens private. The MCP token is the credential presented by the ChatGPT connection; the API token is used only for the server-to-server request to OpenCreative's gateway.

## Deploy

Deploy this directory as a Node.js service or use its Dockerfile. Configure:

- `OPENCREATIVE_MCP_TOKEN`: a separate random secret (at least 24 characters).
- `OPENCREATIVE_API_TOKEN`: the secret configured on the upstream `creative-api` service.
- `OPENCREATIVE_API_URL`: the private/internal HTTPS URL of the upstream gateway.
- `PORT`: supplied automatically by most hosts; defaults to 8788.

Put the public MCP service behind HTTPS. Do not expose the upstream API token to browsers or ChatGPT. Use durable authentication, distributed rate limiting, quotas, request logging with sensitive data redacted, and provider billing/abuse controls before public multi-user operation. The included bearer-token gate is a deployment starting point, not a complete multi-tenant identity system.

## Connect ChatGPT

After deployment, use the verified HTTPS endpoint ending in `/mcp` and configure bearer authentication with `OPENCREATIVE_MCP_TOKEN`. Do not create a plugin manifest with a guessed or placeholder endpoint. The plugin should be packaged only after the deployed endpoint is reachable and its MCP tools have been verified.

## Relationship to the existing app

The OpenCreative website continues to use `creative-api-integration.html` and the upstream REST gateway. ChatGPT uses this MCP bridge. Both call the same gateway and provider adapter, so they share the same generation backend without exposing provider credentials in the browser.
