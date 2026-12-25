// Copy this file to a private server-side module and implement generate().
// Never put provider API keys in browser JavaScript or commit real credentials.
export default {
  async generate({ kind, prompt, inputs, options }) {
    // Map the requested capability to your chosen provider's official server API.
    // Read credentials only from process.env inside this server-side module.
    // Supported kinds: image, video, music, speech, background-removal,
    // image-to-3d, pose, scene.
    //
    // Return provider output in this normalized format:
    // {
    //   status: "succeeded",
    //   assets: [{ url: "https://...", mimeType: "image/png", name: "result.png" }],
    //   metadata: { model: "provider-model", durationMs: 1200 }
    // }
    //
    // Do not return API keys, internal stack traces, private prompt logs,
    // local filesystem paths, or arbitrary HTML in metadata.
    throw new Error("Connect a real provider SDK/API here before enabling generation.");
  }
};
