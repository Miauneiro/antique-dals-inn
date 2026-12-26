// ============================================================================
// aischema.js — one definition of every AI reply.
// The Gemini response schemas in ai.js are the single source of truth.
// From each schema this file derives:
//   - the "required" lists (every key is required; never written by hand)
//   - the key list given to models that run without a schema
//   - the check that cleans a reply into the exact shape the game expects
//   - tolerant JSON parsing of what the model sent
// ============================================================================
(function () {
  'use strict';

  // Marks every property of every object as required, recursively.
  function withRequired(schema) {
    if (!schema || typeof schema !== 'object') return schema;
    if (schema.properties) {
      schema.required = Object.keys(schema.properties);
      Object.values(schema.properties).forEach(withRequired);
    }
    if (schema.items) withRequired(schema.items);
    return schema;
  }

  // Short description of a schema, for prompts sent without a schema.
  function describe(schema, hints, path) {
    const h = hints && hints[path];
    if (h) return h;
    switch (schema.type) {
      case 'INTEGER': return schema.enum ? schema.enum.map((v) => JSON.stringify(v)).join('|') : 'int';
      case 'NUMBER': return 'number';
      case 'BOOLEAN': return 'bool';
      case 'STRING': return schema.enum ? (schema.enum.length > 8 ? `one of: ${schema.enum.join(', ')}` : schema.enum.map((v) => JSON.stringify(v)).join('|')) : 'string';
      case 'ARRAY': return `array of ${describe(schema.items, hints, path + '[]')}`;
      case 'OBJECT': return '{' + Object.entries(schema.properties).map(([k, v]) => `${k}: ${describe(v, hints, path ? path + '.' + k : k)}`).join(', ') + '}';
      default: return 'value';
    }
  }

  function guide(schema, hints) {
    const keys = Object.entries(schema.properties).map(([k, v]) => `${k} (${describe(v, hints, k)})`).join(', ');
    return `\nOUTPUT: respond with ONE JSON object only, no other text. Every key is required: ${keys}. Use "" / 0 / false / [] for keys that do not apply.`;
  }

  // Coerces a reply into the schema's shape. Missing keys get empty values,
  // wrong types are converted, a missing enum value becomes the first option.
  function normalize(schema, v) {
    switch (schema.type) {
      case 'STRING': {
        let s = v == null ? '' : Array.isArray(v) ? v.join(' ') : typeof v === 'object' ? '' : String(v);
        if (schema.enum) {
          const hit = schema.enum.find((e) => e.toLowerCase() === s.trim().toLowerCase());
          // fix the case of a known value; keep an unknown one as it was (the game maps it); default only when missing
          s = hit !== undefined ? hit : (s.trim() ? s : schema.enum[0]);
        }
        return s;
      }
      case 'INTEGER': { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : 0; }
      case 'NUMBER': { const n = Number(v); return Number.isFinite(n) ? n : 0; }
      case 'BOOLEAN': return v === true || v === 'true' || v === 1;
      case 'ARRAY': {
        let arr = v;
        if (arr == null || arr === '') arr = [];
        else if (!Array.isArray(arr)) arr = (typeof arr === 'string' && schema.items.type === 'STRING') ? arr.split(/\n\s*\n/) : [arr];
        arr = arr.filter((x) => x != null).map((x) => normalize(schema.items, x));
        if (schema.items.type === 'STRING') arr = arr.map((x) => x.trim()).filter(Boolean);
        return arr;
      }
      case 'OBJECT': {
        const src = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        const out = {};
        for (const [k, sub] of Object.entries(schema.properties)) out[k] = normalize(sub, src[k]);
        return out;
      }
      default: return v;
    }
  }

  // Tolerant JSON parse: strips code fences, escapes raw line breaks inside strings,
  // closes strings/brackets left open, drops trailing commas.
  function repair(t) {
    let out = '', inStr = false, esc = false; const stack = [];
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (inStr) {
        if (esc) { esc = false; out += c; }
        else if (c === '\\') { esc = true; out += c; }
        else if (c === '"') { inStr = false; out += c; }
        else if (c === '\n') out += '\\n';
        else if (c === '\r') out += '';
        else if (c === '\t') out += '\\t';
        else out += c;
      } else {
        if (c === '"') inStr = true;
        else if (c === '{') stack.push('}');
        else if (c === '[') stack.push(']');
        else if (c === '}' || c === ']') stack.pop();
        out += c;
      }
    }
    if (inStr) out += '"';
    out = out.replace(/,\s*$/, '').replace(/:\s*$/, ': ""');
    while (stack.length) out += stack.pop();
    return out.replace(/,\s*([\}\]])/g, '$1');
  }

  function parse(raw) {
    if (!raw || typeof raw !== 'string') throw new Error('The model sent an empty reply.');
    const cleaned = raw.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    try { return JSON.parse(cleaned); } catch (e1) { /* try to repair */ }
    const start = cleaned.indexOf('{');
    if (start === -1) throw new Error('The model replied without any JSON.');
    try { return JSON.parse(repair(cleaned.slice(start))); } catch (e2) { /* last attempt */ }
    const end = cleaned.lastIndexOf('}');
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (e3) {
      throw new Error('The model\'s reply was garbled JSON.');
    }
  }

  window.DalsSchema = { withRequired, guide, normalize, parse, repair };
})();
