// ============================================================================

// ai.js — Multi-Provider LLM Streaming, JSON Repair, Image Gen & Reactive Audio

// ============================================================================

  // OOC "Ask the GM" & Skill Respec Modal
  function openOocModal() {
    document.getElementById('ooc-reply-box').style.display = 'none';
    document.getElementById('ooc-modal').classList.add('open');
  }

  function closeOocModal() {
    document.getElementById('ooc-modal').classList.remove('open');
  }

  const OOC_RESPONSE_SCHEMA = {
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
          },
          required: ["skillName", "delta"]
        }
      },
      hpDelta: { type: "INTEGER" },
      currencyDelta: { type: "INTEGER" },
      updatedMemoryLedger: { type: "STRING" }
    },
    required: ["gmReply", "skillAdjustments", "hpDelta", "currencyDelta", "updatedMemoryLedger"]
  };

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
    btn.disabled = true;
    btn.textContent = '⏳ Consulting GM...';

    const camp = getActiveCampaign();
    const h = camp.hero;
    const prompt = `You are the Game Master for The Antique Dal's Inn responding OUT-OF-CHARACTER (OOC) to the player. Do NOT advance the story turn.
HERO: ${h.name} (${h.archetype}, Level ${h.level}, HP ${h.hp}/${h.maxHp}, ${h.currency} ${h.currencyName}).
SKILLS: ${JSON.stringify(h.skills)}
WORLD & MEMORY: ${camp.worldName} — ${camp.memoryLedger}
PLAYER OOC MESSAGE: "${q}"
Answer concisely in "gmReply". If the player requested a valid skill respec or tweak, populate "skillAdjustments" using ONLY valid skills (${VALID_SKILLS.join(', ')}).`;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(appState.model)}:generateContent?key=${encodeURIComponent(appState.apiKey)}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: OOC_RESPONSE_SCHEMA,
            temperature: 0.5
          }
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'API error');
      const res = JSON.parse(data.candidates[0].content.parts[0].text);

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
      showToast(`OOC Error: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send to GM';
    }
  }

  // Death Save & Inn Respawn Loop (0 HP Consequence)

  async function generateViaAiHorde(promptText, width, height) {
    const submitRes = await fetch('https://aihorde.net/api/v2/generate/async', {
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
      const checkRes = await fetch(`https://aihorde.net/api/v2/generate/check/${jobId}`);
      const checkData = await checkRes.json();
      if (checkData.done) {
        const statusRes = await fetch(`https://aihorde.net/api/v2/generate/status/${jobId}`);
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
      const response = await fetch(url, {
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
      const response = await fetch('https://api.openai.com/v1/images/generations', {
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
      showToast(`Portrait Error: ${err.message}`);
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
      showToast(`Scene Paint Error: ${err.message}`);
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
      showToast(`Art Error: ${err.message}`);
    }
  }

  // Procedural Web Audio Ambient Soundscape + Custom TTS Voice Picker
  let ambientCtx = null;
  let ambientMasterGain = null;


  function populateTtsVoices() {
    if (!('speechSynthesis' in window)) return;
    const sel = document.getElementById('tts-voice-select');
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return;
    const cur = appState.ttsVoiceUri || '';
    sel.innerHTML = '<option value="">System Default Voice</option>';
    voices.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang})`;
      if (v.voiceURI === cur) opt.selected = true;
      sel.appendChild(opt);
    });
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

  function toggleTtsNarration(forceVal) {
    appState.ttsOn = (typeof forceVal === 'boolean') ? forceVal : !appState.ttsOn;
    if (!appState.ttsOn && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    } else if (appState.ttsOn) {
      const camp = getActiveCampaign();
      speakEntry(camp.entries.length - 1);
    }
    saveAppState();
    renderAll();
  }

  function speakEntry(idx) {
    if (!('speechSynthesis' in window)) {
      showToast('Speech narration not supported on this browser');
      return;
    }
    const camp = getActiveCampaign();
    const entry = camp.entries[idx];
    if (!entry) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${entry.title}. ${entry.narrative.join(' ')}`);
    if (appState.ttsVoiceUri) {
      const v = window.speechSynthesis.getVoices().find(x => x.voiceURI === appState.ttsVoiceUri);
      if (v) utter.voice = v;
    }
    utter.rate = 0.96;
    utter.pitch = 0.90;
    window.speechSynthesis.speak(utter);
  }

  // Worlds & Character Creator Modal

  const NEW_CAMPAIGN_SCHEMA = {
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
          },
          required: ["key", "label", "val", "color"]
        }
      },
      bruteSkills: {
        type: "OBJECT",
        properties: { "Ranged": { type: "INTEGER" }, "One Handed": { type: "INTEGER" }, "Two Handed": { type: "INTEGER" } },
        required: ["Ranged", "One Handed", "Two Handed"]
      },
      thiefSkills: {
        type: "OBJECT",
        properties: { "Acrobatics": { type: "INTEGER" }, "Sleight Of Hand": { type: "INTEGER" }, "Stealth": { type: "INTEGER" }, "Lockpicking": { type: "INTEGER" } },
        required: ["Acrobatics", "Sleight Of Hand", "Stealth", "Lockpicking"]
      },
      magicianSkills: {
        type: "OBJECT",
        properties: { "Destruction": { type: "INTEGER" }, "Regeneration": { type: "INTEGER" }, "Necromancy": { type: "INTEGER" }, "Alteration": { type: "INTEGER" }, "Bloodmancy": { type: "INTEGER" }, "Illusion": { type: "INTEGER" } },
        required: ["Destruction", "Regeneration", "Necromancy", "Alteration", "Bloodmancy", "Illusion"]
      },
      silverSkills: {
        type: "OBJECT",
        properties: { "Deception": { type: "INTEGER" }, "Persuasion": { type: "INTEGER" }, "Performance": { type: "INTEGER" }, "Intimidation": { type: "INTEGER" }, "Seduction": { type: "INTEGER" }, "Bartering": { type: "INTEGER" } },
        required: ["Deception", "Persuasion", "Performance", "Intimidation", "Seduction", "Bartering"]
      },
      sacredSkills: {
        type: "OBJECT",
        properties: { "Aura Mastery": { type: "INTEGER" }, "Spirit Power": { type: "INTEGER" }, "Holy Power": { type: "INTEGER" }, "Sanctification": { type: "INTEGER" } },
        required: ["Aura Mastery", "Spirit Power", "Holy Power", "Sanctification"]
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
          },
          required: ["name", "sub", "stat", "acBonus", "bonusSkill", "bonusVal"]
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
          },
          required: ["name", "desc", "healDice", "skillBonus"]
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
          },
          required: ["name", "desc", "qty", "healPct"]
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
    },
    required: ["worldName", "worldLore", "startingLocation", "startingWeather", "memoryLedger", "heroName", "archetype", "bio", "maxHp", "currencyName", "currency", "ambitionTitle", "tracks", "bruteSkills", "thiefSkills", "magicianSkills", "silverSkills", "sacredSkills", "equipped", "spells", "inventory", "companionName", "companionRole", "companionDesc", "questTitle", "questDesc", "npcName", "npcDesc", "openingLocation", "openingTitle", "openingNarrative", "choices"]
  };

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
    const btn = document.getElementById('create-world-btn');

    btn.disabled = true;
    btn.textContent = '⏳ Forging World & Character...';

    const targetChoiceCount = Math.random() < 0.5 ? 3 : 4;
    const prompt = `Create a brand-new, richly detailed solo RPG campaign in the "${selectedGenre}" genre for The Antique Dal's Inn rules.
USER INPUTS:
- Name: ${nameInput || "Invent a memorable fitting name"}
- Archetype/Class: ${classInput || "Invent an evocative original class/archetype"}
- Concept/Backstory/World Seed: ${conceptInput || "Surprise me with an original, atmospheric world, personal ambition, and immediate gripping opening hook."}
Customize skill modifiers (-2 to +6). Provide ${targetChoiceCount} choices: choices[0] MUST have front="No Roll" and skill="No Roll", and choices[1..${targetChoiceCount - 1}] MUST use ${targetChoiceCount - 1} distinct fronts.`;

    try {
      const gen = await callUnifiedJsonLlm('', prompt + '\nReturn JSON with keys: worldName, worldLore, startingLocation, startingWeather, memoryLedger, heroName, archetype, bio, maxHp, currencyName, currency, ambitionTitle, tracks, bruteSkills, thiefSkills, magicianSkills, silverSkills, sacredSkills, equipped, spells, inventory, companionName, companionRole, companionDesc, questTitle, questDesc, npcName, npcDesc, openingLocation, openingTitle, openingNarrative, choices.', 0.9);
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
        combat: { active: false, enemyName: "", enemyHp: 0, enemyMaxHp: 0, threatDistance: "" },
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
      showToast(`Generation Error: ${err.message}`);
    } finally {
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

  function runDiceAnimation(skillName, mod, dc, presetNat) {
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
    await prepareAndExecuteTurn(ch.text, ch.front, ch.skill, ch.dc || 12, ch.presetNat || null);
  }

  async function submitCustomAction() {
    const input = document.getElementById('custom-input');
    const text = input.value.trim();
    if (!text) return;
    const skill = document.getElementById('custom-skill').value;
    const dcVal = Number(document.getElementById('custom-dc')?.value || 13);
    input.value = '';
    input.blur();
    await prepareAndExecuteTurn(text, skill === 'No Roll' ? 'No Roll' : 'Custom', skill, dcVal, null);
  }

  async function prepareAndExecuteTurn(actionText, front, skillName, dc, presetNat) {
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

    if (!isNoRoll) {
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

    pendingTurnPayload = {
      campaignId: camp.id,
      actionText,
      skillName: cleanSkill,
      rollSummary,
      actionMeta,
      skillXpAwarded,
      isCritSuccess,
      isFail
    };

    await dispatchTurnRequest();
  }

  async function retryPendingTurn() {
    if (!pendingTurnPayload) return;
    document.getElementById('retry-banner').classList.remove('show');
    await dispatchTurnRequest();
  }

  function getPersonaPrompt(personaKey) {
    switch (personaKey) {
      case 'heroic':
        return "GM VOICE: Epic, mythic, and emotionally resonant high-fantasy narrator.";
      case 'eldritch':
        return "GM VOICE: Unsettling cosmic-horror narrator. Emphasize sensory dread and uncanny details.";
      case 'noir':
        return "GM VOICE: Hardboiled, cynical noir narrator. Short punchy prose and dry wit.";
      default:
        return "GM VOICE (OGT TAVERNKEEPER): Weathered, sharp-tongued, pragmatic dark-fantasy narrator. NPCs are self-interested until earned; Nat 1s bring blunt consequences; Nat 20s feel visceral.";
    }
  }

  const TURN_RESPONSE_SCHEMA = {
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
        },
        required: ["power", "sourceTier", "callout"]
      },
      conditions: { type: "ARRAY", items: { type: "STRING" } },
      combatActive: { type: "BOOLEAN" },
      enemyName: { type: "STRING" },
      enemyHp: { type: "INTEGER" },
      enemyMaxHp: { type: "INTEGER" },
      threatDistance: { type: "STRING" },
      turnSummaryBullet: { type: "STRING" },
      factionUpdate: { type: "OBJECT", properties: { name: { type: "STRING" }, delta: { type: "INTEGER" }, note: { type: "STRING" } }, required: ["name", "delta", "note"] },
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
          },
          required: ["kind", "name", "tier", "attitude", "trustDelta", "joinedParty", "summary", "weaknesses", "stats", "visualPrompt"]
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
          },
          required: ["name", "desc", "price", "healPct", "equipStat", "acBonus", "bonusSkill", "bonusVal"]
        }
      },
      choices: { type: "ARRAY", items: CHOICE_ITEM_SCHEMA }
    },
    required: ["location", "title", "discoveredPlaceName", "discoveredPlaceNote", "dayNumber", "timeOfDay", "weather", "narrative", "hpDelta", "xpDelta", "currencyDelta", "companionXpDelta", "powerGain", "conditions", "combatActive", "enemyName", "enemyHp", "enemyMaxHp", "threatDistance", "turnSummaryBullet", "factionUpdate", "questUpdateTitle", "questUpdateStatus", "questUpdateDesc", "newItemName", "newItemDesc", "newItemHealPct", "newItemEquipStat", "newItemAcBonus", "newItemBonusSkill", "newItemBonusVal", "codexDelta", "merchantShopName", "merchantItems", "choices"]
  };

  function getOpenAiCompatibleEndpoint() {
    const prov = appState.provider || 'gemini';
    if (prov === 'openrouter') return 'https://openrouter.ai/api/v1/chat/completions';
    if (prov === 'openai') return 'https://api.openai.com/v1/chat/completions';
    if (prov === 'groq') return 'https://api.groq.com/openai/v1/chat/completions';
    return (appState.customBaseUrl || '').trim() || 'https://api.openai.com/v1/chat/completions';
  }

  function safeJsonParse(rawStr) {
    if (!rawStr || typeof rawStr !== 'string') throw new Error('Empty response');
    let cleaned = rawStr.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch (e1) {
      try {
        const fixed = cleaned.replace(/,\s*([\}\]])/g, '$1');
        return JSON.parse(fixed);
      } catch (e2) {
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
          return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
        }
        throw e1;
      }
    }
  }

  async function callUnifiedJsonLlm(systemInstruction, userPrompt, temperature = 0.85) {
    const prov = appState.provider || 'gemini';
    if (prov === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(appState.model)}:generateContent?key=${encodeURIComponent(appState.apiKey)}`;
      const bodyObj = {
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: NEW_CAMPAIGN_SCHEMA,
          temperature,
          thinkingConfig: { thinkingBudget: 0 }
        }
      };
      if (systemInstruction) bodyObj.systemInstruction = { parts: [{ text: systemInstruction }] };
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Gemini API error');
      return safeJsonParse(data.candidates[0].content.parts[0].text);
    } else {
      const endpoint = getOpenAiCompatibleEndpoint();
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${appState.apiKey}`
        },
        body: JSON.stringify({
          model: appState.model,
          messages: [
            ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
            { role: 'user', content: userPrompt + '\n\nReturn ONLY a single valid JSON object matching the requested schema.' }
          ],
          response_format: { type: 'json_object' },
          temperature
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || `HTTP ${response.status}`);
      return safeJsonParse(data.choices[0].message.content);
    }
  }

  async function fetchTurnStream(modelId, systemInstruction, userPrompt, useThinkingZero = true) {
    const prov = appState.provider || 'gemini';
    if (prov === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(appState.apiKey)}`;
      const genCfg = {
        responseMimeType: 'application/json',
        responseSchema: TURN_RESPONSE_SCHEMA,
        temperature: 0.85
      };
      if (useThinkingZero) {
        genCfg.thinkingConfig = { thinkingBudget: 0 };
      }
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: genCfg
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const msg = errData.error?.message || `HTTP ${response.status}`;
        if (response.status === 400 && useThinkingZero && msg.toLowerCase().includes('thinking')) {
          return await fetchTurnStream(modelId, systemInstruction, userPrompt, false);
        }
        if (response.status === 429 && modelId !== 'gemini-3.5-flash-lite') {
          appState.model = 'gemini-3.5-flash-lite';
          saveAppState();
          showToast('⚡ Switched to Gemini 3.5 Flash-Lite (500/day free quota)...');
          return await fetchTurnStream('gemini-3.5-flash-lite', systemInstruction, userPrompt, true);
        }
        throw new Error(msg);
      }
      return { response, format: 'gemini' };
    } else {
      const endpoint = getOpenAiCompatibleEndpoint();
      const schemaGuide = `
OUTPUT JSON KEYS REQUIRED: location, title, discoveredPlaceName, discoveredPlaceNote, dayNumber, timeOfDay, weather, narrative (array of 2-3 strings), hpDelta, xpDelta, currencyDelta, companionXpDelta, powerGain ({power: "none"|"aura"|"magic"|"spirits"|"holy", sourceTier: "none"|"minor"|"major", callout}), conditions (string[]), combatActive (bool), enemyName, enemyHp, enemyMaxHp, threatDistance, turnSummaryBullet, questUpdateTitle, questUpdateStatus ("none"|"active"|"completed"|"failed"), questUpdateDesc, newItemName, newItemDesc, newItemHealPct, newItemEquipStat, newItemAcBonus, newItemBonusSkill, newItemBonusVal, codexDelta (array), merchantShopName, merchantItems (array), choices (array of {front, skill, dc, text}).`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${appState.apiKey}`
        },
        body: JSON.stringify({
          model: modelId,
          stream: true,
          messages: [
            { role: 'system', content: systemInstruction + schemaGuide },
            { role: 'user', content: userPrompt + '
Respond ONLY with valid raw JSON.' }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.85
        })
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${response.status}`);
      }
      return { response, format: 'openai' };
    }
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
      const strRegex = /"((?:\.|[^"\])*)"/g;
      let m;
      let lastEnd = 0;
      while ((m = strRegex.exec(rawSlice)) !== null) {
        paras.push(m[1].replace(/\n/g, ' ').replace(/\"/g, '"'));
        lastEnd = strRegex.lastIndex;
      }
      // Also capture in-progress paragraph words before the closing quote arrives!
      const tail = rawSlice.slice(lastEnd);
      const openQuoteIdx = tail.indexOf('"');
      if (openQuoteIdx !== -1) {
        const partial = tail.slice(openQuoteIdx + 1).replace(/\n/g, ' ').replace(/\"/g, '"').replace(/\$/, '');
        if (partial.length > 2) paras.push(partial + ' ▌');
      }
      if (paras.length > 0) {
        streamBody.innerHTML = paras.map(p => `<p>${highlightText(p, camp)}</p>`).join('');
        main.scrollTop = main.scrollHeight;
      }
    }
  }

  async function dispatchTurnRequest() {
    if (!pendingTurnPayload) return;
    const payload = pendingTurnPayload;
    const camp = getActiveCampaign();
    if (camp.id !== payload.campaignId) return;
    const h = camp.hero;
    camp.worldClock = camp.worldClock || { day: 1, timeOfDay: "Morning", weather: "Clear" };

    document.querySelectorAll('.choice-btn, .send-btn').forEach(b => b.disabled = true);
    document.getElementById('retry-banner').classList.remove('show');

    const streamBox = document.getElementById('streaming-box');
    const streamLoc = document.getElementById('stream-location');
    const streamTitle = document.getElementById('stream-title');
    const streamBody = document.getElementById('stream-body');
    streamLoc.textContent = 'WEAVING FATE...';
    streamTitle.textContent = payload.actionMeta.badge;
    streamBody.innerHTML = '<p style="color:var(--muted);">Consulting the chronicles...</p>';
    streamBox.style.display = 'block';

    const main = document.getElementById('main-scroll');
    main.scrollTop = main.scrollHeight;

    // Token-optimized compact context with full companion gender & description
    const recentContext = camp.entries.filter(e => !e.isOoc && !e.isMilestone).slice(-2).map(e => e.narrative.join('
')).join('
---
');
    const companionsTxt = (camp.companions || []).map(c => `${c.name} [${c.gender || 'Unspecified'}] (Lvl ${c.level || 1}, ${c.role || 'Ally'}): ${c.desc}`).join('; ') || 'None';
    const questsTxt = (camp.quests || []).filter(q => q.status === 'active').map(q => `${q.title}: ${q.desc}`).join('; ') || 'Open exploration';
    const localCodex = [
      ...(camp.characterpedia || []).slice(0, 4).map(c => `${c.name} [${c.isPartner ? 'Significant Other' : c.attitude}, ${c.trust ?? 50}%]`),
      ...(camp.beastpedia || []).slice(0, 3).map(b => `${b.name} [Tier ${b.tier}]`)
    ].join('; ');
    const combatTxt = (camp.combat && camp.combat.active)
      ? `ACTIVE COMBAT vs ${camp.combat.enemyName} (${camp.combat.enemyHp}/${camp.combat.enemyMaxHp} HP${camp.combat.threatDistance ? ', Distance: ' + camp.combat.threatDistance : ''})`
      : 'Not in combat';

    const targetChoiceCount = Math.random() < 0.5 ? 3 : 4;
    const systemInstruction = `You are the AI Game Master for The Antique Dal's Inn ("${camp.genre}" in "${camp.worldName}").
${getPersonaPrompt(appState.gmPersona)}
LORE: ${camp.worldLore}
CLOCK & PLACE: Day ${camp.worldClock.day}, ${camp.worldClock.timeOfDay}, ${camp.worldClock.weather} @ ${camp.currentLocation || camp.worldName}
MEMORY LEDGER:
${camp.memoryLedger || 'Beginning of campaign.'}
HERO: ${h.name} (${h.archetype} Lvl ${h.level}, HP ${h.hp}/${h.maxHp}, AC ${h.ac}, ${h.currency} ${h.currencyName}).
PARTY & COMPANIONS (Strictly respect their exact gender/pronouns): ${companionsTxt}
CODEX: ${localCodex || 'None'}
ACTIVE QUESTS: ${questsTxt} | COMBAT: ${combatTxt}
STRICT RULES:
1. Write 2-3 vivid paragraphs in "narrative".
2. FAILED ROLL CONSEQUENCES & THREAT ESCALATION: Never grant a free, consequence-free retry when a roll fails against enemies or hazards. On a failed check, escalate the threat tangibly: close the enemy's distance in "threatDistance" (e.g. from "10 paces away" to "5 paces — lunging in" to "In melee reach!"), deal grazing HP damage, inflict a condition (Off-Balance, Cornered, Bleeding), or ruin the failed approach so the next round's choices are harder/different.
3. PACING & XP: Keep "xpDelta" small for a long campaign: 1 for travel/talk, 2-3 for fights/discoveries, 4-6 ONLY for completing a major quest.
4. 4 POWERS ("powerGain"): Routine combat or travel should have power="none", sourceTier="none", callout="". To advance the Four Powers, reward players who seek out ancient ruins, martial masters, arcane libraries, spirit-haunted rivers/forests/graveyards, or churches/acts of mercy:
   - Set sourceTier="major" when studying with a martial master, deciphering ancient ruins/runes ("aura"), researching in a library/grimoire/ley-line ("magic"), communing at deep rivers/forests/graveyards ("spirits"), or praying in a church / saving innocents ("holy" with a callout like "The holy light shines upon you...").
   - Set sourceTier="minor" for brief ambient resonance in the field. Periodically include leads or choices toward nearby ruins, libraries, shrines, or masters.
5. CODEX & PARTY ("codexDelta"): Emit ONLY creatures ("beast") or NPCs ("char") newly encountered or updated this turn (empty [] otherwise). Set joinedParty=true if an NPC joins the party. Award "companionXpDelta" (0..2) when companions assist.
6. SITUATIONAL PARABOLA CHOICES: Provide ${targetChoiceCount} choices. choices[0] MUST be front="No Roll", skill="No Roll". choices[1..${targetChoiceCount - 1}] MUST use ${targetChoiceCount - 1} DIFFERENT fronts and ONLY valid skills (${VALID_SKILLS.join(', ')}), spreading DCs along a situational bell-curve: 1 safe low-risk option (DC 7–9), 1–2 standard situational options (DC 11–14), and 1 high-risk heroic gambit (DC 16–19).
7. FACTIONS ("factionUpdate"): Set name="", delta=0, note="" unless the action meaningfully shifts regional faction reputation (-15 to +15).`;

    const failTag = payload.isFail ? '
IMPORTANT: The player FAILED this check—escalate enemy proximity/danger or inflict a real setback!' : '';
    const userPrompt = `RECENT:
${recentContext}

ACTION: ${payload.actionText}
ROLL: ${payload.rollSummary}${failTag}`;

    try {
      const { response, format } = await fetchTurnStream(appState.model, systemInstruction, userPrompt, true);

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let fullJsonText = '';
      let sseBuffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const lines = sseBuffer.split('
');
        sseBuffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;
          try {
            const chunk = JSON.parse(jsonStr);
            const partText = format === 'gemini'
              ? (chunk.candidates?.[0]?.content?.parts?.[0]?.text || '')
              : (chunk.choices?.[0]?.delta?.content || '');
            fullJsonText += partText;
            renderLiveStreamingNarrative(fullJsonText, streamLoc, streamTitle, streamBody, camp, main);
          } catch (e) {}
        }
      }

      const cleanJson = fullJsonText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = safeJsonParse(cleanJson);

      // O(1) lightweight undo snapshot
      camp.historySnapshots = camp.historySnapshots || [];
      camp.historySnapshots.push(JSON.stringify({
        round: camp.round,
        hero: camp.hero,
        equipped: camp.equipped,
        inventory: camp.inventory,
        companions: camp.companions,
        quests: camp.quests,
        beastpedia: camp.beastpedia,
        characterpedia: camp.characterpedia,
        combat: camp.combat,
        merchant: camp.merchant,
        worldClock: camp.worldClock,
        currentLocation: camp.currentLocation,
        locations: camp.locations,
        memoryLedger: camp.memoryLedger,
        entriesCount: camp.entries.length,
        choices: camp.choices
      }));
      if (camp.historySnapshots.length > 15) camp.historySnapshots.shift();

      camp.round += 1;
      const hpChange = Number(parsed.hpDelta || 0);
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
      camp.worldClock = {
        day: Math.max(camp.worldClock.day, parsed.dayNumber || camp.worldClock.day),
        timeOfDay: parsed.timeOfDay || camp.worldClock.timeOfDay,
        weather: parsed.weather || camp.worldClock.weather
      };
      if (parsed.discoveredPlaceName) {
        camp.currentLocation = parsed.discoveredPlaceName;
        camp.locations = camp.locations || [];
        if (!camp.locations.some(l => l.name.toLowerCase() === parsed.discoveredPlaceName.toLowerCase())) {
          camp.locations.push({ name: parsed.discoveredPlaceName, note: parsed.discoveredPlaceNote || '' });
          addUniqueHighlight(camp, 'lore', parsed.discoveredPlaceName);
          showToast(`🧭 Discovered: ${parsed.discoveredPlaceName}`);
        }
      }

      // Combat & Threat Proximity State Machine
      camp.combat = {
        active: !!parsed.combatActive && (parsed.enemyHp || 0) > 0,
        enemyName: parsed.enemyName || '',
        enemyHp: Math.max(0, parsed.enemyHp || 0),
        enemyMaxHp: Math.max(1, parsed.enemyMaxHp || parsed.enemyHp || 1),
        threatDistance: parsed.threatDistance || ''
      };

      // Merchant State
      if (parsed.merchantShopName && Array.isArray(parsed.merchantItems) && parsed.merchantItems.length > 0) {
        camp.merchant = { shopName: parsed.merchantShopName, items: parsed.merchantItems };
        showToast(`🛒 ${parsed.merchantShopName} opened in Gear tab!`);
      }

      if (parsed.turnSummaryBullet) {
        const bullet = `• R${camp.round}: ${parsed.turnSummaryBullet.replace(/^[•\-*\s]+/, '')}`;
        const existingLines = (camp.memoryLedger || '').split('
').filter(Boolean);
        existingLines.push(bullet);
        camp.memoryLedger = existingLines.slice(-12).join('
').slice(0, 1500);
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
        camp.choices = parsed.choices.slice(0, targetChoiceCount).map(c => ({
          ...c,
          skill: c.front === 'No Roll' ? 'No Roll' : normalizeSkillName(c.skill)
        }));
      }

      pendingTurnPayload = null;
      streamBox.style.display = 'none';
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
      document.getElementById('retry-msg').textContent = `Connection failed (${err.message}). Your roll is preserved.`;
      document.getElementById('retry-banner').classList.add('show');
    } finally {
      document.querySelectorAll('.choice-btn, .send-btn').forEach(b => b.disabled = false);
    }
  }
