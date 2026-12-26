// ============================================================================
// voice.js — optional neural narrator (v20)
// Kokoro-82M, an open text-to-speech model, runs inside the browser: the model
// (~90 MB) downloads once from Hugging Face, then speech is generated locally.
// It runs in a worker so the game never stutters while a sentence is synthesised.
// Falls back to the system voice whenever anything is missing.
// ============================================================================
(function () {
  'use strict';
  const LIB = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
  const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
  const VOICES = [
    ['af_heart', 'Heart — warm, expressive (female)'],
    ['am_fenrir', 'Fenrir — deep, steady (male)'],
    ['am_michael', 'Michael — calm storyteller (male)'],
    ['bm_george', 'George — British (male)'],
    ['bf_emma', 'Emma — British (female)'],
    ['af_bella', 'Bella — bright (female)'],
  ];
  const WORKER_SRC = `
    let tts = null;
    self.onmessage = async (e) => {
      const m = e.data;
      try {
        if (m.type === 'load') {
          const { KokoroTTS } = await import(m.lib);
          const device = m.webgpu ? 'webgpu' : 'wasm';
          tts = await KokoroTTS.from_pretrained(m.model, { dtype: m.webgpu ? 'fp32' : 'q8', device, progress_callback: (p) => self.postMessage({ type: 'progress', p }) });
          self.postMessage({ type: 'ready', device });
        } else if (m.type === 'say') {
          const a = await tts.generate(m.text, { voice: m.voice, speed: m.speed || 1 });
          const pcm = a.audio; self.postMessage({ type: 'audio', id: m.id, pcm, rate: a.sampling_rate }, [pcm.buffer]);
        }
      } catch (err) { self.postMessage({ type: 'error', id: m.id, error: String(err && err.message || err) }); }
    };`;
  let worker = null, state = 'off', ready = null, ctx = null, nextId = 1; const waits = new Map();
  let session = 0, playing = null, paused = false;
  const status = (txt) => { const el = document.getElementById('neural-voice-status'); if (el) el.textContent = txt; };

  function load() {
    if (ready) return ready;
    state = 'loading'; status('Downloading the voice model (about 90 MB, only once)…');
    ready = new Promise((resolve, reject) => {
      try { worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })), { type: 'module' }); }
      catch (e) { state = 'failed'; status('This browser cannot run the neural voice.'); return reject(e); }
      const files = {};
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress' && m.p && m.p.status === 'progress' && m.p.total) {
          files[m.p.file] = [m.p.loaded, m.p.total]; let l = 0, t = 0; for (const k in files) { l += files[k][0]; t += files[k][1]; }
          status(`Downloading the voice model… ${Math.round(l / 1048576)} / ${Math.round(t / 1048576)} MB`);
        } else if (m.type === 'ready') { state = 'ready'; status(`Neural voice ready (${m.device === 'webgpu' ? 'graphics card' : 'processor'}).`); resolve(); }
        else if (m.type === 'audio') { const w = waits.get(m.id); waits.delete(m.id); if (w) w.ok(m); }
        else if (m.type === 'error') { const w = waits.get(m.id); if (w) { waits.delete(m.id); w.bad(new Error(m.error)); } else { state = 'failed'; status('Could not load the neural voice: ' + m.error); reject(new Error(m.error)); } }
      };
      worker.postMessage({ type: 'load', lib: LIB, model: MODEL, webgpu: false });
    });
    ready.catch(() => { ready = null; });
    return ready;
  }
  function synth(text, voice, speed) { const id = nextId++; return new Promise((ok, bad) => { waits.set(id, { ok, bad }); worker.postMessage({ type: 'say', id, text, voice, speed }); }); }
  function playPcm(m, my) {
    return new Promise((done) => {
      if (my !== session) return done();
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const buf = ctx.createBuffer(1, m.pcm.length, m.rate); buf.copyToChannel(m.pcm, 0);
      const src = ctx.createBufferSource(); src.buffer = buf;
      // a touch of room: the narrator sounds like he is in the inn, not in a headset
      const dry = ctx.createGain(), wet = ctx.createGain(), dl = ctx.createDelay(), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
      dry.gain.value = 1; wet.gain.value = 0.11; dl.delayTime.value = 0.045; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 2600;
      src.connect(dry).connect(ctx.destination); src.connect(dl); dl.connect(lp).connect(fb).connect(dl); lp.connect(wet).connect(ctx.destination);
      src.onended = () => { playing = null; done(); }; playing = src; src.start();
    });
  }
  // sentences are generated one ahead of playback, so there is no gap between them
  async function speak(chunks, opts) {
    const my = ++session; paused = false; if (ctx && ctx.state === 'suspended') ctx.resume();
    await load(); if (my !== session) return;
    const voice = (window.appState && appState.neuralVoice) || 'af_heart', speed = (window.appState && appState.ttsRate) || 0.95;
    let next = synth(chunks[0].t, voice, speed);
    for (let i = 0; i < chunks.length; i++) {
      let cur; try { cur = await next; } catch (e) { status('Voice error: ' + e.message); break; }
      if (my !== session) return;
      if (i + 1 < chunks.length) next = synth(chunks[i + 1].t, voice, speed);
      await playPcm(cur, my); if (my !== session) return;
      await new Promise((r) => setTimeout(r, chunks[i].gap || 120));
    }
    if (my === session && opts && opts.onEnd) opts.onEnd();
  }
  function stop() { session++; try { if (playing) playing.stop(); } catch (e) { /* */ } playing = null; paused = false; if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function pause() { if (!ctx) return; paused = !paused; if (paused) ctx.suspend(); else ctx.resume(); return paused; }
  async function preview() { try { await speak([{ t: 'The fire crackles low. Somewhere above, the old inn sign creaks in the wind, and the night is young.' }]); } catch (e) { /* status shows it */ } }
  function fillUi() {
    const s = document.getElementById('neural-voice-select'), e = document.getElementById('tts-engine-select'); if (!s || !window.appState) return;
    if (!s.options.length) s.innerHTML = VOICES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
    s.value = appState.neuralVoice || 'am_fenrir'; if (e) e.value = appState.ttsEngine || 'system';
  }
  window.addEventListener('load', fillUi);
  window.DalsVoice = { fillUi, load, speak, stop, pause, preview, VOICES, get state() { return state; } };
})();
