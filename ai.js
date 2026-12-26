// ============================================================================

// ai.js — Multi-Provider LLM Streaming, JSON Repair, Image Gen & Reactive Audio

// ============================================================================

  // ---- waiting and errors --------------------------------------------------
  // One request at a time, with an elapsed clock and Cancel. A turn that was not
  // narrated yet lives in camp.pendingTurn (saved), so a reload cannot lose its roll.
  let turnJob = null, createJob = null;
  const turnLocked = () => !!(turnJob || (getActiveCampaign() || {}).pendingTurn);
  const cancelledError = () => Object.assign(new Error('Cancelled.'), { kind: 'cancel' });
  function waitClock(render) {
    const t0 = Date.now(), tick = () => render(Math.floor((Date.now() - t0) / 1000));
    const id = setInterval(tick, 500); tick();
    return () => clearInterval(id);
  }
  // settles with `work`, or at once when the player cancels (the late reply is ignored)
  function abortable(work, ctl) {
    work.catch(() => {});
    return new Promise((res, rej) => {
      if (ctl.signal.aborted) return rej(cancelledError());
      ctl.signal.addEventListener('abort', () => rej(cancelledError()));
      work.then(res, rej);
    });
  }
  function statusLine(id, after, cancelId, onCancel) {
    let el = document.getElementById(id);
    if (el) return el;
    el = document.createElement('div'); el.id = id; el.className = 'wait-line'; el.setAttribute('role', 'status');
    el.innerHTML = `<span class="wait-text"></span><button type="button" class="mini-btn" id="${cancelId}">Cancel</button>`;
    el.querySelector('button').addEventListener('click', onCancel);
    after.insertAdjacentElement('afterend', el);
    return el;
  }
  function turnClock(secs) {
    const job = turnJob; if (!job || !job.sending) return;
    const msg = job.writing ? 'Writing the story' : secs < 6 ? 'Waiting for the narrator' : secs < 15 ? 'The narrator is thinking' : secs < 30 ? 'Still waiting. Free models can be slow' : 'Very slow. Cancel keeps your roll';
    const line = statusLine('wait-status', document.getElementById('stream-body'), 'wait-cancel', () => turnJob && turnJob.ctl.abort());
    line.querySelector('.wait-text').textContent = `${msg} · ${secs} s`;
    let pill = document.getElementById('wait-pill');
    if (!pill) {
      pill = document.createElement('button'); pill.type = 'button'; pill.id = 'wait-pill'; document.body.appendChild(pill);
      pill.addEventListener('click', () => switchTab('story'));
    }
    pill.textContent = `Narrator writing · ${secs} s`;
    pill.hidden = document.getElementById('tab-story').classList.contains('active');
  }
  // the retry banner and the locked choices always follow the saved state
  function syncTurnUi() {
    const p = !turnJob && (getActiveCampaign() || {}).pendingTurn;
    document.body.classList.toggle('turn-locked', turnLocked());
    const banner = document.getElementById('retry-banner');
    if (!p) { banner.classList.remove('show'); return; }
    let drop = document.getElementById('retry-drop');
    if (!drop) {
      drop = document.createElement('button'); drop.type = 'button'; drop.id = 'retry-drop'; drop.className = 'mini-btn';
      drop.textContent = 'Change action'; drop.addEventListener('click', dropPendingTurn); banner.appendChild(drop);
    }
    // a rolled action can only be swapped after it failed twice, so Cancel is not a free reroll
    drop.hidden = !(p.fails > 1 || (p.actionMeta.isNoRoll && !p.preEngine && !p.before));
    document.getElementById('retry-msg').textContent = `${p.error || 'Your last action has not been narrated yet.'} Your action${p.actionMeta.isNoRoll ? ' is' : ' and roll are'} saved.`;
    const fresh = !banner.classList.contains('show');
    banner.classList.add('show');
    if (fresh) banner.scrollIntoView({ block: 'nearest' });
  }
  function dropPendingTurn() {
    const camp = getActiveCampaign(), p = camp.pendingTurn;
    if (!p || turnJob) return;
    const undo = p.preEngine || p.before;
    if (undo) { const pre = JSON.parse(undo); camp.hero = pre.hero; camp.combat = pre.combat; if (pre.worldClock) camp.worldClock = pre.worldClock; }
    delete camp.pendingTurn;
    saveAppState();
    renderAll();
  }
  // rewind and campaign switch call this: the reply in flight must not land
  function stopTurn() { if (turnJob) turnJob.ctl.abort(); }
  async function runTurnJob(work) {
    if (turnJob) { showToast('Still working on your last action.'); return; }
    turnJob = { ctl: new AbortController() };
    document.body.classList.add('turn-locked');
    try { await work(); } finally {
      if (turnJob.stopClock) turnJob.stopClock();
      turnJob = null;
      const pill = document.getElementById('wait-pill'); if (pill) pill.hidden = true;
      syncTurnUi();
    }
  }
  DalsHooks.on('afterRender', syncTurnUi);

  // OOC "Ask the GM" & Skill Respec Modal
  function openOocModal() {
    document.getElementById('ooc-reply-box').style.display = 'none';
    document.getElementById('ooc-modal').classList.add('open');
  }

  function closeOocModal() {
    document.getElementById('ooc-modal').classList.remove('open');
  }

  const OOC_RESPONSE_SCHEMA = DalsSchema.withRequired({
    type: "OBJECT",
    properties: {
      gmReply: { type: "STRING" },
      skillAdjustments: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            skillName: { type: "STRING" },
            delta: { type: "INTEGER" }
          }
        }
      },
      hpDelta: { type: "INTEGER" },
      currencyDelta: { type: "INTEGER" },
      updatedMemoryLedger: { type: "STRING" }
    }
  });


  async function submitOocQuery() {
    if (!appState.apiKey) {
      closeOocModal();
      showToast('Paste your free Gemini API key in Settings first!');
      switchTab('settings');
      return;
    }
    const q = document.getElementById('ooc-input').value.trim();
    if (!q) return;

    const btn = document.getElementById('ooc-send-btn');
    if (btn.disabled) return;
    btn.disabled = true;
    const stopClock = waitClock((s) => { btn.textContent = `Asking the GM · ${s} s`; });

    const camp = getActiveCampaign();
    const h = camp.hero;
    const prompt = `You are the Game Master for The Antique Dal's Inn responding OUT-OF-CHARACTER (OOC) to the player. Do NOT advance the story turn.
HERO: ${h.name} (${h.archetype}, Level ${h.level}, HP ${h.hp}/${h.maxHp}, ${h.currency} ${h.currencyName}).
SKILLS: ${JSON.stringify(h.skills)}
WORLD & MEMORY: ${camp.worldName} — ${camp.memoryLedger}
PLAYER OOC MESSAGE: "${q}"
Answer concisely in "gmReply". If the player requested a valid skill respec or tweak, populate "skillAdjustments" using ONLY valid skills (${VALID_SKILLS.join(', ')}).`;

    try {
      const res = await callUnifiedJsonLlm('', prompt, 0.5, OOC_RESPONSE_SCHEMA);

      if (Array.isArray(res.skillAdjustments)) {
        res.skillAdjustments.forEach(adj => {
          const norm = normalizeSkillName(adj.skillName);
          for (const front of Object.keys(h.skills)) {
            if (Object.prototype.hasOwnProperty.call(h.skills[front], norm)) {
              h.skills[front][norm] += Number(adj.delta || 0);
            }
          }
        });
      }
      if (res.hpDelta) h.hp = Math.max(1, Math.min(h.maxHp, h.hp + res.hpDelta));
      if (res.currencyDelta) h.currency = Math.max(0, h.currency + res.currencyDelta);
      if (res.updatedMemoryLedger) camp.memoryLedger = res.updatedMemoryLedger.slice(0, 1600);

      camp.entries.push({
        isOoc: true,
        oocQuestion: q,
        location: "OOC WHISPER",
        title: "GM Clarification",
        narrative: [res.gmReply]
      });

      document.getElementById('ooc-reply-text').textContent = res.gmReply;
      document.getElementById('ooc-reply-box').style.display = 'block';
      document.getElementById('ooc-input').value = '';
      saveAppState();
      renderAll();
    } catch (err) {
      document.getElementById('ooc-reply-text').textContent = `${DalsNet.friendly(err)} Your question is still in the box.`;
      document.getElementById('ooc-reply-box').style.display = 'block';
    } finally {
      stopClock();
      btn.disabled = false;
      btn.textContent = 'Send to GM';
    }
  }

  // Death Save & Inn Respawn Loop (0 HP Consequence)

  async function generateViaAiHorde(promptText, width, height) {
    const submitRes = await DalsNet.fetchT('https://aihorde.net/api/v2/generate/async', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': '0000000000',
        'Client-Agent': 'AntiqueDalsInn:1.2:github.com/Miauneiro'
      },
      body: JSON.stringify({
        prompt: `${promptText}, dark fantasy oil painting, rich chiaroscuro lighting, detailed brushwork, masterpiece, no text, no watermark ### blurry, low quality, deformed, cartoon, wireframe, geometric polygons`,
        params: {
          width: width,
          height: height,
          steps: 20,
          cfg_scale: 7,
          sampler_name: 'k_euler_a',
          n: 1
        },
        nsfw: false,
        censor_nsfw: true,
        r2: true
      })
    });
    const submitData = await submitRes.json();
    if (!submitRes.ok || !submitData.id) {
      throw new Error(submitData.message || 'AI Horde queue busy');
    }
    const jobId = submitData.id;
    for (let attempt = 0; attempt < 24; attempt++) {
      await new Promise(r => setTimeout(r, 3000));
      const checkRes = await DalsNet.fetchT(`https://aihorde.net/api/v2/generate/check/${jobId}`);
      const checkData = await checkRes.json();
      if (checkData.done) {
        const statusRes = await DalsNet.fetchT(`https://aihorde.net/api/v2/generate/status/${jobId}`);
        const statusData = await statusRes.json();
        const gen = statusData.generations && statusData.generations[0];
        if (gen && gen.img) return gen.img;
        throw new Error('No image returned by worker');
      }
    }
    throw new Error('Image queue timed out—try again in a moment');
  }

  async function callGeminiImageGen(promptText, aspectRatio) {
    const imgProv = appState.imageProvider || 'horde';
    const isWide = aspectRatio === '16:9';

    if (imgProv === 'gemini') {
      if (!appState.apiKey) throw new Error('Enter your Gemini API key in Settings first');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(appState.apiKey)}`;
      const response = await DalsNet.fetchT(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            imageConfig: { aspectRatio: aspectRatio || '1:1' }
          }
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error('Gemini API free tier has 0 image quota. Switch Image Engine to "AI Horde (Free)" in Settings!');
      }
      const parts = data.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find(p => p.inlineData && p.inlineData.data);
      if (!imgPart) throw new Error('No image returned');
      return `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`;
    }

    if (imgProv === 'openai') {
      if (!appState.apiKey) throw new Error('Enter your OpenAI API key in Settings first');
      const response = await DalsNet.fetchT('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${appState.apiKey}`
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt: promptText,
          size: isWide ? '1792x1024' : '1024x1024',
          response_format: 'b64_json'
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'OpenAI image error');
      return `data:image/png;base64,${data.data[0].b64_json}`;
    }

    // Default: Free AI Horde raster oil-painting generation (no polygons, no API key required)
    return await generateViaAiHorde(promptText, isWide ? 512 : 512, isWide ? 320 : 512);
  }

  function compressDataUrl(dataUrl, maxW, maxH) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxW;
        canvas.height = maxH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, maxW, maxH);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch (e) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async function generateAiPortrait() {
    const camp = getActiveCampaign();
    const h = camp.hero;
    const btn = document.getElementById('paint-portrait-btn');
    btn.disabled = true;
    btn.textContent = '⏳ Painting (10–25s)...';
    showToast('🎨 Painting raster portrait...');
    try {
      const prompt = `Dark fantasy RPG character portrait of ${h.name}, ${h.archetype}. ${h.bio}. Moody emerald and warm torchlight rim lighting.`;
      const rawUrl = await callGeminiImageGen(prompt, "1:1");
      camp.avatar = await compressDataUrl(rawUrl, 256, 256);
      saveAppState();
      renderAll();
      showToast(`Painted portrait for ${h.name}!`);
    } catch (err) {
      showToast(`Portrait Error: ${DalsNet.friendly(err)}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '🎨 Paint AI Portrait';
    }
  }

  async function paintScene(entryIdx) {
    const camp = getActiveCampaign();
    const entry = camp.entries[entryIdx];
    if (!entry) return;
    showToast('🎨 Painting raster scene (10–25s)...');
    try {
      const prompt = `Dark fantasy RPG scene: ${entry.title} (${entry.location}) in ${camp.worldName}. ${entry.narrative.join(' ').slice(0, 260)}.`;
      const rawUrl = await callGeminiImageGen(prompt, "16:9");
      entry.imageUrl = await compressDataUrl(rawUrl, 512, 288);
      entryHtmlCache.clear();
      saveAppState();
      renderAll();
      showToast('Scene painted!');
    } catch (err) {
      showToast(`Scene Paint Error: ${DalsNet.friendly(err)}`);
    }
  }

  async function paintCodexEntry(kind, idx) {
    const camp = getActiveCampaign();
    const list = kind === 'beast' ? camp.beastpedia : camp.characterpedia;
    const item = list[idx];
    if (!item) return;
    showToast(`🎨 Painting ${item.name} (10–25s)...`);
    try {
      const prompt = item.visualPrompt || `${kind === 'beast' ? 'Dark fantasy monster' : 'Fantasy RPG character portrait'} of ${item.name}: ${item.summary}`;
      const rawUrl = await callGeminiImageGen(prompt, "1:1");
      item.imageUrl = await compressDataUrl(rawUrl, 240, 240);
      saveAppState();
      renderAll();
      showToast(`Painted ${item.name}!`);
    } catch (err) {
      showToast(`Art Error: ${DalsNet.friendly(err)}`);
    }
  }

  // Procedural Web Audio Ambient Soundscape + Custom TTS Voice Picker
  let ambientCtx = null;
  let ambientMasterGain = null;


  // --- Narrator voice: rank what the device offers, so the default is the best one, not the first ---
  const BAD_VOICE = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred\b|junior|kathy|ralph|espeak|hysterical|deranged|pipe|princess|grandma|grandpa|rocko|shelley|flo\b|eddy|reed\b|sandy/i;
  const NARRATOR_NAMES = /ryan|thomas|george|arthur|oliver|guy|davis|daniel|brian|christopher|eric|roger|aaron|james|alex\b|jason/i;
  function rankVoice(v) {
    const n = `${v.name} ${v.voiceURI}`; let s = 0;
    if (/natural|neural|online/i.test(n)) s += 120; if (/premium|enhanced|siri|studio|wavenet|journey/i.test(n)) s += 70; if (/google/i.test(n)) s += 45;
    if (/^en/i.test(v.lang)) s += 40; if (/en-(gb|ie|au)/i.test(v.lang)) s += 6; if (NARRATOR_NAMES.test(v.name)) s += 12;
    if (BAD_VOICE.test(n)) s -= 300; if (/compact/i.test(n)) s -= 40; if (/microsoft (david|zira|mark|hazel) /i.test(n) && !/online|natural/i.test(n)) s -= 10;
    if (v.localService === false && !/google/i.test(n)) s += 8;
    return s;
  }
  function bestVoice() { const vs = (window.speechSynthesis.getVoices() || []).filter(v => !BAD_VOICE.test(v.name)); return vs.sort((a, b) => rankVoice(b) - rankVoice(a))[0] || null; }
  function populateTtsVoices() {
    if (!('speechSynthesis' in window)) return;
    const sel = document.getElementById('tts-voice-select');
    const voices = window.speechSynthesis.getVoices();
    if (!sel || !voices || voices.length === 0) return;
    const cur = appState.ttsVoiceUri || '';
    const ranked = voices.filter(v => rankVoice(v) > -100).sort((a, b) => rankVoice(b) - rankVoice(a));
    const top = ranked[0];
    sel.innerHTML = `<option value="">Automatic (best on this device${top ? ': ' + top.name : ''})</option>`;
    ranked.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${/natural|neural|online|premium|enhanced|google/i.test(v.name) ? '★ ' : ''}${v.name} (${v.lang})`;
      if (v.voiceURI === cur) opt.selected = true;
      sel.appendChild(opt);
    });
    const r = document.getElementById('tts-rate'); if (r) r.value = String(appState.ttsRate || 0.95);
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = populateTtsVoices;
    populateTtsVoices();
  }

  let ambientMood = 'marsh';
  let combatPulseTimer = null;

  function updateAmbientMood(camp) {
    if (!camp) return;
    let nextMood = 'marsh';
    if (camp.combat && camp.combat.active && camp.combat.enemyHp > 0) {
      nextMood = 'combat';
    } else {
      const loc = ((camp.currentLocation || '') + ' ' + (camp.worldClock?.weather || '')).toLowerCase();
      if (loc.includes('tavern') || loc.includes('inn') || loc.includes('square') || loc.includes('hearth')) {
        nextMood = 'tavern';
      } else {
        nextMood = 'marsh';
      }
    }
    if (nextMood !== ambientMood) {
      ambientMood = nextMood;
      if (appState.ambientOn && ambientCtx) {
        stopAmbientEngine();
        ambientCtx = null;
        startAmbientEngine();
      }
    }
  }

  function startAmbientEngine() {
    try {
      if (!ambientCtx) {
        ambientCtx = new (window.AudioContext || window.webkitAudioContext)();
        ambientMasterGain = ambientCtx.createGain();
        ambientMasterGain.gain.value = ambientMood === 'combat' ? 0.065 : 0.045;
        ambientMasterGain.connect(ambientCtx.destination);

        const bufferSize = ambientCtx.sampleRate * 3;
        const noiseBuffer = ambientCtx.createBuffer(1, bufferSize, ambientCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + (0.02 * white)) / 1.02;
          lastOut = output[i];
          // Add warm hearth crackle pops in tavern mode
          if (ambientMood === 'tavern' && Math.random() < 0.0008) {
            output[i] += (Math.random() * 0.9 - 0.45);
          }
          output[i] *= 2.4;
        }
        const whiteNoise = ambientCtx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ambientCtx.createBiquadFilter();
        filter.type = ambientMood === 'tavern' ? 'bandpass' : 'lowpass';
        filter.frequency.value = ambientMood === 'tavern' ? 420 : ambientMood === 'combat' ? 160 : 270;

        whiteNoise.connect(filter);
        filter.connect(ambientMasterGain);
        whiteNoise.start(0);

        if (combatPulseTimer) clearInterval(combatPulseTimer);
        if (ambientMood === 'combat') {
          combatPulseTimer = setInterval(() => {
            if (!ambientCtx || ambientCtx.state !== 'running') return;
            const osc = ambientCtx.createOscillator();
            const g = ambientCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(68, ambientCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(38, ambientCtx.currentTime + 0.25);
            g.gain.setValueAtTime(0.09, ambientCtx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ambientCtx.currentTime + 0.28);
            osc.connect(g);
            g.connect(ambientCtx.destination);
            osc.start();
            osc.stop(ambientCtx.currentTime + 0.28);
          }, 1100);
        }
      }
      if (ambientCtx.state === 'suspended') ambientCtx.resume();
    } catch (e) {}
  }

  function stopAmbientEngine() {
    try {
      if (combatPulseTimer) { clearInterval(combatPulseTimer); combatPulseTimer = null; }
      if (ambientCtx && ambientCtx.state === 'running') ambientCtx.suspend();
    } catch (e) {}
  }

  function toggleAmbientAudio(forceVal) {
    appState.ambientOn = (typeof forceVal === 'boolean') ? forceVal : !appState.ambientOn;
    if (appState.ambientOn) {
      updateAmbientMood(getActiveCampaign());
      startAmbientEngine();
      showToast(`Ambient soundscape (${ambientMood}) enabled`);
    } else {
      stopAmbientEngine();
      showToast('Ambient soundscape muted');
    }
    saveAppState();
    renderAll();
  }

  let ttsSession = 0, ttsIdx = -1, ttsPaused = false;
  function ttsBar(show) {
    let bar = document.getElementById('tts-bar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'tts-bar';
      bar.innerHTML = '<span class="tts-dot"></span><span id="tts-bar-label">Reading aloud</span><button type="button" id="tts-pause" onclick="pauseTts()">Pause</button><button type="button" onclick="stopTts()">Stop</button>';
      document.body.appendChild(bar);
    }
    bar.classList.toggle('show', !!show);
  }
  function stopTts() {
    ttsSession++; ttsIdx = -1; ttsPaused = false;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (window.DalsVoice) DalsVoice.stop();
    ttsBar(false);
    const b = document.getElementById('tts-btn'); if (b) b.classList.remove('speaking');
  }
  function pauseTts() {
    if (!('speechSynthesis' in window)) return;
    ttsPaused = !ttsPaused;
    if (appState.ttsEngine === 'neural' && window.DalsVoice) DalsVoice.pause();
    else if (ttsPaused) window.speechSynthesis.pause(); else window.speechSynthesis.resume();
    const p = document.getElementById('tts-pause'); if (p) p.textContent = ttsPaused ? 'Resume' : 'Pause';
  }
  function toggleTtsNarration(forceVal) {
    // The header button now means "stop reading right now" while something is being read; otherwise it flips auto-narration.
    if (typeof forceVal !== 'boolean' && ttsIdx >= 0) { stopTts(); return; }
    appState.ttsOn = (typeof forceVal === 'boolean') ? forceVal : !appState.ttsOn;
    if (!appState.ttsOn) {
      stopTts();
    } else {
      const camp = getActiveCampaign();
      speakEntry(camp.entries.length - 1);
    }
    saveAppState();
    renderAll();
  }
  function setTtsRate(v) { appState.ttsRate = Math.max(0.6, Math.min(1.4, parseFloat(v) || 0.95)); saveAppState(); }
  // Sentences are queued one at a time: browsers cut long utterances short, and a stop then takes effect at once.
  function ttsChunks(text) {
    const parts = String(text).replace(/\s+/g, ' ').match(/[^.!?…;:]+[.!?…;:]*["')\]]*\s*/g) || [text];
    const out = []; let cur = '';
    parts.forEach(p => { if ((cur + p).length > 190 && cur) { out.push(cur.trim()); cur = p; } else cur += p; });
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function speakEntry(idx) {
    if (!('speechSynthesis' in window)) {
      showToast('Speech narration not supported on this browser');
      return;
    }
    if (ttsIdx === idx) { stopTts(); return; }   // tapping the same entry again stops it
    const camp = getActiveCampaign();
    const entry = camp.entries[idx];
    if (!entry) return;
    window.speechSynthesis.cancel();
    const my = ++ttsSession; ttsIdx = idx; ttsPaused = false;
    const synth = window.speechSynthesis;
    let voice = null;
    if (appState.ttsVoiceUri) voice = synth.getVoices().find(x => x.voiceURI === appState.ttsVoiceUri) || null;
    if (!voice) voice = bestVoice();
    const lines = [`${entry.title}.`, ...(entry.narrative || [])];
    const queue = []; lines.forEach((l, i) => ttsChunks(l).forEach((c, j, arr) => queue.push({ t: c, gap: j === arr.length - 1 ? (i === 0 ? 450 : 320) : 90 })));
    if (appState.ttsEngine === 'neural' && window.DalsVoice) {
      ttsBar(true); const bn = document.getElementById('tts-btn'); if (bn) bn.classList.add('speaking');
      DalsVoice.speak(queue, { onEnd: () => { if (my === ttsSession) { ttsIdx = -1; ttsBar(false); } } }).catch(() => { appState.ttsEngine = 'system'; saveAppState(); showToast('Neural voice unavailable, using the system voice'); ttsIdx = -1; speakEntry(idx); });
      return;
    }
    let n = 0;
    const next = () => {
      if (my !== ttsSession) return;
      if (n >= queue.length) { ttsIdx = -1; ttsBar(false); return; }
      const q = queue[n++]; const u = new SpeechSynthesisUtterance(q.t);
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      u.rate = appState.ttsRate || 0.95; u.pitch = voice && /natural|neural|online|google|premium|enhanced/i.test(voice.name) ? 0.96 : 0.88;
      u.onend = () => { setTimeout(next, q.gap); };
      u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') return; setTimeout(next, 0); };
      synth.speak(u);
    };
    ttsBar(true); const b = document.getElementById('tts-btn'); if (b) b.classList.add('speaking');
    const p = document.getElementById('tts-pause'); if (p) p.textContent = 'Pause';
    next();
  }

  // Worlds & Character Creator Modal

  const CHOICE_ITEM_SCHEMA = DalsSchema.withRequired({
    type: "OBJECT",
    properties: {
      front: { type: "STRING", enum: ["No Roll", "Brute", "Thief", "Magician", "Silver Tongue", "Spirit & Holy"] },
      skill: { type: "STRING", enum: ["No Roll", ...VALID_SKILLS] },
      dc: { type: "INTEGER" },
      text: { type: "STRING" },
      combatAction: { type: "STRING", enum: ["none", "attack", "attack_gap"] }
    }
  });

  const NEW_CAMPAIGN_SCHEMA = DalsSchema.withRequired({
    type: "OBJECT",
    properties: {
      worldName: { type: "STRING" },
      worldLore: { type: "STRING" },
      startingLocation: { type: "STRING" },
      startingWeather: { type: "STRING" },
      memoryLedger: { type: "STRING" },
      heroName: { type: "STRING" },
      archetype: { type: "STRING" },
      bio: { type: "STRING" },
      maxHp: { type: "INTEGER" },
      currencyName: { type: "STRING" },
      currency: { type: "INTEGER" },
      ambitionTitle: { type: "STRING" },
      tracks: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            key: { type: "STRING" },
            label: { type: "STRING" },
            val: { type: "INTEGER" },
            color: { type: "STRING", enum: ["hp", "purple", "blue", "gold"] }
          }
        }
      },
      bruteSkills: {
        type: "OBJECT",
        properties: { "Ranged": { type: "INTEGER" }, "One Handed": { type: "INTEGER" }, "Two Handed": { type: "INTEGER" } }
      },
      thiefSkills: {
        type: "OBJECT",
        properties: { "Acrobatics": { type: "INTEGER" }, "Sleight Of Hand": { type: "INTEGER" }, "Stealth": { type: "INTEGER" }, "Lockpicking": { type: "INTEGER" } }
      },
      magicianSkills: {
        type: "OBJECT",
        properties: { "Destruction": { type: "INTEGER" }, "Regeneration": { type: "INTEGER" }, "Necromancy": { type: "INTEGER" }, "Alteration": { type: "INTEGER" }, "Bloodmancy": { type: "INTEGER" }, "Illusion": { type: "INTEGER" } }
      },
      silverSkills: {
        type: "OBJECT",
        properties: { "Deception": { type: "INTEGER" }, "Persuasion": { type: "INTEGER" }, "Performance": { type: "INTEGER" }, "Intimidation": { type: "INTEGER" }, "Seduction": { type: "INTEGER" }, "Bartering": { type: "INTEGER" } }
      },
      sacredSkills: {
        type: "OBJECT",
        properties: { "Aura Mastery": { type: "INTEGER" }, "Spirit Power": { type: "INTEGER" }, "Holy Power": { type: "INTEGER" }, "Sanctification": { type: "INTEGER" } }
      },
      equipped: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            name: { type: "STRING" },
            sub: { type: "STRING" },
            stat: { type: "STRING" },
            acBonus: { type: "INTEGER" },
            bonusSkill: { type: "STRING" },
            bonusVal: { type: "INTEGER" }
          }
        }
      },
      spells: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            name: { type: "STRING" },
            desc: { type: "STRING" },
            healDice: { type: "INTEGER" },
            skillBonus: { type: "STRING" }
          }
        }
      },
      inventory: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            name: { type: "STRING" },
            desc: { type: "STRING" },
            qty: { type: "INTEGER" },
            healPct: { type: "NUMBER" }
          }
        }
      },
      companionName: { type: "STRING" },
      companionRole: { type: "STRING" },
      companionDesc: { type: "STRING" },
      questTitle: { type: "STRING" },
      questDesc: { type: "STRING" },
      npcName: { type: "STRING" },
      npcDesc: { type: "STRING" },
      openingLocation: { type: "STRING" },
      openingTitle: { type: "STRING" },
      openingNarrative: { type: "ARRAY", items: { type: "STRING" } },
      choices: { type: "ARRAY", items: CHOICE_ITEM_SCHEMA }
    }
  });

  // what was typed for a new tale survives a reload or a failed attempt
  const TALE_DRAFT_KEY = 'dals_new_tale_draft';
  const TALE_FIELDS = ['new-char-name', 'new-char-class', 'new-char-concept'];
  function saveTaleDraft() {
    try { localStorage.setItem(TALE_DRAFT_KEY, JSON.stringify(TALE_FIELDS.map((id) => document.getElementById(id).value))); } catch (e) { /* draft only */ }
  }
  try { (JSON.parse(localStorage.getItem(TALE_DRAFT_KEY)) || []).forEach((v, i) => { document.getElementById(TALE_FIELDS[i]).value = v; }); } catch (e) { /* draft only */ }

  async function generateNewCampaign() {
    if (!appState.apiKey) {
      closeWorldsModal();
      showToast('Paste your free Gemini API key in Settings first!');
      switchTab('settings');
      return;
    }

    const nameInput = document.getElementById('new-char-name').value.trim();
    const classInput = document.getElementById('new-char-class').value.trim();
    const conceptInput = document.getElementById('new-char-concept').value.trim();
    const modeInput = (document.getElementById('new-campaign-mode') || {}).value === 'realistic' ? 'realistic' : 'story';
    const btn = document.getElementById('create-world-btn');
    if (createJob) return;

    btn.disabled = true;
    btn.textContent = '⏳ Forging World & Character...';
    saveTaleDraft();
    const job = createJob = new AbortController();
    const line = statusLine('create-status', btn, 'create-cancel', () => createJob && createJob.abort());
    const say = (text, busy) => { line.querySelector('.wait-text').textContent = text; line.querySelector('button').hidden = !busy; };
    const show = () => line.scrollIntoView({ block: 'nearest' });
    const stopClock = waitClock((s) => say(`${s < 20 ? 'Creating your hero and world' : 'Still creating. This can take a minute'} · ${s} s`, true));

    const targetChoiceCount = Math.random() < 0.5 ? 3 : 4;
    const prompt = `Create a brand-new, richly detailed solo RPG campaign in the "${selectedGenre}" genre for The Antique Dal's Inn rules.${/Classic Fantasy/i.test(selectedGenre) ? ' The world should feel like a whole Earth in miniature: coasts and farmland, bustling towns, deserts, mountains, forests and marshes, with cheerful, sad, comic and dangerous places side by side. Do not make everything grim.' : ''}
USER INPUTS:
- Name: ${nameInput || "Invent a memorable fitting name"}
- Archetype/Class: ${classInput || "Invent an evocative original class/archetype"}
- Concept/Backstory/World Seed: ${conceptInput || "Surprise me with an original, atmospheric world, personal ambition, and immediate gripping opening hook."}
Customize skill modifiers (-2 to +6). Provide ${targetChoiceCount} choices: choices[0] MUST have front="No Roll" and skill="No Roll", and choices[1..${targetChoiceCount - 1}] MUST use ${targetChoiceCount - 1} distinct fronts.`;

    say('Creating your hero and world · 0 s', true); show();
    try {
      const gen = await abortable(callUnifiedJsonLlm('', prompt, 0.9, undefined, job.signal), job);
      const colors = [
        ["#1e1b4b", "#090d16", "#c084fc"],
        ["#3b1d14", "#120907", "#f59e0b"],
        ["#0f293a", "#07111a", "#60a5fa"],
        ["#133834", "#091514", "#2dd4bf"]
      ];
      const pal = colors[appState.campaigns.length % colors.length];

      const newCamp = hydrateCampaignDefaults({
        id: 'camp_' + Date.now(),
        worldName: gen.worldName,
        genre: selectedGenre,
        worldLore: gen.worldLore,
        worldClock: { day: 1, timeOfDay: "Morning", weather: gen.startingWeather || "Overcast" },
        currentLocation: gen.startingLocation || gen.openingTitle,
        locations: [{ name: gen.startingLocation || gen.openingTitle, note: "Starting landmark" }],
        memoryLedger: gen.memoryLedger,
        avatar: makeAvatarSvg(gen.heroName, pal[0], pal[1], pal[2]),
        round: 1,
        mode: modeInput,
        combat: DalsEngine.bridge.emptyCombat(),
        merchant: null,
        hero: {
          name: gen.heroName,
          archetype: gen.archetype,
          bio: gen.bio,
          level: 1,
          hp: gen.maxHp || 26,
          maxHp: gen.maxHp || 26,
          xp: 0,
          maxXp: calcMaxXpForLevel(1),
          baseAc: 10,
          ac: 10,
          currencyName: gen.currencyName || "Crowns",
          currency: gen.currency ?? 15,
          conditions: [],
          ambitionTitle: gen.ambitionTitle,
          tracks: gen.tracks || [],
          skills: {
            Brute: gen.bruteSkills,
            Thief: gen.thiefSkills,
            Magician: gen.magicianSkills,
            "Silver Tongue": gen.silverSkills,
            "Spirit & Holy": gen.sacredSkills || { "Aura Mastery": 2, "Spirit Power": 2, "Holy Power": 2, "Sanctification": 1 }
          },
          skillXp: {}
        },
        equipped: (gen.equipped || []).map((eq, idx) => ({
          ...eq,
          color: idx === 0 ? 'var(--gold)' : idx === 1 ? 'var(--blue)' : 'var(--muted)'
        })),
        spells: gen.spells || [],
        inventory: (gen.inventory || []).map(it => ({ ...it, equipSlot: '' })),
        companions: gen.companionName ? [{ name: gen.companionName, role: gen.companionRole || "Companion", level: 1, xp: 0, maxXp: 20, status: "Loyal", traits: ["Keen Senses (+1 Trap Sense)"], desc: gen.companionDesc }] : [],
        quests: [{ id: "q1", status: "active", title: gen.questTitle, desc: gen.questDesc }],
        beastpedia: [],
        characterpedia: gen.npcName ? [{
          id: 'char_start',
          name: gen.npcName,
          tier: 2,
          attitude: 'Curious',
          trust: 50,
          isPartner: false,
          locationFound: gen.startingLocation || gen.worldName,
          summary: gen.npcDesc,
          stats: 'Unlocks if recruited to party',
          visualPrompt: `Fantasy RPG portrait of ${gen.npcName}: ${gen.npcDesc}`,
          imageUrl: ''
        }] : [],
        highlightTerms: {
          hero: [gen.heroName, gen.companionName].filter(Boolean),
          npc: [gen.npcName].filter(Boolean),
          lore: [gen.worldName, ...(gen.equipped || []).map(e => e.name)].filter(Boolean)
        },
        entries: [{
          location: gen.openingLocation,
          title: gen.openingTitle,
          imageUrl: "",
          action: null,
          narrative: gen.openingNarrative
        }],
        choices: (gen.choices || []).slice(0, targetChoiceCount),
        historySnapshots: []
      });

      recalculateAc(newCamp);
      stopTurn();
      stopClock(); line.remove();
      try { localStorage.removeItem(TALE_DRAFT_KEY); } catch (e) { /* draft only */ }
      appState.campaigns.unshift(newCamp);
      appState.activeCampaignId = newCamp.id;
      entryHtmlCache.clear();
      saveAppState();
      renderAll();
      closeWorldsModal();
      switchTab('story');
      document.getElementById('new-char-name').value = '';
      document.getElementById('new-char-class').value = '';
      document.getElementById('new-char-concept').value = '';
      showToast(`Created ${newCamp.hero.name} in ${newCamp.worldName}!`);
      if (appState.ttsOn) speakEntry(0);
    } catch (err) {
      stopClock();
      say(err.kind === 'cancel' ? 'Cancelled. Nothing was created.' : `${DalsNet.friendly(err)} What you typed is kept.`, false);
      show();
    } finally {
      createJob = null;
      btn.disabled = false;
      btn.textContent = '🎲 Generate Character & World (Round 1)';
    }
  }

  // Dice Audio & Animation

  function playDiceSound(isCrit) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isCrit ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isCrit ? 520 : 280, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(isCrit ? 880 : 140, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch (e) {}
  }

  // the 3D dice in visuals.js is used when available; this text version is the fallback
  function runDiceAnimation(skillName, mod, dc, presetNat) { return DalsHooks.use('rollDice', runDiceAnimationBasic, skillName, mod, dc, presetNat); }
  function runDiceAnimationBasic(skillName, mod, dc, presetNat) {
    return new Promise((resolve) => {
      const modal = document.getElementById('dice-modal');
      const shape = document.getElementById('d20-shape');
      const title = document.getElementById('dice-skill-title');
      const math = document.getElementById('dice-math');
      const verdict = document.getElementById('dice-verdict');

      title.textContent = `${skillName} Check (DC ${dc})`;
      math.textContent = 'Rolling d20...';
      verdict.textContent = '';
      shape.classList.add('rolling');
      modal.classList.add('open');

      let ticks = 0;
      const interval = setInterval(() => {
        shape.textContent = Math.floor(Math.random() * 20) + 1;
        ticks++;
        if (ticks >= 10) {
          clearInterval(interval);
          shape.classList.remove('rolling');
          const nat = presetNat || (Math.floor(Math.random() * 20) + 1);
          const total = nat + mod;
          const isCritSuccess = nat === 20;
          const isCritFail = nat === 1;
          const success = isCritSuccess || (!isCritFail && total >= dc);

          shape.textContent = nat;
          const sign = mod >= 0 ? `+ ${mod}` : `- ${Math.abs(mod)}`;
          math.textContent = `d20 (${nat}) ${sign} = ${total} vs DC ${dc}`;

          if (isCritSuccess) {
            verdict.textContent = 'NATURAL 20 · CRITICAL SUCCESS!';
            verdict.style.color = 'var(--gold)';
          } else if (isCritFail) {
            verdict.textContent = 'NATURAL 1 · CRITICAL FAILURE';
            verdict.style.color = 'var(--red)';
          } else if (success) {
            verdict.textContent = 'SUCCESS';
            verdict.style.color = 'var(--emerald)';
          } else {
            verdict.textContent = 'FAILURE';
            verdict.style.color = 'var(--red)';
          }

          playDiceSound(isCritSuccess);
          setTimeout(() => {
            modal.classList.remove('open');
            resolve({ nat, mod, total, dc, success, isCritSuccess, isCritFail });
          }, 1150);
        }
      }, 65);
    });
  }

  async function selectChoice(index) {
    const camp = getActiveCampaign();
    const ch = camp.choices[index];
    if (!ch) return;
    await prepareAndExecuteTurn(ch.text, ch.front, ch.skill, ch.dc || 12, ch.presetNat || null, ch.combatAction || 'none');
  }

  async function submitCustomAction() {
    const input = document.getElementById('custom-input');
    const text = input.value.trim();
    if (!text || turnLocked()) return;
    const skill = document.getElementById('custom-skill').value;
    const dcVal = Number(document.getElementById('custom-dc')?.value || 13);
    input.value = '';
    input.blur();
    await prepareAndExecuteTurn(text, skill === 'No Roll' ? 'No Roll' : 'Custom', skill, dcVal, null);
  }

  async function prepareAndExecuteTurn(...args) {
    if (turnLocked()) { showToast(turnJob ? 'Still working on your last action.' : 'Retry your last action first.'); return; }
    await runTurnJob(() => prepareTurn(...args));
  }

  // staged: optional function that applies engine effects (a night's rest) once the turn is sure to run, and returns the text for the AI
  async function prepareTurn(actionText, front, skillName, dc, presetNat, combatAction = 'none', staged = null) {
    if (!appState.apiKey) {
      showToast('Paste your API key in Settings first!');
      switchTab('settings');
      return;
    }

    const camp = getActiveCampaign();
    const isNoRoll = front === 'No Roll' || skillName === 'No Roll';
    const cleanSkill = isNoRoll ? 'No Roll' : normalizeSkillName(skillName);
    let rollSummary = 'No Roll (Automatic / Narrative Action)';
    let actionMeta = { text: actionText, isNoRoll: true, success: true, badge: 'No Roll' };
    let skillXpAwarded = 0;
    let isCritSuccess = false;
    let isFail = false;
    if (camp.heroDead) { showToast('This hero has fallen. Rewind or start a new tale.'); return; }
    const bridge = DalsEngine.bridge;
    bridge.useCampaign(camp);
    const inFight = bridge.inCombat(camp);
    const isAttack = inFight && (combatAction === 'attack' || combatAction === 'attack_gap');
    const preEngine = inFight ? JSON.stringify({ hero: camp.hero, combat: camp.combat }) : null;
    let engineResult = null;

    if (inFight && combatAction === 'auto_resolve') {
      engineResult = bridge.resolveFight(camp);
      isFail = engineResult.outcome !== 'victory';
      rollSummary = `Quick fight resolved by the rules engine (see ENGINE COMBAT RESULT).`;
      actionMeta = {
        text: actionText,
        isNoRoll: true,
        success: !isFail,
        badge: isFail ? 'Went wrong' : `Done · ${engineResult.rounds} exchanges`
      };
    } else if (isAttack) {
      engineResult = bridge.resolveRound(camp, combatAction);
      const pa = engineResult.playerAttack;
      const label = combatAction === 'attack_gap' && pa.action.targeted ? 'Aimed Strike' : 'Attack';
      await runDiceAnimation(label, pa.ratings.attack, pa.rolls.defender + pa.ratings.defence + 1, pa.rolls.attacker);
      isCritSuccess = pa.critical === 'success';
      isFail = !pa.hit;
      rollSummary = `Attack resolved by the rules engine (see ENGINE COMBAT RESULT).`;
      actionMeta = {
        text: actionText,
        isNoRoll: false,
        success: pa.hit,
        badge: pa.hit ? `Hit · ${pa.damage} dmg` : 'Miss'
      };
    } else if (!isNoRoll) {
      const mod = getTotalSkillModifier(camp, cleanSkill);
      const res = await runDiceAnimation(cleanSkill, mod, dc, presetNat);
      isCritSuccess = res.isCritSuccess;
      isFail = !res.success;
      rollSummary = `${cleanSkill} check: d20 (${res.nat}) + (${mod}) = ${res.total} vs DC ${dc} -> ${res.isCritSuccess ? 'CRITICAL SUCCESS (Nat 20)' : res.success ? 'SUCCESS' : 'FAILURE — MUST ESCALATE THREAT / CONSEQUENCE'}`;
      actionMeta = {
        text: actionText,
        isNoRoll: false,
        success: res.success,
        badge: res.isCritSuccess ? `Nat 20 (${res.total})` : `${res.success ? 'Success' : 'Fail'} (${res.total}/${dc})`
      };
      skillXpAwarded = res.isCritSuccess ? 3 : res.success ? 2 : 1;
    }

    // In a fight, the enemy acts every turn, whatever the hero did.
    if (inFight && !engineResult) engineResult = bridge.resolveRound(camp, 'none');
    if (engineResult && engineResult.gains) {
      const g = bridge.describeGains(engineResult.gains);
      if (g) setTimeout(() => showToast(`📈 ${g}`), 400);
    }

    const before = staged ? JSON.stringify({ hero: camp.hero, combat: camp.combat, worldClock: camp.worldClock }) : null;
    if (staged) actionText = staged();

    camp.pendingTurn = {
      campaignId: camp.id,
      actionText,
      skillName: cleanSkill,
      rollSummary,
      actionMeta,
      skillXpAwarded,
      isCritSuccess,
      isFail,
      engineText: engineResult ? engineResult.promptText : '',
      engineOutcome: engineResult ? engineResult.outcome : null,
      preEngine,
      before
    };

    saveAppState();
    await dispatchTurnRequest();
  }

  async function retryPendingTurn() {
    if (!getActiveCampaign().pendingTurn) return;
    await runTurnJob(dispatchTurnRequest);
  }

  function getPersonaPrompt(personaKey) {
    switch (personaKey) {
      case 'heroic':
        return "GM VOICE: Epic, mythic, and emotionally resonant high-fantasy narrator.";
      case 'eldritch':
        return "GM VOICE: Unsettling cosmic-horror narrator. Emphasize sensory dread and uncanny details.";
      case 'storyteller':
        return STORYTELLER_VOICE;
      case 'noir':
        return "GM VOICE: Hardboiled, cynical noir narrator. Short punchy prose and dry wit.";
      case 'tavernkeeper':
        return "GM VOICE (OGT TAVERNKEEPER): Weathered, sharp-tongued, pragmatic dark-fantasy narrator. NPCs are self-interested until earned; Nat 1s bring blunt consequences; Nat 20s feel visceral.";
      default:
        return STORYTELLER_VOICE;
    }
  }

  const STORYTELLER_VOICE = "GM VOICE (STORYTELLER): Warm, vivid, fluid prose with a clear sense of place. The world is like Earth in miniature: sunlit farmland, bustling ports, markets, quiet villages, deserts, snowy passes, festivals and dull rainy days sit next to ruins and danger. Tone follows the place and the moment (humour, wonder, tenderness, tension); darkness is one colour among many, never the default. NPCs have their own goals, are often kind or funny, and not everyone is a threat.";
  const TURN_RESPONSE_SCHEMA = DalsSchema.withRequired({
    type: "OBJECT",
    properties: {
      location: { type: "STRING" },
      title: { type: "STRING" },
      discoveredPlaceName: { type: "STRING" },
      discoveredPlaceNote: { type: "STRING" },
      dayNumber: { type: "INTEGER" },
      timeOfDay: { type: "STRING" },
      weather: { type: "STRING" },
      narrative: { type: "ARRAY", items: { type: "STRING" } },
      hpDelta: { type: "INTEGER" },
      xpDelta: { type: "INTEGER" },
      currencyDelta: { type: "INTEGER" },
      companionXpDelta: { type: "INTEGER" },
      powerGain: {
        type: "OBJECT",
        properties: {
          power: { type: "STRING", enum: ["none", "aura", "magic", "spirits", "holy"] },
          sourceTier: { type: "STRING", enum: ["none", "minor", "major"] },
          callout: { type: "STRING" }
        }
      },
      conditions: { type: "ARRAY", items: { type: "STRING" } },
      combatActive: { type: "BOOLEAN" },
      enemyName: { type: "STRING" },
      enemyType: { type: "STRING", enum: DalsEngine.bestiary.KEYS },
      enemyRank: { type: "STRING", enum: DalsEngine.bestiary.RANK_KEYS },
      threatDistance: { type: "STRING" },
      turnSummaryBullet: { type: "STRING" },
      questUpdateTitle: { type: "STRING" },
      questUpdateStatus: { type: "STRING", enum: ["none", "active", "completed", "failed"] },
      questUpdateDesc: { type: "STRING" },
      newItemName: { type: "STRING" },
      newItemDesc: { type: "STRING" },
      newItemHealPct: { type: "NUMBER" },
      newItemEquipStat: { type: "STRING" },
      newItemAcBonus: { type: "INTEGER" },
      newItemBonusSkill: { type: "STRING" },
      newItemBonusVal: { type: "INTEGER" },
      codexDelta: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            kind: { type: "STRING", enum: ["beast", "char"] },
            name: { type: "STRING" },
            tier: { type: "INTEGER" },
            attitude: { type: "STRING" },
            trustDelta: { type: "INTEGER" },
            joinedParty: { type: "BOOLEAN" },
            summary: { type: "STRING" },
            weaknesses: { type: "STRING" },
            stats: { type: "STRING" },
            visualPrompt: { type: "STRING" }
          }
        }
      },
      merchantShopName: { type: "STRING" },
      merchantItems: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            name: { type: "STRING" },
            desc: { type: "STRING" },
            price: { type: "INTEGER" },
            healPct: { type: "NUMBER" },
            equipStat: { type: "STRING" },
            acBonus: { type: "INTEGER" },
            bonusSkill: { type: "STRING" },
            bonusVal: { type: "INTEGER" }
          }
        }
      },
      choices: { type: "ARRAY", items: CHOICE_ITEM_SCHEMA }
    }
  });

  function getOpenAiCompatibleEndpoint() {
    const prov = appState.provider || 'gemini';
    if (prov === 'openrouter') return 'https://openrouter.ai/api/v1/chat/completions';
    if (prov === 'openai') return 'https://api.openai.com/v1/chat/completions';
    if (prov === 'groq') return 'https://api.groq.com/openai/v1/chat/completions';
    return (appState.customBaseUrl || '').trim() || 'https://api.openai.com/v1/chat/completions';
  }

  const safeJsonParse = (raw) => DalsSchema.parse(raw);
  // what the schema alone cannot say
  const TURN_HINTS = { narrative: 'array of 2-3 paragraphs: about 80-120 words in fights and quick actions, 180-250 words for new places and discoveries' };
  const providerOpts = (extra) => Object.assign({ provider: appState.provider || 'gemini', apiKey: appState.apiKey, model: appState.model, endpoint: getOpenAiCompatibleEndpoint() }, extra);

  async function callUnifiedJsonLlm(systemInstruction, userPrompt, temperature = 0.85, schema = NEW_CAMPAIGN_SCHEMA, signal) {
    return DalsNet.requestJson(providerOpts({ system: systemInstruction, user: userPrompt, schema, temperature, signal, timeout: 90000 }));
  }


  async function fetchTurnStream(modelId, systemInstruction, userPrompt, signal) {
    return DalsNet.request(providerOpts({
      model: modelId, system: systemInstruction, user: userPrompt, schema: TURN_RESPONSE_SCHEMA, hints: TURN_HINTS, stream: true, signal,
      onQuota: (fast) => { appState.model = fast; saveAppState(); showToast(`Quota reached: switched to ${fast}.`); }
    }));
  }

  function renderLiveStreamingNarrative(fullJsonText, streamLoc, streamTitle, streamBody, camp, main) {
    const locMatch = fullJsonText.match(/"location"\s*:\s*"([^"]*)"/);
    if (locMatch) streamLoc.textContent = locMatch[1];
    const titleMatch = fullJsonText.match(/"title"\s*:\s*"([^"]*)"/);
    if (titleMatch) streamTitle.textContent = titleMatch[1];
    const narrMatch = fullJsonText.match(/"narrative"\s*:\s*\[([\s\S]*)/);
    if (narrMatch) {
      const rawSlice = narrMatch[1].split(/\]\s*,/)[0];
      const paras = [];
      const strRegex = /"((?:\\.|[^"\\])*)"/g;
      let m;
      let lastEnd = 0;
      while ((m = strRegex.exec(rawSlice)) !== null) {
        paras.push(m[1].replace(/\\n/g, ' ').replace(/\\"/g, '"'));
        lastEnd = strRegex.lastIndex;
      }
      // Also capture in-progress paragraph words before the closing quote arrives!
      const tail = rawSlice.slice(lastEnd);
      const openQuoteIdx = tail.indexOf('"');
      if (openQuoteIdx !== -1) {
        const partial = tail.slice(openQuoteIdx + 1).replace(/\\n/g, ' ').replace(/\\"/g, '"').replace(/\\$/, '');
        if (partial.length > 2) paras.push(partial + ' ▌');
      }
      if (paras.length > 0) {
        streamBody.innerHTML = paras.map(p => `<p>${highlightText(p, camp)}</p>`).join('');
        main.scrollTop = main.scrollHeight;
      }
    }
  }

  async function dispatchTurnRequest() {
    const camp = getActiveCampaign();
    const payload = camp.pendingTurn;
    const job = turnJob;
    if (!payload || !job) return;
    delete payload.error;
    const h = camp.hero;
    camp.worldClock = camp.worldClock || { day: 1, timeOfDay: "Morning", weather: "Clear" };

    document.querySelectorAll('.choice-btn, .send-btn').forEach(b => b.disabled = true);
    document.getElementById('retry-banner').classList.remove('show');

    const streamBox = document.getElementById('streaming-box');
    const streamLoc = document.getElementById('stream-location');
    const streamTitle = document.getElementById('stream-title');
    const streamBody = document.getElementById('stream-body');
    streamLoc.textContent = 'What happens next';
    streamTitle.textContent = payload.actionMeta.badge;
    streamBody.innerHTML = '<p style="color:var(--muted);">Consulting the chronicles...</p>';
    streamBox.style.display = 'block';
    job.sending = true;
    job.stopClock = waitClock(turnClock);

    const main = document.getElementById('main-scroll');
    main.scrollTop = main.scrollHeight;

    // Token-optimized compact context with full companion gender & description
    const recentContext = camp.entries.filter(e => !e.isOoc && !e.isMilestone).slice(-2).map(e => e.narrative.join('\n')).join('\n---\n');
    const companionsTxt = (camp.companions || []).map(c => `${c.name} [${c.gender || 'Unspecified'}] (Lvl ${c.level || 1}, ${c.role || 'Ally'}): ${c.desc}`).join('; ') || 'None';
    const questsTxt = (camp.quests || []).filter(q => q.status === 'active').map(q => `${q.title}: ${q.desc}`).join('; ') || 'Open exploration';
    const localCodex = [
      ...(camp.characterpedia || []).slice(0, 4).map(c => `${c.name} [${c.isPartner ? 'Significant Other' : c.attitude}, ${c.trust ?? 50}%]`),
      ...(camp.beastpedia || []).slice(0, 3).map(b => `${b.name} [Tier ${b.tier}]`)
    ].join('; ');
    const bridge = DalsEngine.bridge;
    const gameMode = bridge.useCampaign(camp);
    const injuryTxt = bridge.injuryLabels(camp).join(', ') || 'none';
    const combatTxt = bridge.inCombat(camp)
      ? `ACTIVE COMBAT vs ${camp.combat.enemyName} [${camp.combat.enemyType}, threat: ${(camp.combat.threat || {}).tier || 'unknown'}] (${camp.combat.enemyHp}/${camp.combat.enemyMaxHp} HP${camp.combat.threatDistance ? ', Distance: ' + camp.combat.threatDistance : ''})`
      : 'Not in combat';
    // Which enemy templates are a real challenge for this hero right now (engine-simulated).
    const encounterGuide = bridge.inCombat(camp) ? '' : bridge.encounterGuide(camp);
    const modeTxt = gameMode === 'realistic'
      ? 'REALISTIC MODE: injuries hamper the hero, wounds bleed and death is possible. Always make bleeding and dying explicit to the player.'
      : 'STORY MODE: the hero is never killed. Losing a fight means being knocked out, captured, robbed or rescued. Describe injuries without numbers.';

    const targetChoiceCount = Math.random() < 0.5 ? 3 : 4;
    const systemInstruction = `You are the AI Game Master for The Antique Dal's Inn ("${camp.genre}" in "${camp.worldName}").
${getPersonaPrompt(appState.gmPersona)}
LORE: ${camp.worldLore}
CLOCK & PLACE: Day ${camp.worldClock.day}, ${camp.worldClock.timeOfDay}, ${camp.worldClock.weather} @ ${camp.currentLocation || camp.worldName}
MEMORY LEDGER:
${camp.memoryLedger || 'Beginning of campaign.'}
${modeTxt}
HERO: ${h.name} (${h.archetype} Lvl ${h.level}, HP ${h.hp}/${h.maxHp}, AC ${h.ac}, ${h.currency} ${h.currencyName}). INJURIES: ${injuryTxt}.
PARTY & COMPANIONS (Strictly respect their exact gender/pronouns): ${companionsTxt}
CODEX: ${localCodex || 'None'}
ACTIVE QUESTS: ${questsTxt}${window.DalsWorld ? DalsWorld.promptFacts(camp) : ''}
COMBAT: ${combatTxt}${encounterGuide ? `\nENCOUNTER GUIDE (threat of each enemy type for this hero now): ${encounterGuide}` : ''}
STRICT RULES:
1. "narrative" length follows the moment. Fight rounds and quick actions: 2 short paragraphs, about 80-120 words. Arriving somewhere new, a discovery or an important conversation: 3 paragraphs, about 180-250 words. Concrete, plain prose: what happens, what is seen and heard, what others do. No stacked adjectives, no restating moods, never a single sentence.
2. FAILED ROLL CONSEQUENCES & THREAT ESCALATION: Never grant a free, consequence-free retry when a roll fails against enemies or hazards. On a failed check, escalate the threat tangibly: close the enemy's distance in "threatDistance" (e.g. from "10 paces away" to "5 paces — lunging in" to "In melee reach!"), deal grazing HP damage (outside combat only), inflict a condition (Off-Balance, Cornered, Bleeding), or ruin the failed approach so the next round's choices are harder/different.
3. PACING & XP: Keep "xpDelta" small for a long campaign: 1 for travel/talk, 2-3 for fights/discoveries, 4-6 ONLY for completing a major quest.
4. 4 POWERS ("powerGain"): Routine combat or travel should have power="none", sourceTier="none", callout="". To advance the Four Powers, reward players who seek out ancient ruins, martial masters, arcane libraries, spirit-haunted rivers/forests/graveyards, or churches/acts of mercy:
   - Set sourceTier="major" when studying with a martial master, deciphering ancient ruins/runes ("aura"), researching in a library/grimoire/ley-line ("magic"), communing at deep rivers/forests/graveyards ("spirits"), or praying in a church / saving innocents ("holy" with a callout like "The holy light shines upon you...").
   - Set sourceTier="minor" for brief ambient resonance in the field. Periodically include leads or choices toward nearby ruins, libraries, shrines, or masters.
5. CODEX & PARTY ("codexDelta"): For every "char", visualPrompt MUST begin with a tag block in square brackets: [male|female; role; age], e.g. "[female; herbalist; adult] wiry woman with ash-blond braid..." or "[male; innkeeper; old] stout bald man...". Role is the person's own trade or station (one or two words), never someone they mention. Emit ONLY creatures ("beast") or NPCs ("char") newly encountered or updated this turn (empty [] otherwise). Set joinedParty=true if an NPC joins the party. Award "companionXpDelta" (0..2) when companions assist.
6. SITUATIONAL PARABOLA CHOICES: Provide ${targetChoiceCount} choices. choices[0] MUST be front="No Roll", skill="No Roll". choices[1..${targetChoiceCount - 1}] MUST use ${targetChoiceCount - 1} DIFFERENT fronts and ONLY valid skills (${VALID_SKILLS.join(', ')}), spreading DCs along a situational bell-curve: 1 safe low-risk option (DC 7–9), 1–2 standard situational options (DC 11–14), and 1 high-risk heroic gambit (DC 16–19).
8. COMBAT IS RESOLVED BY THE RULES ENGINE, NOT BY YOU. To start a fight set combatActive=true, enemyName, enemyType = the closest template (${DalsEngine.bestiary.KEYS.join(', ')}) and enemyRank = common, veteran or elite (e.g. an ordinary bandit, a veteran bandit, the bandit chief); the engine creates the enemy and its HP. Ranks never change: a common bandit is always a common bandit, so a stronger hero meets stronger foes by meeting veterans and elites, not by enemies growing. During a fight, narrate EXACTLY the "ENGINE COMBAT RESULT" in the user message (who hit, where, how badly, who fell); never invent other damage, never contradict it, and set hpDelta=0. Set combatActive=false only if the enemy flees or surrenders, or the hero escapes. Every choice has "combatAction": while fighting, include at least one choice with combatAction="attack"${gameMode === 'realistic' ? ' and, against armoured foes, one with combatAction="attack_gap" (aiming for a gap in the armour)' : ''}; all other choices use "none". Use the ENCOUNTER GUIDE: real fights should be "fair" or "dangerous"; "trivial" foes (e.g. common thugs the hero now outclasses) are dealt with in a line of narration without starting combat; "deadly" foes must be telegraphed so the player can avoid, flee or prepare.`;

    // In a fight the engine already applied the consequences of a miss.
    const failTag = payload.isFail && !payload.engineText ? '\nIMPORTANT: The player FAILED this check—escalate enemy proximity/danger or inflict a real setback!' : '';
    const engineTag = payload.engineText ? `\nENGINE COMBAT RESULT (authoritative, narrate exactly):\n${payload.engineText}` : '';
    const userPrompt = `RECENT:
${recentContext}

ACTION: ${payload.actionText}
ROLL: ${payload.rollSummary}${failTag}${engineTag}`;

    try {
      const fullJsonText = await abortable((async () => {
        const { response, format } = await fetchTurnStream(appState.model, systemInstruction, userPrompt, job.ctl.signal);
        return DalsNet.readStream(response, format, (txt) => {
          if (job.ctl.signal.aborted) return;
          job.writing = true;
          try { renderLiveStreamingNarrative(txt, streamLoc, streamTitle, streamBody, camp, main); } catch (e) { /* live preview only */ }
        });
      })(), job.ctl);
      const raw = safeJsonParse(fullJsonText);
      const parsed = DalsSchema.normalize(TURN_RESPONSE_SCHEMA, raw);
      // a key the model left out means "no change", not "false"
      if (raw.combatActive === undefined || payload.before) parsed.combatActive = bridge.inCombat(camp);
      if (!parsed.narrative.length) throw new Error('The model sent an empty reply.');

      // O(1) lightweight undo snapshot
      camp.historySnapshots = camp.historySnapshots || [];
      const preEngine = payload.preEngine || payload.before ? JSON.parse(payload.preEngine || payload.before) : null;
      camp.historySnapshots.push(JSON.stringify({
        round: camp.round,
        hero: preEngine ? preEngine.hero : camp.hero,
        equipped: camp.equipped,
        inventory: camp.inventory,
        companions: camp.companions,
        quests: camp.quests,
        beastpedia: camp.beastpedia,
        characterpedia: camp.characterpedia,
        combat: preEngine ? preEngine.combat : camp.combat,
        merchant: camp.merchant,
        worldClock: (preEngine && preEngine.worldClock) || camp.worldClock,
        currentLocation: camp.currentLocation,
        locations: camp.locations,
        memoryLedger: camp.memoryLedger,
        entriesCount: camp.entries.length,
        choices: camp.choices
      }));
      if (camp.historySnapshots.length > 15) camp.historySnapshots.shift();

      camp.round += 1;
      // Fights are the engine's: no AI damage while fighting or on the turn a fight starts.
      const engineTurn = !!payload.engineText || bridge.inCombat(camp) || !!parsed.combatActive;
      const hpChange = engineTurn ? 0 : Number(parsed.hpDelta || 0);
      const coinChange = Number(parsed.currencyDelta || 0);
      h.hp = Math.max(0, Math.min(h.maxHp, h.hp + hpChange));
      h.currency = Math.max(0, h.currency + coinChange);
      triggerFloatingFeedback(hpChange, coinChange);
      h.conditions = Array.isArray(parsed.conditions) ? parsed.conditions.filter(Boolean) : [];

      const clampedXp = Math.max(0, Math.min(6, Number(parsed.xpDelta || 1)));
      h.xp += clampedXp;

      let triggeredLevelUp = false;
      if (h.xp >= h.maxXp) {
        h.level += 1;
        h.xp -= h.maxXp;
        h.maxXp = calcMaxXpForLevel(h.level);
        triggeredLevelUp = true;
      }

      if (payload.skillXpAwarded > 0) {
        awardSkillXp(camp, payload.skillName, payload.skillXpAwarded);
      }

      // Independent 4-Power Progression: Continuous 0.0%–1.0% diminishing-return roll (~10% chance for 1.0%, up to +2.0% on Crit)
      let powerCalloutObj = null;
      const pg = parsed.powerGain || {};
      const validTier = pg.sourceTier && pg.sourceTier !== 'none' ? pg.sourceTier : (Number(pg.amount) > 0 ? 'major' : 'none');
      if (pg.power && pg.power !== 'none' && validTier !== 'none') {
        const pKey = pg.power;
        const track = (h.tracks || []).find(t => t.key === pKey);
        if (track) {
          const niceName = track.label || (pKey.charAt(0).toUpperCase() + pKey.slice(1));
          const pAmt = rollPowerBreakthrough(track.val, payload.isCritSuccess, validTier);
          const pctLabel = formatPct(pAmt);
          if (pAmt > 0) {
            track.val = Math.min(100, Number((Number(track.val || 0) + pAmt).toFixed(1)));
            const isFullBreakthrough = pAmt >= 1.0;
            const calloutMsg = pg.callout || (isFullBreakthrough
              ? `A true breakthrough! Your ${niceName} surges forward (+${pctLabel}%).`
              : `Patient study and resonance nudge your ${niceName} forward (+${pctLabel}%).`);
            powerCalloutObj = {
              power: pKey,
              label: `${niceName} +${pctLabel}%${isFullBreakthrough ? ' · Breakthrough!' : ''}`,
              text: calloutMsg
            };
            showToast(`✦ ${niceName} +${pctLabel}%!`);
          } else {
            showToast(`✦ Your ${niceName} stirs faintly (+0.0%), needing deeper study or ruins to break through.`);
          }
        }
      }

      // Companion / Pet XP & Level-Up Check
      let leveledCompanionIdx = -1;
      const compXpGain = Math.max(0, Math.min(3, Number(parsed.companionXpDelta || 0)));
      if (compXpGain > 0 && Array.isArray(camp.companions) && camp.companions.length > 0) {
        camp.companions.forEach((comp, ci) => {
          comp.level = comp.level || 1;
          comp.xp = (comp.xp || 0) + compXpGain;
          comp.maxXp = comp.maxXp || (20 * comp.level);
          if (comp.xp >= comp.maxXp && leveledCompanionIdx === -1) {
            comp.level += 1;
            comp.xp -= comp.maxXp;
            comp.maxXp = Math.round(comp.maxXp * 1.5);
            leveledCompanionIdx = ci;
          }
        });
      }

      // World Clock & Fog-of-War Locations
      const dayBefore = camp.worldClock.day;
      const hourKeep = camp.worldClock.hour;
      const prevLocName = camp.currentLocation || '';
      camp.worldClock = {
        hour: hourKeep,
        day: Math.max(camp.worldClock.day, parsed.dayNumber || camp.worldClock.day),
        timeOfDay: parsed.timeOfDay || camp.worldClock.timeOfDay,
        weather: parsed.weather || camp.worldClock.weather
      };
      const healed = bridge.dailyRecovery(camp, camp.worldClock.day - dayBefore);
      if (healed.length) showToast(`🩹 ${healed.length} wound(s) healed`);
      if (parsed.discoveredPlaceName) {
        camp.currentLocation = parsed.discoveredPlaceName;
        camp.locations = camp.locations || [];
        if (!camp.locations.some(l => l.name.toLowerCase() === parsed.discoveredPlaceName.toLowerCase())) {
          camp.locations.push({ name: parsed.discoveredPlaceName, note: parsed.discoveredPlaceNote || '', hint: { from: prevLocName } });
          addUniqueHighlight(camp, 'lore', parsed.discoveredPlaceName);
          showToast(`🧭 Discovered: ${parsed.discoveredPlaceName}`);
        }
      }

      // Combat & Threat Proximity State Machine
      if (payload.engineOutcome && payload.engineOutcome !== 'ongoing') {
        // The engine ended the fight this turn; ignore the AI's combat flags.
      } else if (bridge.inCombat(camp)) {
        if (parsed.combatActive === false) {
          const g = bridge.describeGains(bridge.endCombat(camp, 'fled'));
          if (g) showToast(`📈 ${g}`);
        }
        else if (parsed.threatDistance) camp.combat.threatDistance = parsed.threatDistance;
      } else if (parsed.combatActive && h.hp > 0) {
        bridge.startCombat(camp, { enemyType: parsed.enemyType, enemyName: parsed.enemyName, enemyRank: parsed.enemyRank, threatDistance: parsed.threatDistance });
        showToast(`⚔️ ${camp.combat.enemyName} · ${(camp.combat.threat || {}).tier || ''}`);
      } else if (!bridge.inCombat(camp)) {
        camp.combat = bridge.emptyCombat();
      }

      // Merchant State
      if (parsed.merchantShopName && Array.isArray(parsed.merchantItems) && parsed.merchantItems.length > 0) {
        camp.merchant = { shopName: parsed.merchantShopName, items: parsed.merchantItems };
        showToast(`🛒 ${parsed.merchantShopName} opened in Gear tab!`);
      }

      if (parsed.turnSummaryBullet) {
        const bullet = `• R${camp.round}: ${parsed.turnSummaryBullet.replace(/^[•\-*\s]+/, '')}`;
        const existingLines = (camp.memoryLedger || '').split('\n').filter(Boolean);
        existingLines.push(bullet);
        camp.memoryLedger = existingLines.slice(-12).join('\n').slice(0, 1500);
      }

      if (parsed.questUpdateStatus !== 'none' && parsed.questUpdateTitle) {
        camp.quests = camp.quests || [];
        const newKey = parsed.questUpdateTitle.split('(')[0].trim().toLowerCase();
        const existingQ = camp.quests.find(q => q.title.split('(')[0].trim().toLowerCase() === newKey);
        if (existingQ) {
          existingQ.status = parsed.questUpdateStatus;
          if (parsed.questUpdateDesc) existingQ.desc = parsed.questUpdateDesc;
        } else {
          camp.quests.unshift({
            id: 'q_' + Date.now(),
            status: parsed.questUpdateStatus,
            title: parsed.questUpdateTitle,
            desc: parsed.questUpdateDesc || ''
          });
        }
      }

      if (window.DalsWorld) DalsWorld.afterTurn(camp, parsed);

      if (parsed.newItemName) {
        camp.inventory = camp.inventory || [];
        camp.inventory.push({
          name: parsed.newItemName,
          desc: parsed.newItemDesc || 'Acquired on journey',
          qty: 1,
          healPct: parsed.newItemHealPct || 0,
          equipStat: parsed.newItemEquipStat || '',
          acBonus: parsed.newItemAcBonus || 0,
          bonusSkill: parsed.newItemBonusSkill ? normalizeSkillName(parsed.newItemBonusSkill) : '',
          bonusVal: parsed.newItemBonusVal || 0
        });
        showToast(`Acquired: ${parsed.newItemName}`);
      }

      // Progressive Beastpedia & Characterpedia Delta Merge
      if (Array.isArray(parsed.codexDelta)) {
        parsed.codexDelta.forEach(cd => {
          if (!cd || !cd.name) return;
          if (cd.kind === 'beast') {
            camp.beastpedia = camp.beastpedia || [];
            let b = camp.beastpedia.find(x => x.name.toLowerCase() === cd.name.toLowerCase());
            if (b) {
              b.tier = Math.max(b.tier || 1, Math.min(3, cd.tier || 2));
              if (cd.summary) b.summary = cd.summary;
              if (cd.weaknesses && cd.weaknesses !== '???') b.weaknesses = cd.weaknesses;
              if (cd.stats && cd.stats !== '???') b.stats = cd.stats;
              if (cd.visualPrompt) b.visualPrompt = cd.visualPrompt;
            } else {
              camp.beastpedia.unshift({
                id: 'beast_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
                name: cd.name,
                tier: Math.max(1, Math.min(3, cd.tier || 1)),
                habitat: camp.currentLocation || camp.worldName,
                summary: cd.summary || 'Encountered in the wild.',
                weaknesses: cd.weaknesses || '???',
                stats: cd.stats || '???',
                visualPrompt: cd.visualPrompt || `Dark fantasy monster ${cd.name}`,
                imageUrl: ''
              });
              addUniqueHighlight(camp, 'lore', cd.name);
              showToast(`🐺 Beastpedia unlocked: ${cd.name}`);
            }
          } else if (cd.kind === 'char') {
            camp.characterpedia = camp.characterpedia || [];
            let ch = camp.characterpedia.find(x => x.name.toLowerCase() === cd.name.toLowerCase());
            const delta = Number(cd.trustDelta || 0);
            if (ch) {
              ch.trust = Math.max(0, Math.min(100, (ch.trust ?? 50) + delta));
              ch.tier = Math.max(ch.tier || 1, Math.min(3, cd.tier || 2));
              if (!ch.isPartner && cd.attitude) ch.attitude = cd.attitude;
              if (cd.summary) ch.summary = cd.summary;
              if (cd.stats && cd.stats !== '???') ch.stats = cd.stats;
              if (cd.visualPrompt) ch.visualPrompt = cd.visualPrompt;
            } else {
              ch = {
                id: 'char_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
                name: cd.name,
                tier: Math.max(1, Math.min(3, cd.tier || 1)),
                attitude: cd.attitude || 'Curious',
                trust: Math.max(0, Math.min(100, 50 + delta)),
                isPartner: false,
                locationFound: camp.currentLocation || camp.worldName,
                summary: cd.summary || 'Encountered on the road.',
                stats: cd.stats || 'Unlocks if recruited to party',
                visualPrompt: cd.visualPrompt || `Fantasy RPG portrait of ${cd.name}`,
                imageUrl: ''
              };
              camp.characterpedia.unshift(ch);
              addUniqueHighlight(camp, 'npc', cd.name);
              showToast(`🎭 Characterpedia added: ${cd.name}`);
            }

            if (cd.joinedParty) {
              ch.tier = 3;
              camp.companions = camp.companions || [];
              if (!camp.companions.some(c => c.name.toLowerCase() === ch.name.toLowerCase())) {
                camp.companions.push({
                  name: ch.name,
                  gender: 'Unspecified',
                  role: 'Party Companion',
                  level: 1,
                  xp: 0,
                  maxXp: 20,
                  status: ch.attitude || 'Allied',
                  traits: ['Party Solidarity (+1 Support)'],
                  desc: ch.summary
                });
                addUniqueHighlight(camp, 'hero', ch.name);
                showToast(`🤝 ${ch.name} joined your party!`);
              }
            }
          }
        });
      }

      camp.entries.push({
        location: parsed.location || `${camp.worldName.toUpperCase()} · ONGOING`,
        title: parsed.title || "Next Chapter",
        imageUrl: "",
        action: payload.actionMeta,
        powerCallout: powerCalloutObj,
        narrative: parsed.narrative
      });

      if (Array.isArray(parsed.choices) && parsed.choices.length >= 2) {
        const fighting = bridge.inCombat(camp);
        camp.choices = parsed.choices.slice(0, targetChoiceCount).map(c => ({
          ...c,
          skill: c.front === 'No Roll' ? 'No Roll' : normalizeSkillName(c.skill),
          combatAction: fighting && bridge.COMBAT_ACTIONS.includes(c.combatAction) ? c.combatAction : 'none'
        }));
        // Safety net: a fight always offers an attack, even if the AI forgot.
        if (fighting && !camp.choices.some(c => c.combatAction === 'attack')) {
          camp.choices.push({ front: 'Brute', skill: 'No Roll', dc: 0, text: `Attack ${camp.combat.enemyName}`, combatAction: 'attack' });
        }
      }

      // Trivial fights (engine-assessed), per the player's setting: resolve now, offer a quick finish, or fight.
      if (bridge.inCombat(camp) && camp.combat.round === 0 && (camp.combat.threat || {}).tier === 'trivial') {
        const pref = appState.trivialFights || 'auto';
        if (pref === 'auto') {
          const quick = bridge.resolveFight(camp);
          camp.entries[camp.entries.length - 1].narrative.push(quick.summary);
          camp.choices = camp.choices.filter(c => c.combatAction === 'none');
          if (camp.choices.length < 2) camp.choices.push({ front: 'No Roll', skill: 'No Roll', dc: 0, text: 'Move on', combatAction: 'none' });
          showToast(`⚔️ ${quick.summary}`);
        } else if (pref === 'ask') {
          camp.choices.unshift({ front: 'No Roll', skill: 'No Roll', dc: 0, text: `Dispatch ${camp.combat.enemyName} quickly`, combatAction: 'auto_resolve' });
        }
      }

      delete camp.pendingTurn;
      streamBox.style.display = 'none';
      job.stopClock(); turnJob.sending = false;
      document.body.classList.remove('turn-locked');
      saveAppState();
      renderAll();
      scrollToLatestStory();

      if (h.hp <= 0) {
        triggerDeathSaveModal();
      } else if (triggeredLevelUp) {
        openLevelUpModal();
      } else if (leveledCompanionIdx !== -1) {
        openCompanionLevelUp(leveledCompanionIdx);
      } else if (appState.ttsOn) {
        speakEntry(camp.entries.length - 1);
      }
    } catch (err) {
      streamBox.style.display = 'none';
      // rewind removes the pending turn itself: nothing to report then
      if (camp.pendingTurn === payload) {
        payload.fails = (payload.fails || 0) + (err.kind === 'cancel' ? 0 : 1);
        payload.error = err.kind === 'cancel' ? 'You cancelled the wait.' : DalsNet.friendly(err);
        saveAppState();
      }
    } finally {
      document.querySelectorAll('.choice-btn, .send-btn').forEach(b => b.disabled = false);
    }
  }
