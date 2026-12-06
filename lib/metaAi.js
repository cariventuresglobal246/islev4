// Server-only Meta Model API adapter for the existing generation call sites.
export const AI_MODEL = process.env.META_MODEL || 'muse-spark-1.3';
export const hasAiKey = () => Boolean(process.env.META_API_KEY);

export async function generateMetaText(input, { json = false, timeoutMs = 30_000, fetchImpl = fetch } = {}) {
  if (!hasAiKey()) throw new Error('Meta AI service is not configured.');
  const parts = Array.isArray(input) ? input : [input];
  const usesFiles = parts.some((part) => part?.inlineData?.mimeType === 'application/pdf');
  const content = parts.map((part) => {
    if (typeof part === 'string') return { type: usesFiles ? 'input_text' : 'text', text: part };
    if (part?.text) return { type: usesFiles ? 'input_text' : 'text', text: part.text };
    const media = part?.inlineData;
    if (media?.mimeType === 'application/pdf') {
      return { type: 'input_file', filename: 'document.pdf', file_data: `data:application/pdf;base64,${media.data}` };
    }
    if (media && /^image\//.test(media.mimeType)) {
      if (usesFiles) return { type: 'input_image', image_url: `data:${media.mimeType};base64,${media.data}` };
      return { type: 'image_url', image_url: { url: `data:${media.mimeType};base64,${media.data}` } };
    }
    throw new Error('Unsupported Meta AI input. Use text or an image.');
  });
  const payload = usesFiles
    ? { model: AI_MODEL, store: false, input: [{ role: 'user', content }], reasoning: { effort: 'minimal' },
      ...(json ? { text: { format: { type: 'json_object' } } } : {}) }
    : { model: AI_MODEL, messages: [{ role: 'user', content }], reasoning_effort: 'minimal',
      ...(json ? { response_format: { type: 'json_object' } } : {}) };
  const response = await fetchImpl(`https://api.meta.ai/v1/${usesFiles ? 'responses' : 'chat/completions'}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.META_API_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify(payload),
  });
  // Do not propagate provider payloads or request headers into application logs.
  if (!response.ok) throw new Error(`Meta AI request failed (${response.status}).`);
  const result = await response.json();
  const text = usesFiles
    ? (result?.output || []).filter((item) => item.type === 'message').flatMap((item) => item.content || [])
      .filter((part) => part.type === 'output_text').map((part) => part.text).join('')
    : result?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Meta AI returned no text.');
  return text;
}

export class MetaGenerativeAI {
  getGenerativeModel({ generationConfig = {} } = {}) {
    return { generateContent: async (input) => {
      const text = await generateMetaText(input, { json: generationConfig.responseMimeType === 'application/json' });
      return { response: { text: () => text } };
    } };
  }
}
