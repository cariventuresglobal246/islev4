// Cloudflare Workers limits individual static assets to 25 MiB.  The optional
// ONNX/Whisper WebAssembly runtime exceeds that limit, so Worker deployments
// deliberately use the browser speech-recognition fallback instead.
export const pipeline = async () => {
  throw new Error('Local Whisper is unavailable in this Worker deployment.');
};
