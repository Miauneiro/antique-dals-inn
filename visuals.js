// ============================================================================
// visuals.js — Vellum & Ember presentation layer (v18)
// Loads after ui.js. It never touches game rules: it reads the campaign object
// and decorates what ui.js renders (backdrop, chapter plates, portraits, duel
// board, atlas, ambient effects, icons, accordions, dice).
// ============================================================================
(function () {
  'use strict';
  const IMG = './img/';
  const $ = (id) => document.getElementById(id);
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); };
  const rnd = (seed) => { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };

  // --------------------------------------------------------------------------
  // Art mapping
  // --------------------------------------------------------------------------
  const SCENES = {
    cave: /\b(cave|cavern|dungeon|crypt|tunnel|mine|catacomb|undercroft|sewer|underground|grotto|vault|cellar)\b/i,
    castle: /\b(castle|keep|throne|palace|fortress|citadel|great hall|manor|cathedral|temple|abbey|monastery|chapel|barracks)\b/i,
    tavern: /\b(inn|tavern|taproom|alehouse|pub|common room|hearth|lodging|brewery|bar)\b/i,
    camp: /\b(camp|campfire|bonfire|bedroll|vigil|tent)\b/i,
    ruins: /\b(ruin|ruins|ruined|shrine|tomb|barrow|graveyard|cemetery|monolith|ancient|standing stones)\b/i,
    mountain: /\b(mountain|mountains|pass|peak|crag|glacier|ridge|summit|snow|highland|scree)\b/i,
    coast: /\b(coast|coastal|harbou?r|dock|docks|pier|shore|beach|sea|ocean|port|lighthouse|ship|wharf|quay|cliffs?|bay|cove)\b/i,
    forest: /\b(forest|wood|woods|woodland|grove|thicket|glade|jungle|copse|wilds?|marsh|fen|bog|swamp|mire|moor|reeds?)\b/i,
    town: /\b(town|city|village|market|street|alley|square|district|quarter|gate|plaza|bazaar|hamlet|crossing|mill)\b/i,
    road: /\b(road|path|trail|lane|track|crossroads|highway|hill|hills|field|fields|farm|plain|meadow|countryside|wayside|bridge|river|ford|stream)\b/i,
  };
  const SCENE_W = { road: 6, tavern: 5.5, cave: 5.2, camp: 5.1 };
  // location name weighs most, then title, then the first lines of narration; the best total wins
  function sceneOfParts(loc, title, body) {
    const sc = {};
    for (const k in SCENES) { const re = SCENES[k]; const w = SCENE_W[k] || 5; let s = 0; if (re.test(loc || '')) s += w; if (re.test(title || '')) s += 3; if (re.test((body || '').slice(0, 260))) s += 1; if (s) sc[k] = s; }
    // a lighthouse is not on a road: when both a road word and a coast word sit in the same name, the road wins and coast is dropped
    if (sc.road && sc.coast && /\b(road|path|trail|lane|track)\b/i.test(loc || '')) delete sc.coast;
    let best = null, bv = 0; for (const k in sc) if (sc[k] > bv) { bv = sc[k]; best = k; } return best;
  }
  const sceneOfText = (t) => sceneOfParts(t, '', '');
  const sceneOfEntry = (e) => sceneOfParts(e.location, e.title, (e.narrative || []).join(' '));

  // ==========================================================================
  // Portrait tags. Every image carries: gender (m/f, '' = unreadable), class,
  // subclasses (roles it can stand for), age, traits. Every character gets the
  // same tags (from the AI's "[female; herbalist; adult]" block, else inferred).
  // Rule: gender is a hard filter, then subclass, then class, then age/traits.
  // ==========================================================================
  const P = (g, cls, subs, age, traits) => ({ g, cls, subs: subs.split(' '), age, traits: traits ? traits.split(' ') : [] });
  const PORTRAITS = {
    innkeeper:        P('m', 'hospitality', 'innkeeper tavernkeeper barkeep publican landlord cook brewer host', 'adult', 'fat jolly'),
    innkeeper_f:      P('f', 'hospitality', 'innkeeper tavernkeeper barmaid landlady cook brewer host', 'adult', 'fat jolly kind'),
    merchant:         P('m', 'trade', 'merchant trader peddler smuggler fence broker dealer shopkeeper banker', 'adult', 'shrewd'),
    merchant_f:       P('f', 'trade', 'merchant trader peddler smuggler fence broker dealer shopkeeper banker tailor', 'adult', 'shrewd'),
    guard:            P('m', 'martial', 'guard watchman soldier sergeant militia sentry constable mercenary', 'adult', 'stern'),
    guard_f:          P('f', 'martial', 'guard watchwoman soldier sergeant militia sentry constable mercenary recruit', 'young', 'stern'),
    soldier_young_m:  P('m', 'martial', 'recruit soldier squire guard militia conscript page', 'young', 'nervous'),
    veteran_m:        P('m', 'martial', 'veteran captain commander sergeant mercenary sellsword marshal warden', 'old', 'scarred grizzled'),
    noble:            P('f', 'noble', 'noble lady countess baroness duchess courtier steward heir regent mayor', 'adult', 'serious'),
    noble_f_haughty:  P('f', 'noble', 'noble lady countess baroness duchess courtier heir socialite', 'young', 'haughty beautiful'),
    noble_f_kind:     P('f', 'noble', 'noble lady countess baroness duchess heir patron princess', 'young', 'kind beautiful'),
    noble_m:          P('m', 'noble', 'noble lord count baron duke steward mayor magistrate governor chancellor courtier', 'old', 'haughty stern'),
    handsome_m:       P('m', 'rogue', 'rogue gambler charmer duelist swindler dandy lover thief', 'young', 'handsome charming'),
    beauty_f:         P('f', 'commoner', 'maiden villager dancer milkmaid daughter flower-seller', 'young', 'beautiful cheerful bright'),
    priest:           P('m', 'clergy', 'priest monk friar abbot chaplain cleric hermit pilgrim', 'old', 'kind'),
    priest_f:         P('f', 'clergy', 'priestess nun abbess sister cleric pilgrim healer midwife', 'old', 'kind'),
    herbalist_f:      P('f', 'wilds', 'herbalist healer forager midwife apothecary hedge-witch gatherer', 'adult', 'wary'),
    witch:            P('f', 'arcane', 'witch seer hedge-witch crone sorceress oracle fortune-teller necromancer', 'old', 'sly'),
    scholar:          P('m', 'learned', 'scholar scribe sage alchemist cartographer clerk tutor physician', 'adult', 'clever scarred'),
    scholar_f:        P('f', 'learned', 'scholar scribe sage alchemist cartographer clerk apprentice student', 'young', 'clever'),
    farmer:           P('f', 'labour', 'farmer peasant villager goodwife shepherdess washerwoman widow labourer', 'adult', 'weathered'),
    farmer_m:         P('m', 'labour', 'farmer peasant villager drayman carter labourer shepherd miller ploughman stablehand', 'adult', 'cheerful bright'),
    blacksmith_m:     P('m', 'craft', 'blacksmith smith armourer farrier carpenter mason cooper', 'adult', 'strong'),
    blacksmith_f:     P('f', 'craft', 'blacksmith smith armourer farrier carpenter mason cooper', 'adult', 'strong'),
    hunter_m:         P('m', 'wilds', 'hunter ranger trapper poacher scout tracker woodsman forester archer', 'adult', 'wary'),
    sailor_m:         P('m', 'sea', 'sailor fisherman boatman ferryman dockhand mariner bosun', 'adult', 'cheerful bright'),
    bard_m:           P('m', 'performer', 'bard minstrel musician jester storyteller actor troubadour', 'adult', 'cheerful bright'),
    urchin:           P('m', 'street', 'urchin boy orphan beggar pickpocket runner child', 'young', 'dirty'),
    urchin_f:         P('f', 'street', 'urchin girl orphan beggar pickpocket runner child', 'young', 'cheerful bright'),
    hermit:           P('m', 'elder', 'hermit elder wanderer sage prophet beggar grandfather', 'old', 'wise'),
    elder_f:          P('f', 'elder', 'elder grandmother granny matriarch widow', 'old', 'kind bright'),
    healer_m:         P('m', 'learned', 'physician healer doctor surgeon apothecary herbalist midwife leech', 'adult', 'kind'),
    hunter_f:         P('f', 'wilds', 'hunter huntress ranger trapper poacher scout tracker archer forester', 'young', 'wary'),
    apprentice_m:     P('m', 'labour', 'apprentice stablehand stable-boy page errand-boy lad student porter', 'young', 'cheerful'),
    stranger:         P('', 'mystery', 'stranger traveller messenger courier spy cultist', 'adult', 'hooded'),
  };
  // related classes: when no portrait of the exact class exists for that gender
  const NEAR = { hospitality: 'trade labour', trade: 'hospitality rogue', martial: 'wilds rogue', noble: 'learned clergy', rogue: 'street trade', commoner: 'labour hospitality', clergy: 'elder learned', wilds: 'labour arcane', arcane: 'wilds elder', learned: 'clergy noble', labour: 'commoner craft', craft: 'labour martial', sea: 'labour wilds', performer: 'rogue commoner', street: 'rogue labour', elder: 'clergy labour', mystery: 'rogue arcane' };
  // role words -> [class, subclass]
  const ROLE_WORDS = [];
  Object.entries(PORTRAITS).forEach(([, p]) => p.subs.forEach((s) => { if (!ROLE_WORDS.some((r) => r[1] === s)) ROLE_WORDS.push([p.cls, s]); }));
  [['hospitality', 'barman'], ['hospitality', 'waitress'], ['trade', 'grocer'], ['trade', 'vendor'], ['martial', 'knight'], ['martial', 'archer'], ['martial', 'officer'], ['noble', 'king'], ['noble', 'queen'], ['noble', 'prince'], ['learned', 'librarian'], ['learned', 'archivist'], ['learned', 'doctor'], ['learned', 'surgeon'], ['learned', 'notary'], ['arcane', 'mage'], ['arcane', 'wizard'], ['arcane', 'sorcerer'], ['arcane', 'shaman'], ['labour', 'porter'], ['labour', 'teamster'], ['labour', 'woodcutter'], ['labour', 'herder'], ['labour', 'swineherd'], ['sea', 'fisher'], ['sea', 'pirate'], ['performer', 'singer'], ['performer', 'dancer'], ['street', 'thief'], ['wilds', 'druid'], ['mystery', 'assassin']]
    .forEach((r) => ROLE_WORDS.push(r));
  const ROLE_RE = ROLE_WORDS.map(([c, s]) => [c, s, new RegExp(`\\b${s.replace('-', '[- ]?')}(s|es|man|men|woman)?\\b`, 'i')]);
  function roleOf(text) {   // the earliest role word in the text is the person's own role
    let best = null, at = 1e9; const t = String(text || '');
    for (const [c, s, re] of ROLE_RE) { const m = re.exec(t); if (m && m.index < at) { at = m.index; best = { cls: c, sub: s }; } }
    return best;
  }
  const FEM_NAMES = /^(ada|adela|agnes|alba|alice|alys|amara|anna|annika|astrid|beatrix|bella|berta|brenna|brigid|bryony|cara|cassia|catrin|clara|cora|dagny|della|dora|edda|edith|eira|elin|ella|elsa|elsbeth|elva|ember|emma|enid|erin|esme|eva|fenna|freya|frida|gerda|gilda|greta|gwen|hanna|hazel|helga|hilda|ida|ilse|ingrid|iris|isla|isolde|ivy|jana|jessa|kara|kaya|lena|liesel|lila|liv|lora|lucia|lyra|mabel|maeve|magda|maren|marta|matilda|mira|moira|nadia|nell|nessa|nora|odette|olga|petra|rhea|rhosyn|rosa|rowena|runa|sabine|selma|signe|sigrid|silva|solveig|thea|tilda|ulla|una|vera|wren|ylva|ysolde|zara|marla|meg|molly|nan|bess|tess|kate|jane|mary|anne|joan|maud|sybil|willa|ottilie)$/i;
  const MASC_NAMES = /^(aldric|alaric|ambrose|arne|arthur|baldric|bart|ben|bertram|bjorn|bram|brand|cedric|conrad|corvin|dal|dorian|edgar|edmund|edric|einar|emeric|erik|ewan|finn|gareth|garrick|gerard|gideon|gilbert|godric|greg|gregor|gunnar|hal|hamish|harald|henrik|hob|hugo|ivar|jasper|jon|jorah|josef|lars|leif|lorcan|magnus|matthias|merrick|milo|nils|odo|olaf|osric|otto|piers|quinn|ragnar|rafe|reinhold|roderick|rolf|ronan|sigurd|silas|stefan|sven|tam|theo|tobin|tomas|torvald|ulric|valen|walter|wat|wilhelm|wulf|hemlock|crane|tom|will|jack|john|ned|ralph|rob|sam|seth|simon|walt|hugh|giles|abel|cole|dirk|fergus|garth|hob|ivo)$/i;
  const F_WORDS = /\b(she|her|hers|herself|woman|women|lady|girl|mother|daughter|queen|widow|madam|mistress|priestess|duchess|countess|baroness|princess|wife|aunt|maiden|matron|barmaid|landlady|goodwife|nun|abbess|crone|witch|grandmother|granny|sister)\b/gi;
  const M_WORDS = /\b(he|his|him|himself|man|men|lord|boy|father|son|king|sir|duke|count|baron|prince|husband|uncle|lad|gentleman|brother|monk|friar|abbot|landlord|goodman|grandfather|bearded|beard|moustache|mustache)\b/gi;
  const countG = (t) => { t = String(t || ''); const f = (t.match(F_WORDS) || []).length, m = (t.match(M_WORDS) || []).length; return f > m ? 'f' : m > f ? 'm' : ''; };
  function nameGender(name) {
    const n = String(name || '').trim(); const t = n.toLowerCase();
    if (/^(mrs|miss|ms)\b/.test(t)) return 'f'; if (/^mr\b/.test(t)) return 'm';
    if (/^(lady|mistress|madam|dame|mother|sister|goodwife|queen|princess|duchess|countess|baroness|old mother|granny|widow)\b/.test(t)) return 'f';
    if (/^(lord|sir|master|father|brother|goodman|king|prince|duke|count|baron|old man|captain)\b/.test(t)) return 'm';
    const first = n.replace(/^(old|young|big|little|mad|one-eyed|the)\s+/i, '').split(/[\s,'-]/)[0];
    if (FEM_NAMES.test(first)) return 'f'; if (MASC_NAMES.test(first)) return 'm';
    return '';
  }
  // tags for a character, from the most to the least reliable source
  function tagsOf(name, summary, vp) {
    const out = { g: '', cls: '', sub: '', age: '', traits: {} };
    const m = /^\s*\[([^\]]+)\]/.exec(vp || '');
    if (m) { const p = m[1].split(/[;,|]/).map((x) => x.trim().toLowerCase()); p.forEach((x) => { if (/^(f|female|woman)$/.test(x)) out.g = 'f'; else if (/^(m|male|man)$/.test(x)) out.g = 'm'; else if (/^(young|adult|old|child|elderly|middle-aged)$/.test(x)) out.age = x === 'elderly' ? 'old' : x === 'child' ? 'young' : x === 'middle-aged' ? 'adult' : x; else if (!out.sub) { const r = roleOf(x); if (r) { out.cls = r.cls; out.sub = r.sub; } else out.sub = x; } }); }
    const look = String(vp || '').replace(/^\s*\[[^\]]+\]/, '');
    const first = String(summary || '').split(/(?<=[.!?])\s/)[0];
    if (!out.g) out.g = nameGender(name) || countG(look) || countG(first) || '';
    if (!out.cls) { const r = roleOf(first) || roleOf(look) || roleOf(name) || roleOf(summary); if (r) { out.cls = r.cls; out.sub = r.sub; } }
    const all = `${look} ${first}`;
    if (!out.age) out.age = /\b(young|youth|teen|boy|girl|child|lad|lass|recruit|apprentice)\b/i.test(all) ? 'young' : /\b(old|elderly|aged|grey-haired|gray-haired|white-haired|ancient|grizzled|veteran|wrinkled)\b/i.test(all) || /^old\b/i.test(name || '') ? 'old' : '';
    for (const k in TRAITS) if (TRAITS[k].test(all)) out.traits[k] = 1;
    return out;
  }
  const TRAITS = { fat: /\b(fat|stout|portly|plump|round|corpulent|rotund|paunch|big-bellied|heavyset)/i, jolly: /\b(jolly|hearty|cheerful|merry|laughing|smiling)/i, handsome: /\b(handsome|dashing|charming|good-looking|suave)/i, beautiful: /\b(beautiful|pretty|stunning|gorgeous|lovely|radiant)/i, haughty: /\b(haughty|arrogant|proud|vain|cold|snob|disdain|imperious|spoiled|cruel|sneer)/i, kind: /\b(kind|gentle|warm|compassionate|generous|gracious|caring)/i, scarred: /\b(scar|scarred|battle-worn|three-fingered|one-eyed|grizzled)/i, stern: /\b(gruff|stern|sharp-eyed|hard|severe|grim)/i, wary: /\b(wary|suspicious|guarded|wanted|accused|hunted)/i };
  const genderOf = (text) => countG(text);
  const campMap = () => { const c = typeof getActiveCampaign === 'function' ? getActiveCampaign() : null; if (!c) return {}; if (c.artMap) delete c.artMap; c.portraitMap = c.portraitMap || {}; return c.portraitMap; };
  function pickPortrait(id, tg) {
    const map = campMap(); const used = new Set(Object.entries(map).filter(([n]) => n !== id).map(([, v]) => v));
    if (!tg.g && !tg.cls) return 'stranger';   // nothing known: the hooded stranger, never a guess
    let best = 'stranger', bv = -1e9;
    for (const k in PORTRAITS) {
      const p = PORTRAITS[k]; let s = 0;
      if (tg.g && p.g && p.g !== tg.g) continue;            // never the wrong gender
      if (tg.g && !p.g) s -= 4;                              // neutral art only as a last resort
      if (tg.sub && p.subs.includes(tg.sub)) s += 10; else if (tg.cls && p.cls === tg.cls) s += 6; else if (tg.cls && (NEAR[tg.cls] || '').split(' ').includes(p.cls)) s += 2;
      if (tg.age && p.age === tg.age) s += 2; else if (tg.age && p.age && ((tg.age === 'old') !== (p.age === 'old'))) s -= 2.5;
      for (const t in tg.traits) if (p.traits.includes(t)) s += 1.5;
      if (used.has(k)) s -= 5; s += (hash(id + k) % 100) / 500;
      if (s > bv) { bv = s; best = k; }
    }
    return best;
  }
  function npcKey(name, text, vp) {
    const id = String(name || '').trim().toLowerCase(); const map = campMap();
    const tg = tagsOf(name, text, vp); const sig = `${tg.g}|${tg.sub}|${tg.age}`;
    if (id && map[id] && map[id + '#'] === sig) return map[id];
    const key = pickPortrait(id, tg); if (id) { map[id] = key; map[id + '#'] = sig; }
    return key;
  }
  const BEASTS = [
    ['bog_crawler', /crawler|worm|slug|leech|lurker|mire|bog|larva|maggot|grub|centipede|burrower|sludge/i],
    ['skeleton', /skelet|bones?\b|undead|lich|zombie|ghoul|revenant|wight|corpse|risen|bonewalker|mummy/i],
    ['ghost', /ghost|spectre|specter|wraith|phantom|banshee|spirit|haunt|apparition|shade\b/i],
    ['goblin', /goblin|kobold|imp\b|gremlin|orc\b|orcs|hobgoblin|gnoll|ratman|skaven/i],
    ['spider', /spider|arachn|webspinner|tarantula|scorpion/i],
    ['boar', /boar|swine|\bhog\b|warthog|pig\b/i],
    ['serpent', /serpent|snake|adder|viper|basilisk|wyrm|drake|dragon|lizard|naga|cobra|python|hydra|eel/i],
    ['rats', /\brats?\b|vermin|swarm|bats?\b|beetles?|insects?|locusts?|plague/i],
    ['wolf', /wolf|wolves|hound|\bdogs?\b|jackal|fox|warg|direwolf|panther|lynx|hyena|cougar|coyote|wildcat/i],
    ['bear', /\bbears?\b|ursine|\box\b|bull\b|stag\b|rhino|elk|moose|bison/i],
    ['bandit_chief', /(bandit|outlaw|brigand|thief|raider|robber|highwayman).{0,24}(chief|leader|boss|captain|king|lord|warlord)|(chief|leader|boss|captain|king|lord|warlord).{0,24}(bandit|outlaw|brigand|thieves|raiders)/i],
    ['cultist', /cultist|zealot|heretic|ritualist|acolyte|hooded priest|fanatic|devotee|occult|necromancer/i],
    ['assassin', /assassin|rogue|killer|cutthroat|stalker|spy\b|ninja|hunter|shadow|poisoner/i],
    ['bandit', /bandit|robber|outlaw|highwayman|cutpurse|raider|thug|marauder|pirate|brigand|thief|poacher|smuggler/i],
    ['soldier', /soldier|guard|mercenary|sellsword|militia|conscript|archer|watchman|trooper|footman|deserter/i],
    ['knight', /knight|paladin|champion|templar|crusader|armou?red|lancer|cavalier|warlord|duelist/i],
    ['brute', /brute|ogre|troll|giant|berserker|golem|thrall|beast|monster|behemoth|colossus|bruiser|minotaur|thug/i],
  ];
  const HAS_F = new Set(['bandit', 'soldier', 'assassin']);
  const beastKey = (t) => { const s = String(t || ''); for (const [k, re] of BEASTS) if (re.test(s)) return (HAS_F.has(k) && genderOf(s) === 'f') ? k + '_f' : k; return 'unknown'; };
  const npcArt = (name, text, vp) => `${IMG}npc_${npcKey(name, text, vp)}.webp`;
  const beastArt = (name, text) => `${IMG}enemy_${beastKey(`${name || ''} ${text || ''}`)}.webp`;
  const heroArt = (camp) => {
    const h = camp.hero || {}; const t = `${h.archetype || ''} ${h.class || ''} ${h.name || ''}`;
    const k = /rogue|thief|assassin|shadow|trickster|ranger/i.test(t) ? 'rogue' : /mage|wizard|magic|sorcer|arcan|witch|summoner/i.test(t) ? 'mage' : /holy|spirit|paladin|priest|cleric|monk|saint/i.test(t) ? 'holy' : 'sword';
    const g = genderOf(`${h.gender || ''} ${h.bio || ''} ${h.desc || ''}`) || nameGender(h.name) || (hash(h.name || 'x') % 2 ? 'f' : 'm');
    return `${IMG}hero_${k}_${g}.webp`;
  };
  const artOn = (camp) => !/cyber|post-?apoc|noir|sci-?fi|space|modern|wasteland/i.test((camp && camp.genre) || '');

  // --------------------------------------------------------------------------
  // Icon sprite + emoji replacement
  // --------------------------------------------------------------------------
  const ICONS = {
    book: '<path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2zM12 6.5v13"/>',
    sword: '<path d="M20.5 3.5L19 8.5 10 17.5 6.5 14 15.5 5z"/><path d="M5.5 15.5l3 3M7.8 16.2L4 20"/>',
    bag: '<path d="M6 8h12l1.5 12h-15zM9 8V6a3 3 0 0 1 6 0v2M9.5 13h5"/>',
    map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>',
    cog: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.5 7.5 0 0 0 0-3l2-1.5-2-3.5-2.3 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.5 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.3-1-2 3.5 2 1.5a7.5 7.5 0 0 0 0 3l-2 1.5 2 3.5 2.3-1a7.6 7.6 0 0 0 2.6 1.5l.5 2.5h4l.5-2.5a7.6 7.6 0 0 0 2.6-1.5l2.3 1 2-3.5z"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    shield: '<path d="M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6z"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/>',
    sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>',
    voice: '<rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M6.5 11a5.5 5.5 0 0 0 11 0M12 16.5v4"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.5-2-.5-1.2.3-2.5 1.7-2.5H17a3.5 3.5 0 0 0 3.5-3.5C20.5 7 16.8 3.5 12 3.5z"/><circle cx="7.8" cy="11" r=".9" fill="currentColor"/><circle cx="10.3" cy="7.6" r=".9" fill="currentColor"/><circle cx="14.3" cy="7.6" r=".9" fill="currentColor"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    pin: '<path d="M12 21s6.5-5.8 6.5-11a6.5 6.5 0 0 0-13 0c0 5.2 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
    drop: '<path d="M12 3.5s6 6.2 6 10.5a6 6 0 0 1-12 0c0-4.3 6-10.5 6-10.5z"/>',
    bolt: '<path d="M13 3L5.5 13.5H11L10 21l8-11h-5.5z"/>',
    lock: '<rect x="6.5" y="11" width="11" height="9" rx="1.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
    chat: '<path d="M4 5.5h16v10H12l-4.5 4v-4H4z"/>',
    tent: '<path d="M3 19.5L12 4.5l9 15zM12 4.5v15M9 19.5l3-6 3 6"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.3 1.5 1 2.2 1.8 2.5C10.5 8 11 5.5 12 3z"/>',
    sparkle: '<path d="M12 3.5l1.8 5.7 5.7 1.8-5.7 1.8L12 18.5l-1.8-5.7L4.5 11l5.7-1.8z"/>',
    flask: '<path d="M9.5 3.5h5M10.5 3.5v6L5.5 18a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3l-5-8.5v-6M8 15h8"/>',
    paw: '<path d="M12 13.5c-2.5 0-4.5 2-4.5 3.8 0 1.4 1.2 2.2 2.6 2.2 1 0 1.3-.4 1.9-.4s.9.4 1.9.4c1.4 0 2.6-.8 2.6-2.2 0-1.8-2-3.8-4.5-3.8z"/><circle cx="6.5" cy="10" r="1.3"/><circle cx="10" cy="6.8" r="1.3"/><circle cx="14" cy="6.8" r="1.3"/><circle cx="17.5" cy="10" r="1.3"/>',
    dice: '<rect x="4.5" y="4.5" width="15" height="15" rx="3"/><circle cx="9" cy="9" r=".9" fill="currentColor"/><circle cx="15" cy="9" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="9" cy="15" r=".9" fill="currentColor"/><circle cx="15" cy="15" r=".9" fill="currentColor"/>',
    doc: '<path d="M7 3.5h7l4 4v13H7zM14 3.5v4h4M9.5 12h6M9.5 15.5h6"/>',
    scroll: '<path d="M7 4.5h10a2 2 0 0 1 2 2v13H9a2 2 0 0 1-2-2zM7 4.5a2 2 0 0 0-2 2v2h2M11 9h5M11 12.5h5"/>',
    pen: '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19zM14.5 6.5l3 3"/>',
    id: '<rect x="3.5" y="6.5" width="17" height="11" rx="1.5"/><circle cx="8.5" cy="11" r="1.8"/><path d="M5.8 15c.4-1.4 1.3-2 2.7-2s2.3.6 2.7 2M13 10h5M13 13.5h4"/>',
    scale: '<path d="M12 4v16M6 20h12M5 7h14M5 7l-2.5 6a2.8 2.8 0 0 0 5 0zM19 7l-2.5 6a2.8 2.8 0 0 0 5 0z"/>',
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.3" r="3.2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.5.5l3-3a4 4 0 0 0-5.7-5.7l-1.1 1.1M14 10a4 4 0 0 0-5.5-.5l-3 3a4 4 0 0 0 5.7 5.7l1.1-1.1"/>',
    warn: '<path d="M12 3.5L21.5 20h-19zM12 10v4.5M12 17.2h.01"/>',
    mask: '<path d="M4 5h16v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9zM8.5 10.5h2M13.5 10.5h2M9 14.5c1 1.2 2 1.7 3 1.7s2-.5 3-1.7"/>',
    rewind: '<path d="M8.5 8L4.5 12l4 4M4.5 12H14a5.5 5.5 0 0 1 0 8"/>',
    fork: '<path d="M7 4v6a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3V4M12 13v7"/>',
    logo: '<circle cx="12" cy="12" r="9.5"/><path d="M12 5.5c.9 3 4.4 4.8 4.4 8.4a4.4 4.4 0 0 1-8.8 0c0-1.8.9-2.8 1.8-3.7.3 1.3.9 2 1.6 2.2C10.1 10 10.9 7.8 12 5.5z"/>',
  };
  const EMOJI = {
    '📖': 'book', '⚔': 'sword', '🎒': 'bag', '🛒': 'bag', '📜': 'scroll', '⚙': 'cog', '🛡': 'shield', '🪙': 'coin', '♥': 'heart', '❤': 'heart',
    '🔊': 'sound', '🔇': 'mute', '🗣': 'voice', '🎨': 'palette', '🧭': 'compass', '📍': 'pin', '📌': 'pin', '🩸': 'drop', '⚡': 'bolt',
    '🔒': 'lock', '💬': 'chat', '🏕': 'tent', '🌙': 'moon', '🔥': 'flame', '✨': 'sparkle', '🧪': 'flask', '🐾': 'paw', '🎲': 'dice',
    '📋': 'doc', '📥': 'doc', '📄': 'doc', '💾': 'doc', '✏': 'pen', '🪪': 'id', '⚖': 'scale', '📷': 'camera', '🔗': 'link', '⚠': 'warn',
    '🎭': 'mask', '🗺': 'map', '🐺': 'paw', '↶': 'rewind', '⑂': 'fork',
  };
  const EMOJI_RE = new RegExp(`(${Object.keys(EMOJI).join('|')})`, 'g');
  const STRIP_RE = /[\u2726\u2725\u2605\u2606\u2728\u2734\u2735\u2756\u2740-\u2743\u{1F33F}\u{1F47B}\u{1F4C8}\u{1FA79}\u{1F91D}\u{1F3AF}\u{1F4A0}\u{1F52E}\u{1F451}\u{1F480}\u{1F4A5}\u{1F31F}\u{1F4AB}]\uFE0F?/gu;
  const icon = (n, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  function injectSprite() {
    if ($('icon-sprite')) return;
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.id = 'icon-sprite'; s.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('');
    document.body.prepend(s);
  }
  const SKIP = 'script,style,textarea,option,select,input,svg,.story-entry p,.hl-hero,.hl-npc,.hl-lore,#stream-body,.d20-shape,.codex-card p';
  function iconify(root) {
    const walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (!n.nodeValue || !/[\u2665\u2764\u2694\u2699\u2696\u2692\u26a0\u26a1\u270f\u2728\u21b6\u2442\u2605\u2606\u2725\u2726\ud83c-\ud83e]/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement; if (!p || p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      // subtract: decorative glyphs with no icon are dropped, not left as clutter
      const txt = n.nodeValue.replace(/\uFE0F/g, '').replace(STRIP_RE, '').replace(/^\s{2,}/, ' ');
      if (!EMOJI_RE.test(txt)) { EMOJI_RE.lastIndex = 0; if (txt !== n.nodeValue.replace(/\uFE0F/g, '')) n.nodeValue = txt; continue; }
      EMOJI_RE.lastIndex = 0;
      const frag = document.createDocumentFragment();
      txt.split(EMOJI_RE).forEach((part) => {
        if (EMOJI[part]) { const w = document.createElement('span'); w.innerHTML = icon(EMOJI[part]); frag.appendChild(w.firstChild); }
        else if (part) frag.appendChild(document.createTextNode(part));
      });
      n.parentNode.replaceChild(frag, n);
    }
    deIcon(root || document.body);
  }
  // text buttons carry words, not pictograms: icons stay only on icon-only buttons, tabs and the header
  const KEEP_ICON = /nav|tab|audio|worlds-btn|pill|dock-icon|sigil/i;
  function deIcon(root) {
    (root.querySelectorAll ? root.querySelectorAll('button .ic') : []).forEach((ic) => {
      const b = ic.closest('button'); if (!b || KEEP_ICON.test(b.className) || /^(tts-btn|ambient-btn)$/.test(b.id)) return;
      const txt = Array.from(b.childNodes).filter((n) => !(n.nodeType === 1 && n.querySelector && (n.classList.contains('ic') || n.querySelector('.ic') && !n.textContent.trim()))).map((n) => n.textContent).join('').replace(/\s+/g, '');
      if (txt.length > 1) ic.remove();
    });
  }
  let iconifyQueued = false;
  function queueIconify() { if (iconifyQueued) return; iconifyQueued = true; requestAnimationFrame(() => { iconifyQueued = false; try { iconify(document.body); } catch (e) { /* cosmetic */ } }); }

  // --------------------------------------------------------------------------
  // Backdrop, time of day, ambient particles
  // --------------------------------------------------------------------------
  let bdFlip = 0, bdKey = null;
  function setBackdrop(key) {
    const layers = document.querySelectorAll('#scene-backdrop .bd'); if (!layers.length || key === bdKey) return; bdKey = key;
    const next = layers[bdFlip = 1 - bdFlip], prev = layers[1 - bdFlip];
    if (key) { next.style.backgroundImage = `url(${IMG}scene_${key}.webp)`; next.classList.add('on'); }
    prev.classList.remove('on');
  }
  const todOf = (s) => /night|midnight|late|witching/i.test(s || '') ? 'night' : /dusk|evening|twilight|sunset/i.test(s || '') ? 'dusk' : /dawn|sunrise|early|first light/i.test(s || '') ? 'dawn' : 'day';

  const fx = { mode: '', parts: [], ctx: null, w: 0, h: 0, last: 0 };
  function fxResize() { const c = $('fx-canvas'); if (!c) return; const d = Math.min(window.devicePixelRatio || 1, 1.5); fx.w = c.width = innerWidth * d; fx.h = c.height = innerHeight * d; fx.d = d; }
  function fxSet(mode) {
    if (mode === fx.mode) return; fx.mode = mode; const R = Math.random; const n = innerWidth < 700 ? 0.6 : 1; fx.parts = [];
    const W = fx.w, H = fx.h, d = fx.d || 1;
    if (mode === 'embers') for (let i = 0; i < 34 * n; i++) fx.parts.push({ x: R() * W, y: R() * H, r: (1 + R() * 2.2) * d, vy: -(8 + R() * 22) * d, vx: (R() - .5) * 14 * d, ph: R() * 6.28, life: R() });
    if (mode === 'dust') for (let i = 0; i < 30 * n; i++) fx.parts.push({ x: R() * W, y: R() * H, r: (.8 + R() * 1.6) * d, vy: (2 + R() * 6) * d, vx: (4 + R() * 10) * d, ph: R() * 6.28 });
    if (mode === 'rain') for (let i = 0; i < 120 * n; i++) fx.parts.push({ x: R() * W, y: R() * H, l: (10 + R() * 16) * d, v: (620 + R() * 360) * d });
    if (mode === 'snow') for (let i = 0; i < 80 * n; i++) fx.parts.push({ x: R() * W, y: R() * H, r: (1 + R() * 2.4) * d, vy: (24 + R() * 40) * d, ph: R() * 6.28 });
    if (mode === 'fog') for (let i = 0; i < 6; i++) fx.parts.push({ x: R() * W, y: H * (.35 + R() * .6), r: (220 + R() * 260) * d, vx: (5 + R() * 9) * d });
  }
  function fxFrame(t) {
    requestAnimationFrame(fxFrame);
    if (document.hidden || !fx.ctx || !fx.mode) return;
    if (t - fx.last < 33) return; const dt = Math.min(.1, (t - fx.last) / 1000); fx.last = t;
    const g = fx.ctx, W = fx.w, H = fx.h; g.clearRect(0, 0, W, H); const s = t / 1000;
    for (const p of fx.parts) {
      if (fx.mode === 'embers') {
        p.y += p.vy * dt; p.x += (p.vx + Math.sin(s * 1.3 + p.ph) * 10) * dt; if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        const a = (.35 + .35 * Math.sin(s * 3 + p.ph)) * Math.min(1, p.y / (H * .5) + .2);
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4); gr.addColorStop(0, `rgba(255,190,110,${a})`); gr.addColorStop(1, 'rgba(224,138,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r * 4, 0, 6.3); g.fill();
      } else if (fx.mode === 'dust') {
        p.y += p.vy * dt; p.x += p.vx * dt; if (p.x > W + 10) p.x = -10; if (p.y > H + 10) p.y = -10;
        g.fillStyle = `rgba(240,225,190,${.10 + .10 * Math.sin(s * 1.5 + p.ph)})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.fill();
      } else if (fx.mode === 'rain') {
        p.y += p.v * dt; p.x -= p.v * .18 * dt; if (p.y > H) { p.y = -20; p.x = Math.random() * (W + 200); }
        g.strokeStyle = 'rgba(190,205,225,.28)'; g.lineWidth = fx.d; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.l * .18, p.y + p.l); g.stroke();
      } else if (fx.mode === 'snow') {
        p.y += p.vy * dt; p.x += Math.sin(s + p.ph) * 14 * dt; if (p.y > H + 6) { p.y = -6; p.x = Math.random() * W; }
        g.fillStyle = 'rgba(235,240,250,.55)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.fill();
      } else if (fx.mode === 'fog') {
        p.x += p.vx * dt; if (p.x - p.r > W) p.x = -p.r; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); gr.addColorStop(0, 'rgba(200,205,205,.07)'); gr.addColorStop(1, 'rgba(200,205,205,0)'); g.fillStyle = gr; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
    }
  }
  function fxPick(weather, scene, tod) {
    if (/rain|storm|drizzle|downpour|shower|thunder/i.test(weather || '')) return 'rain';
    if (/snow|blizzard|sleet|flurr|frost/i.test(weather || '')) return 'snow';
    if (/fog|mist|haze|smog/i.test(weather || '')) return 'fog';
    if (['tavern', 'camp', 'cave', 'castle'].includes(scene) || tod === 'night' || tod === 'dusk') return 'embers';
    return 'dust';
  }

  // --------------------------------------------------------------------------
  // Entry decoration: chapter plates + cast chips
  // --------------------------------------------------------------------------
  const sceneMemo = new WeakMap();
  const sceneOf = (e) => { if (!sceneMemo.has(e)) sceneMemo.set(e, sceneOfEntry(e)); return sceneMemo.get(e); };
  function prevScene(camp, idx) { for (let i = idx - 1; i >= 0; i--) { const e = camp.entries[i]; if (e && !e.isMilestone && !e.isOoc) { const k = sceneOf(e); if (k) return k; } } return null; }
  function currentScene(camp) { for (let i = camp.entries.length - 1; i >= 0; i--) { const e = camp.entries[i]; if (e && !e.isMilestone && !e.isOoc) { const k = sceneOf(e); if (k) return k; } } return null; }
  function castFor(entry, camp) {
    const text = [entry.title, ...(entry.narrative || [])].join(' ');
    const known = new Map();
    ((camp.characterpedia || [])).forEach((c) => known.set(c.name, c));
    (((camp.highlightTerms || {}).npc) || []).forEach((n) => { if (!known.has(n)) known.set(n, { name: n }); });
    const out = [];
    for (const [name, c] of known) {
      if (!name || name.length < 3) continue;
      const first = name.split(/\s+/)[0];
      const re = new RegExp(`\\b(${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`);
      if (re.test(text)) out.push({ name, art: c.imageUrl || npcArt(name, c.summary || '', c.visualPrompt || '') });
      if (out.length >= 3) break;
    }
    if (!out.length) return '';
    return `<div class="cast-strip">${out.map((o) => `<span class="cast-chip"><i style="background-image:url('${String(o.art).replace(/'/g, '%27')}')"></i>${o.name.replace(/</g, '&lt;')}</span>`).join('')}</div>`;
  }
  DalsHooks.on('entryHtml', function (html, entry, idx, camp) {
    try {
      if (entry.isMilestone || entry.isOoc || !artOn(camp)) return html;
      const k = sceneOf(entry);
      if (k && k !== prevScene(camp, idx)) html = html.replace('<div class="scene-header">', `<div class="chapter-plate" style="background-image:url(${IMG}scene_${k}.webp)"></div><div class="scene-header">`);
      const cast = castFor(entry, camp);
      if (cast) html = html.replace(/(<div class="scene-title">[\s\S]*?<\/div>)/, `$1${cast}`);
    } catch (e) { /* never block the story */ }
    return html;
  });


  // --------------------------------------------------------------------------
  // Paper doll + duel board
  // --------------------------------------------------------------------------
  const SEV = ['minor', 'moderate', 'severe', 'critical', 'fatal'];
  function worstByZone(injuries) { const z = {}; (injuries || []).forEach((i) => { if (i.treated && i.severity !== 'critical') { /* treated wounds stay visible but lighter */ } const cur = z[i.location]; if (!cur || SEV.indexOf(i.severity) > SEV.indexOf(cur)) z[i.location] = i.severity; }); return z; }
  function dollSvg(injuries) {
    const z = worstByZone(injuries); const a = (k) => (z[k] ? ` data-sev="${z[k]}"` : '');
    return `<svg class="doll" viewBox="0 0 44 92" aria-hidden="true"><circle data-z="head"${a('head')} cx="22" cy="9" r="7"/><rect data-z="torso"${a('torso')} x="12" y="18" width="20" height="30" rx="6"/><rect data-z="arms"${a('arms')} x="3" y="19" width="7" height="28" rx="3.5"/><rect data-z="arms"${a('arms')} x="34" y="19" width="7" height="28" rx="3.5"/><rect data-z="legs"${a('legs')} x="12.5" y="50" width="8.2" height="38" rx="4"/><rect data-z="legs"${a('legs')} x="23.3" y="50" width="8.2" height="38" rx="4"/></svg>`;
  }
  const TIER_LABEL = { trivial: 'Trivial', fair: 'Fair fight', dangerous: 'Dangerous', deadly: 'Deadly' };
  let last = { camp: null, hero: null, foe: null };
  function floatDmg(face, n) { if (!face || !(n > 0)) return; face.classList.remove('hit'); void face.offsetWidth; face.classList.add('hit'); const f = document.createElement('div'); f.className = 'dmg-float'; f.textContent = `−${n}`; face.parentElement.appendChild(f); setTimeout(() => f.remove(), 1400); }
  function renderDuel(camp) {
    const box = $('duel-board'); if (!box) return;
    const c = camp.combat; const active = !!(c && c.active && c.enemyHp > 0);
    if (!active) { box.classList.remove('active'); box.innerHTML = ''; last = { camp: camp.id, hero: camp.hero.hp, foe: null }; return; }
    const h = camp.hero; const artOK = artOn(camp);
    const foeArt = artOK ? `${IMG}enemy_${(() => { const k = beastKey(`${c.enemyName || ''} ${c.enemyType || ''}`); return k === 'unknown' ? (c.enemyType || 'unknown') : k; })()}.webp` : null;
    const rank = c.enemyRank || 'common'; const tier = (c.threat || {}).tier;
    const foeHp = Math.max(0, Math.round((c.enemyHp / Math.max(1, c.enemyMaxHp)) * 100)); const heroHp = Math.max(0, Math.round((h.hp / Math.max(1, h.maxHp)) * 100));
    const foeInj = c.enemyHealth && c.enemyHealth.injuries; const heroInj = h.health && h.health.injuries;
    box.innerHTML = `<div class="duel">
      <div class="side foe rank-${rank}"><div class="face" id="duel-foe-face"></div><div class="meta"><div class="nm"></div>${tier ? `<span class="tier ${tier}">${TIER_LABEL[tier]}</span>` : ''}<div class="bar-track"><div class="bar-fill hp" style="width:${foeHp}%"></div></div><div class="hp">${c.enemyHp} / ${c.enemyMaxHp}</div></div>${dollSvg(foeInj)}</div>
      <div class="vs">vs</div>
      <div class="side you"><div class="face" id="duel-hero-face"></div><div class="meta"><div class="nm"></div><span class="tier fair" style="visibility:hidden">·</span><div class="bar-track"><div class="bar-fill hp" style="width:${heroHp}%"></div></div><div class="hp">${h.hp} / ${h.maxHp}</div></div>${dollSvg(heroInj)}</div>
    </div>${c.threatDistance ? `<div class="dist" style="text-align:center;margin-top:6px;font-size:13px;color:var(--ember-hi);letter-spacing:.08em">${icon('warn')} ${String(c.threatDistance).replace(/</g, '&lt;')}</div>` : ''}`;
    box.querySelector('.foe .nm').textContent = c.enemyName; box.querySelector('.you .nm').textContent = h.name;
    const ff = $('duel-foe-face'), hf = $('duel-hero-face');
    ff.style.backgroundImage = foeArt ? `url(${foeArt})` : 'linear-gradient(160deg,#2a1d18,#0f0b09)'; hf.style.backgroundImage = `url("${/^data:image\/svg/.test(camp.avatar || '') && artOK ? heroArt(camp) : camp.avatar}")`;
    box.classList.add('active');
    if (last.camp === camp.id) { if (last.foe != null && c.enemyHp < last.foe) floatDmg(ff, last.foe - c.enemyHp); if (last.hero != null && h.hp < last.hero) floatDmg(hf, last.hero - h.hp); }
    last = { camp: camp.id, hero: h.hp, foe: c.enemyHp };
  }

  // --------------------------------------------------------------------------
  // Atlas: parchment, winding road, fog of war
  // --------------------------------------------------------------------------
  // (the old parchment atlas lived here; world.js draws the map now)


  // --------------------------------------------------------------------------
  // Accordions (declutter): settings, skills, pack, journal
  // --------------------------------------------------------------------------
  const openState = new Map();
  const TITLE_MAP = { 'ai provider & api key (per-device local)': 'AI provider & key', 'narrator voice & gameplay': 'Narrator & gameplay', 'current character portrait': 'Portrait', 'campaigns, share codes & backups': 'Campaigns & backups', 'companions & pets (bond progression)': 'Companions', 'alchemical forge & rune etching': 'Forge', 'world setting & lore': 'World & lore', 'campaign memory ledger (editable)': 'Memory ledger', 'regional factions & standing': 'Factions', 'equipped gear': 'Equipped', 'backpack & consumables': 'Backpack' };
  const DEFAULT_OPEN = new Set(['narrator & gameplay', 'equipped', 'backpack', 'atlas', 'quests & leads', 'companions']);
  const h3key = (h) => (h.dataset.k || (h.dataset.k = (h.firstElementChild && h.firstElementChild.tagName === 'SPAN' ? h.firstElementChild.textContent : h.textContent).trim().toLowerCase()));
  function accordify(scope, firstOpen) {
    const cards = Array.from(document.querySelectorAll(`${scope} > .card`)).filter((c) => c.querySelector(':scope > h3'));
    cards.forEach((card, i) => {
      const h3 = card.querySelector(':scope > h3'); const sp = h3.firstElementChild && h3.firstElementChild.tagName === 'SPAN' ? h3.firstElementChild : null;
      const raw = (sp ? sp.textContent : h3.textContent).trim().toLowerCase();
      if (!h3.dataset.k) { const nice = TITLE_MAP[raw] || (raw.includes('pannable') ? 'Atlas' : null); if (nice) { if (sp) sp.textContent = nice; else h3.textContent = nice; } h3.dataset.k = (nice || raw).toLowerCase(); }
      const k = h3.dataset.k; card.classList.add('acc');
      if (!openState.has(k)) openState.set(k, DEFAULT_OPEN.has(k) || (firstOpen && i === 0));
      card.classList.toggle('open', !!openState.get(k));
    });
  }
  function setupAccordions() {
    const st = $('tab-settings'); if (st) { const cards = Array.from(st.querySelectorAll(':scope > .card')); const nar = cards.find((c) => /narrator/i.test(c.textContent.slice(0, 40))); if (nar && nar !== cards[0]) st.prepend(nar); }
    accordify('#tab-settings'); accordify('#tab-gear'); accordify('#tab-journal #world-sub-atlas'); accordify('#skills-container', true); accordify('#tab-hero');
  }
  document.addEventListener('click', (e) => {
    const h3 = e.target.closest && e.target.closest('.card.acc > h3'); if (!h3 || e.target.closest('button, a, input')) return;
    const card = h3.parentElement; const open = !card.classList.contains('open'); card.classList.toggle('open', open); openState.set(h3.dataset.k, open);
  });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.hero-bio-scroll'); if (b) b.classList.toggle('open'); });

  // --------------------------------------------------------------------------
  // Dice: decelerating tumble, result-aware modal
  // --------------------------------------------------------------------------
  // the first rolls of a session play in full; later ones are quicker; a tap or key press skips
  let rollsThisSession = 0;
  DalsHooks.provide('rollDice', function (skillName, mod, dc, presetNat) {
    rollsThisSession++;
    const quick = rollsThisSession > 3;
    return new Promise((resolve) => {
      let skipped = false, closed = false, holdT = null;
      const modal = $('dice-modal'), shape = $('d20-shape'), title = $('dice-skill-title'), math = $('dice-math'), verdict = $('dice-verdict');
      let cv = $('d20-canvas'); if (!cv && window.DalsDice) { cv = document.createElement('canvas'); cv.id = 'd20-canvas'; cv.className = 'd20-canvas'; shape.parentNode.insertBefore(cv, shape); }
      if (cv) shape.style.display = 'none';
      title.textContent = `${skillName} · DC ${dc}`; math.textContent = ' '; verdict.textContent = ''; modal.removeAttribute('data-result'); modal.classList.add('open');
      const nat = presetNat || (Math.floor(Math.random() * 20) + 1);
      const total = nat + mod, crit = nat === 20, fumble = nat === 1, success = crit || (!fumble && total >= dc);
      const res = crit ? 'crit' : fumble ? 'fumble' : success ? 'success' : 'fail';
      try { if (typeof playDiceSound === 'function') setTimeout(() => playDiceSound(false), 120); } catch (e) { /* audio is optional */ }
      const finish = () => {
        math.textContent = `d20 ${nat} ${mod >= 0 ? '+' : '−'} ${Math.abs(mod)} = ${total}  vs  ${dc}`;
        modal.setAttribute('data-result', res);
        verdict.textContent = crit ? 'Natural 20' : fumble ? 'Natural 1' : success ? 'Success' : 'Failure';
        verdict.style.color = crit ? 'var(--gold-hi)' : fumble || !success ? 'var(--red)' : 'var(--emerald)';
        if (cv && cv._glow) cv._glow(res);
        try { if (crit && typeof playDiceSound === 'function') playDiceSound(true); } catch (e) { /* */ }
        const close = () => { if (closed) return; closed = true; clearTimeout(holdT); modal.removeEventListener('pointerdown', onSkip); document.removeEventListener('keydown', onSkip, true); modal.classList.remove('open'); resolve({ nat, mod, total, dc, success, isCritSuccess: crit, isCritFail: fumble }); };
        finish.close = close;
        holdT = setTimeout(close, skipped ? 350 : quick ? 700 : 1300);
      };
      // tap / click / any key: first press lands the die, a second closes the result
      const onSkip = (e) => { if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); } if (finished && finish.close) finish.close(); else { skipped = true; finishOnce(); } };
      modal.addEventListener('pointerdown', onSkip); document.addEventListener('keydown', onSkip, true);
      let finished = false; const finishOnce = () => { if (finished) return; finished = true; finish(); };
      if (cv) { try { requestAnimationFrame(() => { try { DalsDice.roll(cv, nat, { result: () => res, speed: quick ? 0.55 : 1, skip: () => skipped }).then(finishOnce, finishOnce); } catch (e) { finishOnce(); } }); } catch (e) { finishOnce(); } setTimeout(finishOnce, quick ? 1800 : 2800); }
      else { shape.textContent = nat; setTimeout(finish, 600); }
    });
  });



  // --------------------------------------------------------------------------
  // Choice cards: emblem of the approach, the skill, and the real odds
  // --------------------------------------------------------------------------
  const FRONT = { 'Brute': ['brute', '#e0675c'], 'Thief': ['thief', '#d8b064'], 'Magician': ['magician', '#8fa6ff'], 'Silver Tongue': ['silver', '#9fc0e4'], 'Spirit & Holy': ['sacred', '#f1dca0'] };
  const esc2 = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function checkOdds(mod, dc) { let w = 1; for (let n = 2; n <= 19; n++) if (n + mod >= dc) w++; return w / 20; }
  function choiceCards(camp) {
    const grid = $('choices-grid'); if (!grid || !Array.isArray(camp.choices)) return;
    grid.innerHTML = camp.choices.map((ch, idx) => {
      const isNoRoll = ch.front === 'No Roll' || ch.skill === 'No Roll';
      const skill = isNoRoll ? '' : (typeof normalizeSkillName === 'function' ? normalizeSkillName(ch.skill) : ch.skill);
      const mod = isNoRoll ? 0 : (typeof getTotalSkillModifier === 'function' ? getTotalSkillModifier(camp, skill) : 0);
      const isAttack = ch.combatAction === 'attack' || ch.combatAction === 'attack_gap';
      const [key, acc] = isAttack ? ['brute', '#e0675c'] : FRONT[ch.front] || ['noroll', '#b59a74'];
      let front, sub, pct = null, foot = '';
      if (isAttack) { const hit = DalsEngine.bridge.heroHitChance(camp, ch.combatAction === 'attack_gap'); front = ch.combatAction === 'attack_gap' ? 'Aimed strike' : 'Attack'; sub = 'Melee'; pct = hit; foot = 'to hit'; }
      else if (ch.combatAction === 'auto_resolve') { front = 'Quick finish'; sub = 'Trivial fight'; }
      else if (isNoRoll) { front = ch.presetNat ? 'Natural 20' : 'Direct action'; sub = ch.presetNat ? 'Queued roll' : 'No roll'; }
      else { front = ch.front; sub = `${skill} ${mod >= 0 ? '+' : '−'}${Math.abs(mod)}`; pct = checkOdds(mod, Number(ch.dc) || 10); foot = `DC ${ch.dc}`; }
      const tone = pct == null ? '' : pct >= 0.65 ? 'good' : pct >= 0.4 ? 'even' : 'bad';
      const odds = pct != null ? `<span class="cx-odds ${tone}"><b>${Math.round(pct * 100)}%</b><i>${foot}</i></span>` : ch.presetNat ? '<span class="cx-odds good"><b>20</b><i>sure</i></span>' : '';
      return `<button class="choice-btn cx" style="--acc:${acc}" onclick="selectChoice(${idx})"><img class="cx-emb" src="${IMG}front_${key}.webp" alt="" /><span class="cx-head"><span class="cx-front">${esc2(front)}</span><span class="cx-skill">${esc2(sub)}</span></span>${odds}<span class="cx-text">${esc2(ch.text)}</span></button>`;
    }).join('');
  }

  // --------------------------------------------------------------------------
  // Post-render hook
  // --------------------------------------------------------------------------
  let seenEntries = { id: null, n: -1 };
  function after() {
    const camp = getActiveCampaign(); if (!camp) return; const h = camp.hero; const art = artOn(camp);
    document.body.classList.toggle('no-art', !art);
    const scene = currentScene(camp); setBackdrop(art ? (scene || 'tavern') : null);
    const clock = camp.worldClock || {}; document.body.dataset.tod = todOf(clock.timeOfDay);
    fxSet(fxPick(clock.weather, scene, document.body.dataset.tod));

    // HUD numbers + icons
    const nums = { 'hud-hp': `${h.hp}/${h.maxHp}`, 'hud-ac': `${h.ac}`, 'hud-cr': `${h.currency}` }; const ic = { 'hud-hp': 'heart', 'hud-ac': 'shield', 'hud-cr': 'coin' };
    for (const k in nums) { const el = $(k); if (el) el.innerHTML = `${icon(ic[k], 'ic')}<span>${nums[k]}</span>`; }
    const amb = $('ambient-btn'); if (amb) amb.innerHTML = icon(appState.ambientOn ? 'sound' : 'mute');
    const tts = $('tts-btn'); if (tts) tts.innerHTML = icon('voice');

    // Rail
    const hpP = Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100)), xpP = Math.max(2, Math.min(100, (h.xp / Math.max(1, h.maxXp)) * 100));
    const set = (id, v) => { const el = $(id); if (el) el.style.width = v + '%'; }; set('rail-hp-bar', hpP); set('rail-xp-bar', xpP);
    const t = (id, v) => { const el = $(id); if (el) el.textContent = v; }; t('rail-hp-text', `${h.hp} / ${h.maxHp}`); t('rail-xp-text', `${h.xp} / ${h.maxXp}`);
    const dollEl = $('rail-doll'); if (dollEl) { const labels = (window.DalsEngine && DalsEngine.bridge.injuryLabels) ? DalsEngine.bridge.injuryLabels(camp) : []; dollEl.innerHTML = dollSvg(h.health && h.health.injuries) + `<div class="legend">${labels.length ? labels.map((l) => l.replace(/</g, '&lt;')).join('<br>') : 'Unharmed'}</div>`; }
    const q = (camp.quests || []).find((x) => (x.status || 'active') === 'active'); const qe = $('rail-quest'); if (qe) qe.innerHTML = q ? `<b></b><span></span>` : 'No active quest.'; if (q && qe) { qe.querySelector('b').textContent = q.title; qe.querySelector('span').textContent = (q.desc || '').slice(0, 140) + ((q.desc || '').length > 140 ? '…' : ''); }

    // default (generated SVG) avatars -> painted hero portrait
    if (art && /^data:image\/svg/.test(camp.avatar || '')) { const src = heroArt(camp); ['header-avatar', 'sheet-avatar', 'side-avatar'].forEach((id) => { const el = $(id); if (el && el.getAttribute('src') !== src) el.src = src; }); }
    renderDuel(camp);
    setupAccordions();
    if (seenEntries.id === camp.id && camp.entries.length > seenEntries.n) { const ents = document.querySelectorAll('#story-feed .story-entry'); const el = ents[ents.length - 1]; if (el) el.classList.add('enter'); }
    seenEntries = { id: camp.id, n: camp.entries.length };
    queueIconify();
    powerViews(camp);
    try { choiceCards(camp); } catch (e) { console.error('choices', e); }
    gauges();
  }

  // --------------------------------------------------------------------------
  // Gauges: ghost trail on damage, rise on heal, colour by state, pips, low-HP pulse
  // --------------------------------------------------------------------------
  const gaugePrev = new Map(); const gaugeTimers = new WeakMap();
  const POWER_KEYS = ['aura', 'magic', 'spirits', 'holy'];
  const powerKey = (t) => { const k = String(t.key || '').toLowerCase(); return POWER_KEYS.includes(k) ? k : (t.color === 'hp' ? 'aura' : t.color === 'purple' ? 'magic' : t.color === 'blue' ? 'spirits' : 'holy'); };
  const pctTxt = (v) => (Math.round(Number(v || 0) * 10) / 10).toString();
  function powerViews(camp) {
    const h = camp.hero || {}; const tr = h.tracks || [];
    const strip = $('hero-affinities-strip');
    if (strip) strip.innerHTML = tr.map((t) => { const k = powerKey(t); return `<span class="aff aff-${k}"><img src="${IMG}emblem_${k}.webp" alt="" /><span class="aff-n">${String(t.label || k).replace(' Resonance', '').replace(' Power', '')}</span><span class="aff-v">${pctTxt(t.val)}%</span></span>`; }).join('');
    const side = $('side-tracks');
    if (side) side.innerHTML = tr.map((t) => { const k = powerKey(t); const v = Math.max(0, Math.min(100, Number(t.val) || 0)); return `<div class="bar-wrap gx-row gx-sm" data-k="${k}"><img class="gx-emb" src="${IMG}emblem_${k}.webp" alt="" /><div class="gx-col"><div class="bar-label"><span>${String(t.label || k).replace(' Resonance', '').replace(' Power', '')}</span><span>${pctTxt(t.val)}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(1.5, v)}%"></div></div></div></div>`; }).join('');
    const bars = $('ambition-bars');
    if (bars) bars.innerHTML = tr.map((t) => { const k = powerKey(t); const v = Math.max(0, Math.min(100, Number(t.val) || 0)); return `<div class="bar-wrap gx-row" data-k="${k}"><img class="gx-emb" src="${IMG}emblem_${k}.webp" alt="" /><div class="gx-col"><div class="bar-label"><span>${String(t.label || k).replace(' Resonance', '')}</span><span>${pctTxt(t.val)}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(1.5, v)}%"></div></div></div></div>`; }).join('');
  }
  // Every bar in the app becomes the same framed gauge: metal rim, pointed end, recessed trough,
  // a fill coloured by what it measures, a pale "ghost" that lingers on loss, shake on hit.
  function gauges() {
    const counts = {};
    document.querySelectorAll('.bar-track').forEach((track) => {
      const fill = track.querySelector('.bar-fill'); if (!fill) return;
      if (!track.classList.contains('gx-bar')) {
        track.classList.add('gx-bar', 'gauge'); const inn = document.createElement('div'); inn.className = 'gx-in';
        while (track.firstChild) inn.appendChild(track.firstChild); track.appendChild(inn);
        const gh = document.createElement('div'); gh.className = 'bar-ghost'; inn.insertBefore(gh, inn.firstChild);
      }
      const row = track.closest('.gx-row'); const isHp = fill.classList.contains('hp');
      const kind = (row && row.dataset.k) || (isHp ? 'hp' : fill.classList.contains('gold') || fill.classList.contains('xp-astral') ? 'xp' : fill.classList.contains('blue') ? 'spirits' : fill.classList.contains('purple') ? 'magic' : 'neutral');
      track.dataset.kind = kind;
      const ghost = track.querySelector('.bar-ghost');
      const host = fill.id || (track.closest('[id]') || { id: 'root' }).id; counts[host] = (counts[host] || 0) + 1;
      const key = fill.id || `${host}#${counts[host]}`;
      const cur = parseFloat(fill.style.width) || 0; const prev = gaugePrev.has(key) ? gaugePrev.get(key) : cur; gaugePrev.set(key, cur);
      clearTimeout(gaugeTimers.get(ghost));
      if (kind === 'hp') { track.dataset.state = cur < 25 ? 'low' : cur < 55 ? 'mid' : 'ok'; track.classList.toggle('pulse', cur > 0 && cur < 25); }
      if (cur < prev - 0.5) {
        fill.style.transition = 'width .22s ease-out'; ghost.style.transition = 'none'; ghost.style.width = prev + '%'; ghost.className = 'bar-ghost loss';
        track.classList.remove('hit'); void track.offsetWidth; track.classList.add('hit');
        gaugeTimers.set(ghost, setTimeout(() => { ghost.style.transition = 'width .5s cubic-bezier(.2,.7,.2,1)'; ghost.style.width = cur + '%'; }, 520));
      } else if (cur > prev + 0.5) {
        fill.style.transition = 'none'; fill.style.width = prev + '%'; ghost.style.transition = 'none'; ghost.style.width = cur + '%'; ghost.className = 'bar-ghost gain'; void fill.offsetWidth;
        requestAnimationFrame(() => { fill.style.transition = 'width .9s cubic-bezier(.2,.7,.2,1)'; fill.style.width = cur + '%'; });
        gaugeTimers.set(ghost, setTimeout(() => { ghost.style.width = '0%'; }, 1000));
      } else { ghost.style.width = '0%'; }
    });
  }
  DalsHooks.on('afterRender', after);

  // --------------------------------------------------------------------------
  // Boot
  // --------------------------------------------------------------------------
  function boot() {
    injectSprite();
    const c = $('fx-canvas'); if (c) { fx.ctx = c.getContext('2d'); fxResize(); addEventListener('resize', () => { fxResize(); const m = fx.mode; fx.mode = ''; fxSet(m); }); requestAnimationFrame(fxFrame); }
    document.querySelectorAll('.nav-btn').forEach((b) => { const m = { story: 'book', hero: 'sword', gear: 'bag', journal: 'map', settings: 'cog' }[b.dataset.tab]; const i = b.querySelector('.nav-icon'); if (m && i) i.innerHTML = icon(m); });
    const wb = document.querySelector('.worlds-btn'); if (wb) wb.innerHTML = `<img class="brand-logo" src="./img/logo_a.webp" alt="" /><span class="word">Dal's Inn</span>`;
    new MutationObserver(queueIconify).observe(document.body, { childList: true, subtree: true });
    try { window.renderAll(); } catch (e) { console.error(e); }
    queueIconify();
  }
  window.DalsVisuals = { tagsOf, PORTRAITS, npcArt, beastArt, sceneOfText, icon, iconify, artOn };
  boot();
})();
