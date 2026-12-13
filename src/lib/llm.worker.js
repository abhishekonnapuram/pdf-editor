// Runs the small open text model off the page's main thread, so the page never freezes while it loads or
// writes. First choice is Qwen3.5 0.8B (Apache-2.0, March 2026); Qwen2.5 0.5B stays as a fallback for devices
// where the newer model will not run. 16-bit builds give garbage on some graphics chips, so only builds with
// full-precision maths are used, and each setup answers a small test before it is trusted.
import { transformers } from './ai.js';

// [model, device, dtype, size in MB]. The setup that worked last time is tried first.
const SETUPS = [
  ['onnx-community/Qwen3.5-0.8B-Text-ONNX', 'webgpu', 'q4', 550],
  ['onnx-community/Qwen3.5-0.8B-Text-ONNX', 'wasm', 'q4', 550],
  ['onnx-community/Qwen2.5-0.5B-Instruct', 'webgpu', 'q4', 790],
  ['onnx-community/Qwen2.5-0.5B-Instruct', 'wasm', 'q8', 510]
];
const key = (s) => s.slice(0, 3).join('|');
let ready = null; // Promise<{ gen, T, cfg }>

// Builds the prompt text from chat messages (with Qwen3's "thinking" turned off) and drops any thinking
// the model still writes.
const promptOf = (gen, messages) => gen.tokenizer.apply_chat_template(messages, { tokenize: false, add_generation_prompt: true, enable_thinking: false });
const clean = (t) => String(t || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();

async function load(hint, status) {
  const T = await transformers();
  const adapter = self.navigator?.gpu ? await self.navigator.gpu.requestAdapter().catch(() => null) : null;
  let tries = SETUPS.filter((s) => adapter || s[1] !== 'webgpu');
  const h = Array.isArray(hint) && hint.length === 3 ? tries.find((s) => key(s) === hint.join('|')) : null;
  if (h) tries = [h, ...tries.filter((s) => s !== h)];
  for (const [model, device, dtype, size] of tries) {
    try {
      const gen = await T.pipeline('text-generation', model, {
        device, dtype,
        // The same events come when the model loads from this device's cache, so the text covers both.
        progress_callback: (p) => {
          if (p.status === 'progress_total' || (p.status === 'progress' && /\.onnx(_data(_\d+)?)?$/.test(p.file || ''))) status(`Loading the AI model ${Math.round(p.progress || 0)}% (about ${size} MB to download the first time only)…`);
        }
      });
      status('Checking the AI model…');
      const out = await gen(promptOf(gen, [{ role: 'system', content: 'You are a helpful assistant. Answer briefly and correctly.' },
        { role: 'user', content: 'A shop sells apples, bananas and grapes. Bananas are yellow and curved; grapes grow in bunches; apples can be red or green. Which fruit is yellow and curved? Answer with one word.' }]),
      { max_new_tokens: 8, do_sample: false, return_full_text: false });
      if (/banana/i.test(clean(out[0].generated_text))) return { gen, T, cfg: [model, device, dtype] };
      await gen.dispose?.();
    } catch (e) { console.warn('llm setup failed', model, device, dtype, e); }
  }
  throw new Error('The AI model could not run on this device.');
}

self.onmessage = async (e) => {
  const { id, messages, maxTokens = 400, temperature = 0.7, hint, warm } = e.data;
  const post = (m) => self.postMessage({ id, ...m });
  try {
    ready ||= load(hint, (s) => self.postMessage({ all: true, status: s }));
    ready.catch(() => { ready = null; });
    const { gen, T, cfg } = await ready;
    if (warm) { post({ done: '', cfg }); return; }
    post({ status: 'Writing…', cfg });
    let text = '';
    const streamer = new T.TextStreamer(gen.tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: (t) => { text += t; post({ token: clean(text) }); } });
    const out = await gen(promptOf(gen, messages), { max_new_tokens: maxTokens, do_sample: temperature > 0, temperature: Math.max(0.01, temperature), top_p: 0.9, repetition_penalty: 1.1, return_full_text: false, streamer });
    post({ done: clean(out[0].generated_text || text) });
  } catch (err) { post({ error: String(err?.message || err) }); }
};
