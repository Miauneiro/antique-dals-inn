// ============================================================================
// net.js — every call to an AI provider goes through here.
//   fetchT      fetch with a timeout (no request can hang forever)
//   friendly    turns raw errors into a message the player can act on
//   request     one JSON request to Gemini or an OpenAI-compatible provider,
//               streaming or not, with the Gemini fallback chain for 400s
//   readStream  reads a streamed reply, with a stall watchdog
// ============================================================================
(function () {
  'use strict';

  const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models/';
  const FAST_MODEL = 'gemini-3.5-flash-lite';

  function fetchT(url, opts = {}, ms = 60000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    if (opts.signal) { if (opts.signal.aborted) ctl.abort(); else opts.signal.addEventListener('abort', () => ctl.abort()); }
    return fetch(url, Object.assign({}, opts, { signal: ctl.signal }))
      .catch((e) => {
        if (e && e.name === 'AbortError') throw Object.assign(new Error(`No answer within ${Math.round(ms / 1000)} seconds.`), { kind: 'timeout' });
        throw Object.assign(new Error(e && e.message || 'Network error'), { kind: 'network' });
      })
      .finally(() => clearTimeout(t));
  }

  // Raw provider/browser error -> short message that says what to do.
  function friendly(err) {
    const m = String((err && err.message) || err || '');
    const kind = err && err.kind;
    if (kind === 'timeout' || /within \d+ seconds|stopped responding/i.test(m)) return `${m} Press Retry, or pick a faster model in Settings.`;
    if (kind === 'network' || /failed to fetch|network ?error|load failed/i.test(m)) return 'No connection to the AI provider. Check your internet and press Retry.';
    if (/api key not valid|invalid api key|incorrect api key|unauthori[sz]ed|permission_denied|401|403/i.test(m)) return 'The API key was refused. Check it in Settings → AI provider & key.';
    if (/quota|rate limit|resource_exhausted|429|too many requests/i.test(m)) return 'The free quota for this model is used up for now. Wait a minute, or pick another model in Settings. If it still fails, today\'s quota may be spent.';
    if (/not found|is not supported|404/i.test(m) && /model/i.test(m)) return 'This model is not available for your key. Pick another model in Settings.';
    if (/invalid argument/i.test(m)) return 'The provider refused the request format. Press Retry; if it repeats, pick another model in Settings.';
    if (/garbled|without any JSON|empty reply|Unterminated|Unexpected token|JSON/i.test(m)) return 'The model\'s reply came back broken. Press Retry.';
    if (/overloaded|unavailable|503|500/i.test(m)) return 'The AI provider is overloaded right now. Press Retry in a moment.';
    return m || 'Unknown error. Press Retry.';
  }

  async function errorFrom(response) {
    const data = await response.json().catch(() => ({}));
    const msg = (data.error && (data.error.message || data.error.status)) || `HTTP ${response.status}`;
    return Object.assign(new Error(msg), { status: response.status });
  }

  // Gemini request modes, tried in order when Gemini answers 400:
  // 1 thinking budget 0 + schema · 2 lowest thinking level + schema · 3 default thinking + schema · 4 no schema, keys listed in the prompt
  const modeFor = {};

  async function geminiRequest(o, mode) {
    mode = mode || modeFor[o.model] || 1;
    const cfg = { responseMimeType: 'application/json', temperature: o.temperature };
    let system = o.system || '';
    if (mode < 4 && o.schema) cfg.responseSchema = o.schema;
    else if (o.schema) system += DalsSchema.guide(o.schema, o.hints);
    if (mode === 1) cfg.thinkingConfig = { thinkingBudget: 0 };
    else if (mode === 2) cfg.thinkingConfig = { thinkingLevel: 'low' };
    const body = { contents: [{ role: 'user', parts: [{ text: o.user }] }], generationConfig: cfg };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    const url = `${GEMINI}${encodeURIComponent(o.model)}:${o.stream ? 'streamGenerateContent?alt=sse&' : 'generateContent?'}key=${encodeURIComponent(o.apiKey)}`;
    const response = await fetchT(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: o.signal }, o.timeout);
    if (!response.ok) {
      const err = await errorFrom(response);
      if (response.status === 400 && mode < 4 && /thinking|invalid argument|schema/i.test(err.message)) return geminiRequest(o, mode + 1);
      if (response.status === 429 && o.onQuota && o.model !== FAST_MODEL) { o.onQuota(FAST_MODEL); return geminiRequest(Object.assign({}, o, { model: FAST_MODEL }), 0); }
      throw err;
    }
    modeFor[o.model] = mode;
    return { response, format: 'gemini' };
  }

  async function openaiRequest(o) {
    const response = await fetchT(o.endpoint, {
      method: 'POST',
      signal: o.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${o.apiKey}` },
      body: JSON.stringify({
        model: o.model,
        stream: !!o.stream,
        messages: [
          { role: 'system', content: (o.system || '') + (o.schema ? DalsSchema.guide(o.schema, o.hints) : '') },
          { role: 'user', content: o.user + '\nRespond ONLY with one valid raw JSON object.' }
        ],
        response_format: { type: 'json_object' },
        temperature: o.temperature
      })
    }, o.timeout);
    if (!response.ok) throw await errorFrom(response);
    return { response, format: 'openai' };
  }

  // o: { provider, apiKey, model, endpoint, system, user, schema, hints, stream, temperature, timeout, onQuota }
  function request(o) {
    o = Object.assign({ temperature: 0.85, timeout: 60000 }, o);
    return o.provider === 'gemini' ? geminiRequest(o) : openaiRequest(o);
  }

  // Non-streaming request that returns the parsed, schema-shaped object.
  async function requestJson(o) {
    const { response, format } = await request(Object.assign({}, o, { stream: false }));
    const data = await response.json();
    const text = format === 'gemini'
      ? ((data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || []).filter((p) => !p.thought).map((p) => p.text || '').join('')
      : (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    const parsed = DalsSchema.parse(text);
    return o.schema ? DalsSchema.normalize(o.schema, parsed) : parsed;
  }

  // Reads a streamed reply; calls onText(fullTextSoFar) as it grows; returns the full text.
  async function readStream(response, format, onText, stallMs = 45000) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let full = '', buf = '';
    while (true) {
      let stallT;
      const { value, done } = await Promise.race([
        reader.read(),
        new Promise((_, rej) => { stallT = setTimeout(() => rej(Object.assign(new Error(`The model stopped responding for ${stallMs / 1000} seconds.`), { kind: 'timeout' })), stallMs); })
      ]).finally(() => clearTimeout(stallT));
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const js = line.slice(6).trim();
        if (!js || js === '[DONE]') continue;
        let chunk; try { chunk = JSON.parse(js); } catch (e) { continue; }
        if (chunk.error) throw new Error(chunk.error.message || 'Stream error');
        const part = format === 'gemini'
          ? ((chunk.candidates && chunk.candidates[0] && chunk.candidates[0].content && chunk.candidates[0].content.parts) || []).filter((p) => !p.thought).map((p) => p.text || '').join('')
          : ((chunk.choices && chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content) || '');
        if (part) { full += part; if (onText) onText(full); }
      }
    }
    return full;
  }

  window.DalsNet = { fetchT, friendly, request, requestJson, readStream, FAST_MODEL, modeFor };
})();
