// ============================================================================

// state.js — State Management, IndexedDB, XP/Power Math, Factions & Crafting

// ============================================================================


  const APP_STORAGE_KEY = 'antique_dals_inn_v10';
  const IDB_NAME = 'AntiqueDalsInnDB';
  const IDB_STORE = 'stateStore';

  const VALID_SKILLS = [
    "Ranged", "One Handed", "Two Handed",
    "Acrobatics", "Sleight Of Hand", "Stealth", "Lockpicking",
    "Destruction", "Regeneration", "Necromancy", "Alteration", "Bloodmancy", "Illusion",
    "Deception", "Persuasion", "Performance", "Intimidation", "Seduction", "Bartering",
    "Aura Mastery", "Spirit Power", "Holy Power", "Sanctification"
  ];

  const SKILL_ALIASES = {
    "athletics": "One Handed",
    "melee": "One Handed",
    "swordsmanship": "One Handed",
    "arcana": "Destruction",
    "detect magic": "Alteration",
    "aura": "Aura Mastery",
    "spirit": "Spirit Power",
    "spirits": "Spirit Power",
    "spirit communion": "Spirit Power",
    "holy": "Holy Power",
    "holy grace": "Holy Power",
    "smite": "Holy Power",
    "blessing": "Sanctification",
    "prayer": "Sanctification",
    "medicine": "Regeneration",
    "perception": "Acrobatics",
    "investigation": "Sleight Of Hand",
    "diplomacy": "Persuasion",
    "speech": "Persuasion"
  };

  function normalizeSkillName(raw) {
    if (!raw || raw === 'No Roll') return 'No Roll';
    const exact = VALID_SKILLS.find(s => s.toLowerCase() === String(raw).trim().toLowerCase());
    if (exact) return exact;
    const alias = SKILL_ALIASES[String(raw).trim().toLowerCase()];
    return alias || "One Handed";
  }

  function calcMaxXpForLevel(lvl) {
    return Math.round(40 * Math.pow(Math.max(1, lvl), 1.5));
  }

  function formatPct(val) {
    const num = Number(val) || 0;
    return Number.isInteger(num) ? `${num}` : num.toFixed(1);
  }

  // Continuous 0.0% - 1.0% diminishing-return roll (~10% base chance for a full 1.0%, +2.0% on Nat 20)
  function rollPowerBreakthrough(currentVal, isCritSuccess, sourceTier) {
    const cur = Math.max(0, Math.min(100, Number(currentVal) || 0));
    if (cur >= 100) return 0;
    // Higher current resonance lowers both the 1.0% breakthrough chance and the average gain
    const diminish = Math.max(0.12, 1 - (cur / 110));

    if (isCritSuccess) {
      const critGain = Math.max(1.0, Math.min(2.0, Number((1.0 + Math.random() * diminish).toFixed(1))));
      return critGain;
    }

    const isMajor = sourceTier === 'major';
    // ~10% chance at ~20-25% resonance for major study (ruins/masters/libraries), tapering down as mastery grows
    const fullOneChance = (isMajor ? 0.12 : 0.04) * diminish;
    if (Math.random() < fullOneChance) {
      return 1.0;
    }

    // Continuous 0.0% to 0.9% fractional gain
    const ceiling = isMajor ? 0.85 : 0.40;
    const raw = Math.random() * ceiling * diminish;
    return Math.min(0.9, Number(raw.toFixed(1)));
  }


  // Saves and images share one database (version 2). Opening it with an older
  // version number fails, which is what silently broke saves before v22.
  function idbSave(data) {
    return openAppDb().then((db) => new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, APP_STORAGE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = tx.onabort = () => { console.warn('save failed', tx.error); resolve(false); };
    })).catch((e) => { console.warn('save failed', e); return false; });
  }

  function idbLoad() {
    return openAppDb().then((db) => new Promise((resolve) => {
      const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(APP_STORAGE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    })).catch(() => null);
  }

  (function initManifest() {
    try {
      const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="36" fill="#090b0a"/><rect x="12" y="12" width="168" height="168" rx="28" fill="#111513" stroke="#2dd4bf" stroke-width="6"/><text x="96" y="112" font-family="Georgia,serif" font-size="64" font-weight="bold" fill="#2dd4bf" text-anchor="middle">DI</text></svg>`;
      const iconUrl = 'data:image/svg+xml;base64,' + btoa(iconSvg);
      const manifest = {
        name: "The Antique Dal's Inn",
        short_name: "Dal's Inn",
        start_url: "./",
        display: "standalone",
        background_color: "#090b0a",
        theme_color: "#090b0a",
        icons: [{ src: iconUrl, sizes: "192x192", type: "image/svg+xml" }]
      };
      const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
      document.getElementById('pwa-manifest').href = URL.createObjectURL(manifestBlob);
    } catch (e) {}
  })();

  function makeAvatarSvg(label, color1, color2, accent) {
    return "data:image/svg+xml;utf8," + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${color1}"/>
            <stop offset="100%" stop-color="${color2}"/>
          </linearGradient>
        </defs>
        <rect width="120" height="120" fill="url(#bg)"/>
        <circle cx="60" cy="46" r="22" fill="#d4a373"/>
        <path d="M36 42 Q60 14 84 42 Q80 24 60 22 Q40 24 36 42 Z" fill="#4a3525"/>
        <path d="M26 116 Q30 78 60 78 Q90 78 94 116 Z" fill="#1e293b"/>
        <text x="60" y="108" font-family="sans-serif" font-size="11" font-weight="bold" fill="${accent}" text-anchor="middle">${label.slice(0, 10).toUpperCase()}</text>
      </svg>
    `);
  }


  const DAL_CAMPAIGN = {
    id: 'camp_dal_default',
    worldName: "Crosshaven & The Northern Marshes",
    genre: "Classic Fantasy (a varied world)",
    worldLore: "A bleak, rain-slicked realm where aura, arcane magic, restless spirits, and fading holy grace exist as fractured shards of an ancient Original Power.",
    worldClock: { day: 1, timeOfDay: "Morning", weather: "Cold Marsh Mist" },
    currentLocation: "North Fen Road",
    locations: [
      { name: "Old Greg's Tavern", note: "Crosshaven common room & cold cellar" },
      { name: "Crosshaven Square", note: "Reeve's bounty post & drayman wagons" },
      { name: "North Fen Road", note: "Raised gravel dyke cutting into northern peat marsh" }
    ],
    memoryLedger: "• Woke at Old Greg's Tavern in Crosshaven; hauled 8 cider barrels to clear debt and earned breakfast for himself and his large white-and-golden tomcat Crystal.\n• Accepted the Reeve's bounty on herbalist Frida Quenby (20 silver alive / 5 location), wanted for burning Master Hemlock's winter rye and hiding in the flooded cellar of the drowned wheelhouse.\n• Drayman Jasper Ingram warned Dal of blind, calf-sized subterranean bog-crawlers lurking under the peat off the North Fen Road.\n• Bought harsh grain spirits, exited Crosshaven's north gate, and stepped off the dyke into the peat—rolling a Natural 20 to search the reedline.",
    avatar: makeAvatarSvg("DAL", "#133834", "#091514", "#2dd4bf"),
    round: 10,
    combat: { active: false, enemyName: "", enemyHp: 0, enemyMaxHp: 0, threatDistance: "" },
    merchant: null,
    hero: {
      name: "Dal",
      archetype: "Holy Spiritblade",
      bio: "25yo, slightly taller/larger, light brown hair. Seeks to merge Aura, Magic, Spirits, and Holy Power on his sword to uncover the Original Power.",
      level: 2,
      hp: 28,
      maxHp: 28,
      xp: 18,
      maxXp: calcMaxXpForLevel(2),
      baseAc: 10,
      ac: 12,
      currencyName: "Crowns",
      currency: 14,
      conditions: [],
      ambitionTitle: "Four-Power Sword Convergence (Original Power)",
      tracks: [
        { key: "aura", label: "Aura Resonance", val: 25, color: "hp" },
        { key: "magic", label: "Magic Resonance", val: 20, color: "purple" },
        { key: "spirits", label: "Spirits Resonance", val: 20, color: "blue" },
        { key: "holy", label: "Holy Power Resonance", val: 30, color: "gold" }
      ],
      skills: {
        Brute: { "Ranged": 0, "One Handed": 7, "Two Handed": 1 },
        Thief: { "Acrobatics": 2, "Sleight Of Hand": -1, "Stealth": -2, "Lockpicking": 0 },
        Magician: { "Destruction": 3, "Regeneration": 2, "Necromancy": 4, "Alteration": 3, "Bloodmancy": 1, "Illusion": 2 },
        "Silver Tongue": { "Deception": -1, "Persuasion": 3, "Performance": -1, "Intimidation": 1, "Seduction": -2, "Bartering": 0 },
        "Spirit & Holy": { "Aura Mastery": 3, "Spirit Power": 3, "Holy Power": 4, "Sanctification": 2 }
      },
      skillXp: { "Bartering": 1 }
    },
    equipped: [
      { name: "Heirloom Iron Longsword", sub: "One-Handed · 1d6 Damage · Vessel of the 4 Powers", stat: "+2 ATK", acBonus: 0, bonusSkill: "One Handed", bonusVal: 0, color: "var(--gold)" },
      { name: "Worn Cotton Tunic", sub: "Chest Armor", stat: "+2 AC", acBonus: 2, bonusSkill: "", bonusVal: 0, color: "var(--blue)" },
      { name: "Mother's Prayer Beads", sub: "Necklace · Holy Focus", stat: "+1 Regen", acBonus: 0, bonusSkill: "Regeneration", bonusVal: 1, color: "var(--muted)" }
    ],
    spells: [
      { name: "Healing Hands", desc: "Fledgling · Restores 1d4 + Regeneration HP", healDice: 4, skillBonus: "Regeneration" }
    ],
    inventory: [
      { name: "Pale Verdant Draught", desc: "Diluted · Restores +25% HP", qty: 1, healPct: 0.25 },
      { name: "Tin Flask of Grain Spirits", desc: "Common · Restores +25% HP", qty: 1, healPct: 0.25 },
      { name: "Frida Quenby's Bounty Parchment", desc: "20 Silver alive · Flooded cellar of drowned wheelhouse", qty: 1, healPct: 0 }
    ],
    companions: [
      {
        name: "Crystal",
        gender: "Male (he/him)",
        role: "Feline Familiar · Scout",
        level: 1,
        xp: 6,
        maxXp: 20,
        status: "Devoted",
        traits: ["Marsh-Fastidious (+1 Trap & Ambush Sense)"],
        desc: "A large, unusually strong and intelligent male white-and-golden tomcat (he/him) with piercing blue eyes. Aristocratic and fastidious—despises swamp mud and filth. Only lets Dal pet him."
      }
    ],
    factions: [
      { name: "Crosshaven Reeve's Guard", standing: 52, status: "Neutral", note: "Enforces bounties & gate tolls in Crosshaven." },
      { name: "Crosshaven Merchant Guild", standing: 55, status: "Cordial", note: "Sponsors Saltmarch caravan protection bounties." },
      { name: "Fenland Hedge-Witches", standing: 30, status: "Wary", note: "Herbalists & outcasts lurking deep in the northern peat." }
    ],
    quests: [
      { id: "q_frida", status: "active", title: "Bounty: Frida Quenby (20 Silver alive / 5 location)", desc: "Wanted for burning Master Hemlock's winter rye. Fled to the flooded cellar of the drowned wheelhouse two leagues up North Fen Road. Bring rope and don't listen to her words." },
      { id: "q_saltmarch", status: "active", title: "Saltmarch Outriders (10 Crowns / head)", desc: "Merchant guild bounty for proof of whatever is killing caravan outriders east in the Saltmarch without leaving tracks." }
    ],
    beastpedia: [
      {
        id: "beast_bog_crawler",
        name: "Subterranean Bog-Crawler",
        tier: 1,
        habitat: "Northern Marshes · North Fen Road",
        summary: "Blind, calf-sized peat burrowers described by Jasper Ingram. Said to erupt from waterlogged reed-mats when disturbed.",
        weaknesses: "???",
        stats: "???",
        visualPrompt: "Calf-sized blind subterranean marsh crustacean-insectoid with mottled gray chitin, milky sensory pits, and barbed legs emerging from black peat.",
        imageUrl: ""
      }
    ],
    characterpedia: [
      {
        id: "char_old_greg",
        name: "Old Greg",
        tier: 2,
        attitude: "Warming",
        trust: 65,
        isPartner: false,
        locationFound: "Old Greg's Tavern, Crosshaven",
        summary: "Three-fingered tavernkeeper in Crosshaven. Gruff, practical, and sharp-eyed; warned Dal to bring rope for Frida Quenby and not to listen to her silver tongue.",
        stats: "Unlocks if recruited to party",
        visualPrompt: "Weathered middle-aged tavernkeeper missing two fingers, stained linen apron, scarred knuckles, warm lantern light in a dark timber inn.",
        imageUrl: ""
      },
      {
        id: "char_jasper_ingram",
        name: "Jasper Ingram",
        tier: 2,
        attitude: "Curious",
        trust: 55,
        isPartner: false,
        locationFound: "Crosshaven Square",
        summary: "Mud-splattered Crosshaven drayman who hauls freight along the fen dykes. Warned Dal about blind subterranean bog-crawlers lurking under the peat.",
        stats: "Unlocks if recruited to party",
        visualPrompt: "Stocky mud-stained wagon drayman in heavy wool cloak, wary eyes, standing beside a draft cart on a misty road.",
        imageUrl: ""
      },
      {
        id: "char_frida_quenby",
        name: "Frida Quenby",
        tier: 1,
        attitude: "Hostile",
        trust: 10,
        isPartner: false,
        locationFound: "Drowned Wheelhouse (Bounty Lead)",
        summary: "Wanted herbalist accused of burning Master Hemlock's winter rye and setting three hounds on town guards. Rumored to wield persuasive words or strange hedge-magic.",
        stats: "???",
        visualPrompt: "Wild-haired swamp herbalist in soot-stained shawl surrounded by medicinal pouches and eerie marsh smoke.",
        imageUrl: ""
      }
    ],
    highlightTerms: {
      hero: ["Dal", "Crystal", "Natural 20", "Nat 20"],
      npc: ["Old Greg", "Jasper Ingram", "Frida Quenby"],
      lore: ["Crosshaven", "North Fen Road", "Saltmarch", "Heirloom Iron Longsword", "Mother's Prayer Beads", "Original Power", "Holy Power", "Spiritblade", "bog-crawlers", "bog-crawler", "drowned wheelhouse"]
    },
    entries: [
      {
        location: "CROSSHAVEN OUTSKIRTS · MORNING",
        title: "North Fen Road",
        imageUrl: "",
        action: null,
        narrative: [
          "Now, the massive iron-bound town gates of Crosshaven loom behind Dal, their spiked portcullis casting long shadows across the churned mud. The dry gravel quickly yields to a desolate dyke cutting through the vast expanse of the northern marshes. Pale sunlight struggles through rising vapor, gleaming weakly off stagnant pools choked with dead rushes.",
          "Beside Dal's boots, Crystal picks his way along the narrow spine of hard-packed earth. The great tomcat lifts each white paw with exaggerated distress, casting an outraged glance across the boundless, dreary swamp as if the landscape itself were an affront to good breeding. He gives a faint, pathetic shudder, staying glued to Dal's heels.",
          "Behind them, the smoke and sturdy timber walls of Crosshaven fade into the morning haze. Ahead, the road runs desolate toward the drowned wheelhouse. Remembering Jasper Ingram's warning about blind subterranean bog-crawlers, Dal just stepped off the center gravel into the spongy black peat to search the reedline—rolling a Natural 20."
        ]
      }
    ],
    choices: [
      { front: "No Roll", skill: "No Roll", dc: 0, presetNat: 20, text: "Resolve your queued Natural 20 reedline search: read the peat and dead rushes before anything strikes." },
      { front: "Brute", skill: "One Handed", dc: 12, text: "Draw your Heirloom Iron Longsword and probe the black peat ahead with the blade's flat to provoke any lurking crawler." },
      { front: "Magician", skill: "Necromancy", dc: 12, text: "Pulse your spirit-sight into the stagnant marsh water to sense lingering death-echoes or subterranean life beneath the mud." },
      { front: "Thief", skill: "Acrobatics", dc: 11, text: "Vault lightly onto a cluster of tangled dead willow roots above the mire to keep clear of sunken burrows." }
    ],
    historySnapshots: []
  };

  let appState = loadLocalSync();
  let selectedGenre = "Classic Fantasy (a varied world)";
  let pendingTurnPayload = null;
  let currentLevelBoons = [];
  let selectedLevelBoonIdx = 0;
  let pendingCompanionLevelUpIdx = -1;
  let currentCompPerks = [];
  let selectedCompPerkIdx = 0;

  // Render cache to avoid re-running regex highlighting over old entries on every render
  const entryHtmlCache = new Map();


  function loadLocalSync() {
    try {
      for (const key of [APP_STORAGE_KEY, 'antique_dals_inn_v6', 'antique_dals_inn_v5', 'antique_dals_inn_v4', 'ogt_multiverse_v1']) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0) {
            return normalizeAppState(parsed);
          }
        }
      }
    } catch (e) {}
    return normalizeAppState(null);
  }

  function hydrateCampaignDefaults(c) {
    c.hero = c.hero || {};
    c.hero.baseAc = Number(c.hero.baseAc || 10);
    c.hero.maxXp = Math.max(calcMaxXpForLevel(c.hero.level || 1), Number(c.hero.maxXp || 40));
    c.hero.skillXp = c.hero.skillXp || {};
    c.hero.conditions = c.hero.conditions || [];
    c.hero.skills = c.hero.skills || {};
    if (!c.hero.skills["Spirit & Holy"]) {
      c.hero.skills["Spirit & Holy"] = {
        "Aura Mastery": 2,
        "Spirit Power": 2,
        "Holy Power": 3,
        "Sanctification": 1
      };
    }
    c.companions = (c.companions || []).map(comp => {
      const isCrystal = String(comp.name || '').toLowerCase() === 'crystal';
      return {
        gender: comp.gender || (isCrystal ? 'Male (he/him)' : 'Unspecified'),
        role: comp.role || (isCrystal ? 'Feline Familiar · Scout' : 'Party Ally'),
        level: comp.level || 1,
        xp: comp.xp || 4,
        maxXp: comp.maxXp || 20,
        traits: Array.isArray(comp.traits) ? comp.traits : (isCrystal ? ['Marsh-Fastidious (+1 Trap & Ambush Sense)'] : ['Loyal Companion']),
        ...comp
      };
    });
    c.schemaVersion = 14;
    if (!Array.isArray(c.factions)) {
      c.factions = c.id === 'camp_dal_default'
        ? JSON.parse(JSON.stringify(DAL_CAMPAIGN.factions))
        : [{ name: `${c.worldName} Watch`, standing: 50, status: "Neutral", note: "Local regional authority." }];
    }
    c.beastpedia = c.beastpedia || (c.id === 'camp_dal_default' ? JSON.parse(JSON.stringify(DAL_CAMPAIGN.beastpedia)) : []);
    if (!c.characterpedia) {
      c.characterpedia = (c.npcs || []).map((n, i) => ({
        id: 'char_' + i + '_' + n.name.toLowerCase().replace(/\W+/g, '_'),
        name: n.name,
        tier: 2,
        attitude: n.attitude || 'Curious',
        trust: typeof n.trust === 'number' ? n.trust : 50,
        isPartner: false,
        locationFound: c.worldName,
        summary: n.desc || '',
        stats: 'Unlocks if recruited to party',
        visualPrompt: `Fantasy RPG portrait of ${n.name}: ${n.desc || ''}`,
        imageUrl: ''
      }));
    }
    // Deduplicate quests by normalized prefix
    if (Array.isArray(c.quests)) {
      const seen = new Set();
      c.quests = c.quests.filter(q => {
        const key = String(q.title || '').split('(')[0].trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    return c;
  }

  function normalizeAppState(parsed) {
    if (!parsed || !Array.isArray(parsed.campaigns) || parsed.campaigns.length === 0) {
      return {
        provider: 'gemini',
        customBaseUrl: '',
        apiKey: '',
        model: 'gemini-3.5-flash-lite',
        imageProvider: 'horde',
        gmPersona: 'storyteller',
        ttsVoiceUri: '',
        ttsRate: 0.95,
        ttsEngine: 'system',
        neuralVoice: 'am_fenrir',
        onboardingSeen: false,
        openMenuOnBoot: false,
        menuBootV21: true,
        showCustomBar: false,
        ambientOn: false,
        ttsOn: false,
        trivialFights: 'auto',
        activeCampaignId: DAL_CAMPAIGN.id,
        campaigns: [hydrateCampaignDefaults(JSON.parse(JSON.stringify(DAL_CAMPAIGN)))]
      };
    }
    return {
      provider: parsed.provider || 'gemini',
      customBaseUrl: parsed.customBaseUrl || '',
      apiKey: parsed.apiKey || '',
      model: parsed.model === 'gemini-2.5-flash' ? 'gemini-3.5-flash-lite' : (parsed.model || 'gemini-3.5-flash-lite'),
      imageProvider: parsed.imageProvider || 'horde',
      gmPersona: parsed.gmPersona || 'storyteller',
      ttsVoiceUri: parsed.ttsVoiceUri || '',
      ttsRate: parsed.ttsRate || 0.95,
      ttsEngine: parsed.ttsEngine || 'system',
      neuralVoice: parsed.neuralVoice || 'am_fenrir',
      onboardingSeen: parsed.onboardingSeen !== undefined ? !!parsed.onboardingSeen : !!parsed.apiKey,
      openMenuOnBoot: (parsed.menuBootV21 && parsed.openMenuOnBoot !== undefined) ? !!parsed.openMenuOnBoot : false,
      menuBootV21: true,
      savedAt: Number(parsed.savedAt) || 0,
      showCustomBar: !!parsed.showCustomBar,
      ambientOn: !!parsed.ambientOn,
      ttsOn: !!parsed.ttsOn,
      trivialFights: ['auto', 'ask', 'always'].includes(parsed.trivialFights) ? parsed.trivialFights : 'auto',
      activeCampaignId: parsed.activeCampaignId || parsed.campaigns[0].id,
      campaigns: parsed.campaigns.map(hydrateCampaignDefaults)
    };
  }

  function scrollToLatestStory() {
    const main = document.getElementById('main-scroll');
    if (!main) return;
    requestAnimationFrame(() => {
      main.scrollTop = main.scrollHeight;
      setTimeout(() => { main.scrollTop = main.scrollHeight; }, 90);
    });
  }

  function shareAppWithFriends() {
    const shareUrl = window.location.href.split('#')[0];
    const shareData = {
      title: "The Antique Dal's Inn — Solo AI RPG",
      text: "Play The Antique Dal's Inn! Create your own hero or play Dal's chronicle locally on your phone with your own free Gemini or AI API key.",
      url: shareUrl
    };
    if (navigator.share) {
      navigator.share(shareData).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).then(() => showToast('🔗 App link copied! Send it to your friends.'));
    } else {
      prompt('Share this link with friends:', shareUrl);
    }
  }


  let saveWarned = false;
  function saveAppState() {
    appState.savedAt = Date.now();
    idbSave(appState).then((ok) => {
      if (!ok && !saveWarned && typeof showToast === 'function') { saveWarned = true; showToast('Warning: the full save failed. Progress is kept in a smaller backup; export your campaign from Settings to be safe.'); }
    });
    try {
      localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(appState));
    } catch (e) {
      try {
        const lite = JSON.parse(JSON.stringify(appState));
        lite.campaigns.forEach(c => {
          (c.entries || []).forEach(ent => { ent.imageUrl = ''; });
          (c.beastpedia || []).forEach(b => { b.imageUrl = ''; });
          (c.characterpedia || []).forEach(ch => { ch.imageUrl = ''; });
        });
        localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(lite));
      } catch (e2) {}
    }
  }

  function getActiveCampaign() {
    return appState.campaigns.find(c => c.id === appState.activeCampaignId) || appState.campaigns[0];
  }

  // 1-Tap Recalibration for saves that leveled too fast under old v9 math
  function recalibrateLongCampaignStats() {
    const camp = getActiveCampaign();
    const h = camp.hero;
    if (!confirm(`Recalibrate ${h.name} to a balanced long-campaign pace (Level 2, ~25–30% powers) while keeping all your Round ${camp.round} story, loot, and locations?`)) return;

    h.level = 2;
    h.xp = 32;
    h.maxXp = calcMaxXpForLevel(2);
    h.maxHp = 28;
    h.hp = Math.min(28, h.hp);
    h.baseAc = 10;
    recalculateAc(camp);

    if (h.skills && h.skills.Brute && h.skills.Brute["One Handed"] > 7) {
      h.skills.Brute["One Handed"] = 7;
    }
    if (Array.isArray(h.tracks)) {
      const defaults = { aura: 28, magic: 22, spirits: 24, holy: 30 };
      h.tracks.forEach(t => {
        if (defaults[t.key] !== undefined) t.val = defaults[t.key];
      });
    }

    // Ensure Bog-Crawler is logged in Beastpedia if encountered
    if (camp.round >= 11 && !(camp.beastpedia || []).some(b => b.name.toLowerCase().includes('bog-crawler'))) {
      camp.beastpedia.push({
        id: 'beast_bog_crawler',
        name: 'Subterranean Bog-Crawler',
        tier: 2,
        habitat: 'The Sucking Reeds · North Fen Road',
        summary: 'Calf-sized blind peat-burrowers with gray chitin and milky sensory pits. Its marrow draws upon stagnant, curdled remnants of the Original Power.',
        weaknesses: 'Vulnerable between sensory pits and along soft underbelly plates.',
        stats: 'HP ~24 · Blind Tremorsense · Acidic Bile',
        visualPrompt: 'Calf-sized blind subterranean marsh beast with cracked gray chitin and milky sensory nodes in black peat.',
        imageUrl: ''
      });
    }

    entryHtmlCache.clear();
    saveAppState();
    renderAll();
    showToast('⚖️ Recalibrated to balanced long-campaign pace!');
  }

  function getCharacterStoryParagraph(camp) {
    const h = camp.hero;
    if (camp.id === 'camp_dal_default' && camp.round === 10) {
      return "At Round 10 on the mist-choked North Fen Road, Dal—a 25-year-old Holy Spiritblade seeking to unite Aura, Magic, Spirits, and Holy Power within his heirloom longsword—stands in the spongy black peat beside his fastidious tomcat Crystal. With a Natural 20 queued to search the reedline for subterranean bog-crawlers, he presses north toward the drowned wheelhouse to claim the bounty on Frida Quenby.";
    }
    const loc = camp.currentLocation || camp.worldName;
    const clock = camp.worldClock ? `Day ${camp.worldClock.day} (${camp.worldClock.timeOfDay})` : '';
    const comp = (camp.companions && camp.companions.length > 0) ? ` alongside ${camp.companions.map(c => c.name).join(' & ')}` : '';
    const activeQuest = (camp.quests || []).find(q => (q.status || 'active') === 'active');
    const questClause = activeQuest ? ` Current pursuit: ${activeQuest.title}.` : '';
    const lastEntry = camp.entries && camp.entries.length > 0 ? camp.entries[camp.entries.length - 1] : null;
    const latestBeat = lastEntry && lastEntry.narrative && lastEntry.narrative.length > 0
      ? lastEntry.narrative[lastEntry.narrative.length - 1].slice(0, 165).replace(/\s+\S*$/, '…')
      : '';
    return `Round ${camp.round} · Level ${h.level} ${h.archetype} (${h.hp}/${h.maxHp} HP) at ${loc}${clock ? ' on ' + clock : ''}${comp}.${questClause} ${latestBeat ? 'Latest: "' + latestBeat + '"' : ''}`;
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function addUniqueHighlight(camp, bucket, term) {
    if (!term || typeof term !== 'string') return;
    const clean = term.trim();
    if (clean.length < 3) return;
    camp.highlightTerms = camp.highlightTerms || { hero: [], npc: [], lore: [] };
    camp.highlightTerms[bucket] = camp.highlightTerms[bucket] || [];
    if (!camp.highlightTerms[bucket].some(x => x.toLowerCase() === clean.toLowerCase())) {
      camp.highlightTerms[bucket].push(clean);
      entryHtmlCache.clear();
    }
  }

  function highlightText(rawText, camp) {
    const escaped = String(rawText)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const ht = camp.highlightTerms || { hero: [camp.hero.name], npc: [], lore: [] };
    const allTerms = Array.from(new Set([
      ...(ht.hero || []),
      ...(ht.npc || []),
      ...(ht.lore || [])
    ].filter(Boolean))).sort((a, b) => b.length - a.length);

    if (allTerms.length === 0) return escaped;
    const regex = new RegExp(`\\b(${allTerms.map(escapeRegex).join('|')})\\b`, 'g');

    return escaped.replace(regex, (match) => {
      if ((ht.hero || []).includes(match)) return `<span class="hl-hero">${match}</span>`;
      if ((ht.npc || []).includes(match)) return `<span class="hl-npc">${match}</span>`;
      return `<span class="hl-lore">${match}</span>`;
    });
  }

  function getBaseSkillModifier(camp, skillName) {
    const norm = normalizeSkillName(skillName);
    for (const front of Object.keys(camp.hero.skills)) {
      if (Object.prototype.hasOwnProperty.call(camp.hero.skills[front], norm)) {
        return camp.hero.skills[front][norm];
      }
    }
    return 0;
  }

  function getGearSkillBonus(camp, skillName) {
    let bonus = 0;
    const norm = normalizeSkillName(skillName).toLowerCase();
    (camp.equipped || []).forEach(eq => {
      if (eq.bonusSkill && normalizeSkillName(eq.bonusSkill).toLowerCase() === norm) {
        bonus += Number(eq.bonusVal || 0);
      }
    });
    return bonus;
  }

  function getTotalSkillModifier(camp, skillName) {
    return getBaseSkillModifier(camp, skillName) + getGearSkillBonus(camp, skillName);
  }

  function recalculateAc(camp) {
    let totalAc = Number(camp.hero.baseAc || 10);
    (camp.equipped || []).forEach(eq => {
      totalAc += Number(eq.acBonus || 0);
    });
    camp.hero.ac = totalAc;
  }

  function getSkillXpReq(baseVal) {
    return Math.max(3, (Math.abs(baseVal) + 3) * 2);
  }

  function awardSkillXp(camp, skillName, amount) {
    if (!skillName || skillName === 'No Roll') return;
    const norm = normalizeSkillName(skillName);
    camp.hero.skillXp = camp.hero.skillXp || {};
    for (const front of Object.keys(camp.hero.skills)) {
      if (Object.prototype.hasOwnProperty.call(camp.hero.skills[front], norm)) {
        const curBase = camp.hero.skills[front][norm];
        const req = getSkillXpReq(curBase);
        const nextXp = (camp.hero.skillXp[norm] || 0) + amount;
        if (nextXp >= req) {
          camp.hero.skills[front][norm] = curBase + 1;
          camp.hero.skillXp[norm] = nextXp - req;
          showToast(`✨ Skill Rank Up! ${norm} is now +${curBase + 1}!`);
        } else {
          camp.hero.skillXp[norm] = nextXp;
        }
        return;
      }
    }
  }


  function equipFromInventory(idx) {
    const camp = getActiveCampaign();
    const item = camp.inventory[idx];
    if (!item || !item.equipStat || item.equipStat === 'None') return;
    camp.equipped = camp.equipped || [];
    camp.equipped.push({
      name: item.name,
      sub: item.desc,
      stat: item.equipStat,
      acBonus: Number(item.acBonus || 0),
      bonusSkill: item.bonusSkill ? normalizeSkillName(item.bonusSkill) : '',
      bonusVal: Number(item.bonusVal || 0),
      color: 'var(--gold)'
    });
    item.qty -= 1;
    recalculateAc(camp);
    saveAppState();
    renderAll();
    showToast(`Equipped ${item.name}`);
  }

  function unequipGear(idx) {
    const camp = getActiveCampaign();
    const eq = camp.equipped[idx];
    if (!eq) return;
    camp.equipped.splice(idx, 1);
    camp.inventory = camp.inventory || [];
    camp.inventory.push({
      name: eq.name,
      desc: eq.sub,
      qty: 1,
      healPct: 0,
      equipStat: eq.stat,
      acBonus: eq.acBonus || 0,
      bonusSkill: eq.bonusSkill || '',
      bonusVal: eq.bonusVal || 0
    });
    recalculateAc(camp);
    saveAppState();
    renderAll();
    showToast(`Unequipped ${eq.name}`);
  }

  function dropItem(idx) {
    const camp = getActiveCampaign();
    const item = camp.inventory[idx];
    if (!item) return;
    if (!confirm(`Discard ${item.name}?`)) return;
    camp.inventory.splice(idx, 1);
    saveAppState();
    renderAll();
  }

  function buyMerchantItem(idx) {
    const camp = getActiveCampaign();
    if (!camp.merchant || !camp.merchant.items[idx]) return;
    const mi = camp.merchant.items[idx];
    if (camp.hero.currency < mi.price) {
      showToast(`Not enough ${camp.hero.currencyName || 'Crowns'}!`);
      return;
    }
    camp.hero.currency -= mi.price;
    camp.inventory = camp.inventory || [];
    camp.inventory.push({
      name: mi.name,
      desc: mi.desc,
      qty: 1,
      healPct: mi.healPct || 0,
      equipStat: mi.equipStat || '',
      acBonus: mi.acBonus || 0,
      bonusSkill: mi.bonusSkill ? normalizeSkillName(mi.bonusSkill) : '',
      bonusVal: mi.bonusVal || 0
    });
    camp.merchant.items.splice(idx, 1);
    saveAppState();
    renderAll();
    showToast(`Purchased ${mi.name}!`);
  }

  function closeMerchant() {
    const camp = getActiveCampaign();
    camp.merchant = null;
    saveAppState();
    renderAll();
  }

  function saveEditedMemory() {
    const camp = getActiveCampaign();
    camp.memoryLedger = document.getElementById('memory-ledger-editor').value.trim();
    saveAppState();
    showToast('Campaign Memory Ledger saved!');
  }

  function cycleQuestStatus(idx) {
    const camp = getActiveCampaign();
    const q = camp.quests[idx];
    if (!q) return;
    const order = ['active', 'completed', 'failed'];
    const next = order[(order.indexOf(q.status || 'active') + 1) % order.length];
    q.status = next;
    saveAppState();
    renderAll();
  }

  function forkTimeline(entryIdx) {
    const camp = getActiveCampaign();
    if (!confirm(`Create an alternate timeline fork starting right after "${camp.entries[entryIdx].title}"?`)) return;
    const forked = JSON.parse(JSON.stringify(camp));
    forked.id = 'camp_fork_' + Date.now();
    forked.worldName = `${camp.worldName} (Fork)`;
    forked.entries = forked.entries.slice(0, entryIdx + 1);
    forked.round = entryIdx + 1;
    forked.historySnapshots = [];
    appState.campaigns.unshift(forked);
    appState.activeCampaignId = forked.id;
    entryHtmlCache.clear();
    saveAppState();
    renderAll();
    showToast('Timeline forked! Choose your new path.');
  }

  // Real Raster Image Generation (AI Horde Free Diffusion · Gemini Paid · OpenAI — Zero Polygons)

  function rewindTurn() {
    const camp = getActiveCampaign();
    if (!camp.historySnapshots || camp.historySnapshots.length === 0) return;
    const prev = JSON.parse(camp.historySnapshots.pop());
    camp.round = prev.round;
    camp.hero = prev.hero;
    camp.equipped = prev.equipped;
    camp.inventory = prev.inventory;
    camp.companions = prev.companions;
    camp.quests = prev.quests;
    camp.beastpedia = prev.beastpedia || camp.beastpedia;
    camp.characterpedia = prev.characterpedia || camp.characterpedia;
    camp.combat = prev.combat;
    camp.merchant = prev.merchant;
    camp.worldClock = prev.worldClock;
    camp.currentLocation = prev.currentLocation;
    camp.locations = prev.locations;
    camp.memoryLedger = prev.memoryLedger;
    if (typeof prev.entriesCount === 'number') {
      camp.entries = camp.entries.slice(0, prev.entriesCount);
    } else if (Array.isArray(prev.entries)) {
      camp.entries = prev.entries;
    }
    camp.choices = prev.choices;
    delete camp.heroDead;
    pendingTurnPayload = null;
    entryHtmlCache.clear();
    document.getElementById('retry-banner').classList.remove('show');
    saveAppState();
    renderAll();
    showToast('Rewound to previous turn');
  }

  function useConsumable(idx) {
    const camp = getActiveCampaign();
    const item = camp.inventory[idx];
    if (!item || item.qty <= 0 || !item.healPct) return;
    if (camp.hero.hp >= camp.hero.maxHp) {
      showToast(`${camp.hero.name} is already at full HP!`);
      return;
    }
    const healAmt = Math.max(1, Math.round(camp.hero.maxHp * item.healPct));
    camp.hero.hp = Math.min(camp.hero.maxHp, camp.hero.hp + healAmt);
    item.qty -= 1;
    saveAppState();
    renderAll();
    showToast(`Used ${item.name} (+${healAmt} HP)`);
  }

  function castHealSpell(idx) {
    const camp = getActiveCampaign();
    const sp = camp.spells[idx];
    if (!sp) return;
    if (camp.hero.hp >= camp.hero.maxHp) {
      showToast(`${camp.hero.name} is already at full HP!`);
      return;
    }
    const bonus = sp.skillBonus ? getTotalSkillModifier(camp, sp.skillBonus) : 0;
    const heal = Math.max(1, Math.floor(Math.random() * (sp.healDice || 4)) + 1 + bonus);
    camp.hero.hp = Math.min(camp.hero.maxHp, camp.hero.hp + heal);
    if (sp.skillBonus) awardSkillXp(camp, sp.skillBonus, 1);
    saveAppState();
    renderAll();
    showToast(`Cast ${sp.name} (+${heal} HP)`);
  }



  // Separate IndexedDB Store for Heavy Base64 Images (Keeps Saves Lean)
  const IDB_IMG_STORE = 'imageStore';
  let appDbPromise = null;
  function openAppDb() {
    if (appDbPromise) return appDbPromise;
    appDbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        if (!db.objectStoreNames.contains(IDB_IMG_STORE)) db.createObjectStore(IDB_IMG_STORE);
      };
      req.onsuccess = () => { const db = req.result; db.onversionchange = () => { db.close(); appDbPromise = null; }; resolve(db); };
      req.onerror = () => { appDbPromise = null; reject(req.error); };
    });
    return appDbPromise;
  }

  async function idbSaveImage(imgKey, dataUrl) {
    try {
      const db = await openAppDb();
      const tx = db.transaction(IDB_IMG_STORE, 'readwrite');
      tx.objectStore(IDB_IMG_STORE).put(dataUrl, imgKey);
    } catch (e) {}
  }

  async function idbLoadImage(imgKey) {
    try {
      const db = await openAppDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_IMG_STORE, 'readonly');
        const req = tx.objectStore(IDB_IMG_STORE).get(imgKey);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (e) { return null; }
  }

  // Hierarchical Memory Compression (Prevents 150+ Round Amnesia)
  function updateHierarchicalMemory(camp, turnSummaryBullet) {
    if (!turnSummaryBullet) return;
    const bullet = `• R${camp.round}: ${turnSummaryBullet.replace(/^[•\-*\s]+/, '')}`;
    const lines = (camp.memoryLedger || '').split('\n').filter(Boolean);
    const chapterHeader = lines.find(l => l.startsWith('[CHRONICLE ARCHIVE]')) || '';
    const recentBullets = lines.filter(l => !l.startsWith('[CHRONICLE ARCHIVE]'));
    recentBullets.push(bullet);

    if (recentBullets.length > 12) {
      const overflow = recentBullets.splice(0, recentBullets.length - 8);
      const condensed = overflow.map(b => b.replace(/^•\s*R\d+:\s*/, '')).join('; ');
      const prevArchive = chapterHeader.replace(/^\[CHRONICLE ARCHIVE\]\s*/, '');
      const mergedArchive = (prevArchive ? prevArchive + ' | ' : '') + condensed;
      camp.memoryLedger = `[CHRONICLE ARCHIVE] ${mergedArchive.slice(-750)}\n` + recentBullets.join('\n');
    } else {
      camp.memoryLedger = (chapterHeader ? chapterHeader + '\n' : '') + recentBullets.join('\n');
    }
  }

  // Floating Combat Popups & Vignette Flash
  function triggerFloatingFeedback(hpDelta, currencyDelta) {
    if (hpDelta < 0) {
      document.body.classList.remove('hit-flash');
      void document.body.offsetWidth;
      document.body.classList.add('hit-flash');
      spawnFloatingPill(`${hpDelta} HP`, 'dmg');
    } else if (hpDelta > 0) {
      spawnFloatingPill(`+${hpDelta} HP`, 'heal');
    }
    if (currencyDelta && currencyDelta !== 0) {
      setTimeout(() => {
        spawnFloatingPill(`${currencyDelta > 0 ? '+' : ''}${currencyDelta} Coin`, 'coin');
      }, hpDelta !== 0 ? 350 : 0);
    }
  }

  function spawnFloatingPill(text, cls) {
    const el = document.createElement('div');
    el.className = `floating-num ${cls}`;
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }

  // Mobile Soft-Keyboard visualViewport Adjustment
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      document.body.style.height = window.visualViewport.height + 'px';
    });
  }
