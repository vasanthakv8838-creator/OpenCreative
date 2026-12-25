# OpenCreative AI provider gateway

This is the server-side foundation for connecting real image, video, music, speech, semantic background-removal, image-to-3D, pose and scene-generation providers. It is deliberately provider-neutral: no vendor has been selected and no API credentials are included.

## What is implemented

- A small Node.js HTTP server with `GET /health` and authenticated `POST /api/generate`.
- Capability allowlist, request-size and prompt limits, per-client in-memory rate limiting, strict output MIME validation, no-store responses and no browser-supplied provider credentials.
- A server-side provider adapter contract at `creative-api/provider.example.mjs`.
- Automated tests for authentication, supported kinds, missing providers, result validation and request limits.

## Run it

Requires Node.js 20 or newer.

```sh
export OPENCREATIVE_API_TOKEN="$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"
export OPENCREATIVE_PROVIDER_MODULE="/absolute/path/to/your/private-provider.mjs"
node creative-api/server.mjs
```

The server binds to `127.0.0.1` by default. Put it behind HTTPS and a production reverse proxy before remote use. Keep provider modules and secrets outside the public repository. Do not expose this API publicly without durable authentication, distributed rate limiting, abuse controls, quotas, billing safeguards, logging policy and deployment security review.

## Provider adapter contract

The module must export a default object (or named `provider`) with an async `generate({ kind, prompt, inputs, options })` method. It returns:

```js
{
  status: "succeeded",
  assets: [{ url: "https://provider-cdn.example/output.png", mimeType: "image/png", name: "output.png" }],
  metadata: { model: "provider-model" }
}
```

Supported kinds: `image`, `video`, `music`, `speech`, `background-removal`, `image-to-3d`, `pose`, `scene`.

The adapter is responsible for calling the chosen provider's official API, handling provider-specific asynchronous jobs/webhooks, polling, retries and cancellation, and enforcing provider-specific safety and usage policies. The gateway does not fabricate outputs or claim that a provider is connected when none is configured.

## Tests

```sh
node --test creative-api/server.test.mjs
```

## Not yet complete

The browser Creative Lab does not yet call this API. No provider adapter, model weights, credentials, hosted job queue, asset storage, billing/quotas dashboard, collaborative workspace, or mobile-device certification is included. Those require provider and deployment choices. This gateway is an integration foundation, not a claim that AI generation is already live.
