// ============================================================================
// world.js — geography, travel time and the in-game clock (v19)
// The map is data first: a seeded terrain field. Places are put on terrain that
// suits them, directions and distances come from the story, travel time comes
// from the terrain between two places, and the picture is drawn from the same
// field, so graphics and narrative cannot disagree.
// ============================================================================
(function () {
  'use strict';
  const W = 64, H = 40, PX = 16;           // 2560 cells, 16 px each on the canvas
  const KM = 2;                             // one cell = 2 km
  const WALK_KMH = 4.5;                     // base on-foot speed
  const CELL_H = KM / WALK_KMH;             // hours to cross one plain cell
  const SEA = 0.36;
  const COST = { plain: 1, coast: 1.1, forest: 1.6, hills: 2, mountain: 3.2, marsh: 2.4 };
  const DIRS = { N: [0, -1], NE: [1, -1], E: [1, 0], SE: [1, 1], S: [0, 1], SW: [-1, 1], W: [-1, 0], NW: [-1, -1] };
  const DIR_NAME = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' };

  // ---- deterministic noise ---------------------------------------------------
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function lattice(seed) { return (ix, iy) => { let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }; }
  const sm = (t) => t * t * (3 - 2 * t);
  function vnoise(L, x, y) { const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0); const a = L(x0, y0), b = L(x0 + 1, y0), c = L(x0, y0 + 1), d = L(x0 + 1, y0 + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  function fbm(L, x, y, oct) { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { v += a * vnoise(L, x * f, y * f); n += a; a *= 0.5; f *= 2.03; } return v / n; }

  // ---- the world of one campaign --------------------------------------------
  const CACHE = {};
  function worldOf(camp) {
    if (!camp.world || !camp.world.seed) camp.world = { seed: hash((camp.id || '') + (camp.worldName || 'world')) || 12345, bumps: [] };
    const w = camp.world; const cache = (CACHE[camp.id || w.seed] = CACHE[camp.id || w.seed] || {});
    if (!cache.f || cache.nb !== w.bumps.length) {
      cache.nb = w.bumps.length; cache.img = null;
      const Le = lattice(w.seed), Lm = lattice(w.seed ^ 0x9e3779b9);
      // a continent with a few coves: low-frequency island mask times noise
      cache.f = {
        e(x, y) {          // x,y in cells (float)
          const nx = x / W * 2 - 1, ny = y / H * 2 - 1;
          const d = Math.min(1, Math.hypot(nx * 0.92, ny * 1.12));
          let e = fbm(Le, x / 11, y / 11, 5) * 0.78 + (1 - d * d) * 0.36;
          for (const b of w.bumps) { const r2 = ((x - b.x) ** 2 + (y - b.y) ** 2) / (b.r * b.r); if (r2 < 9) e += b.de * Math.exp(-r2); }
          return e;
        },
        m(x, y) {
          let m = fbm(Lm, x / 9, y / 9, 4);
          for (const b of w.bumps) { const r2 = ((x - b.x) ** 2 + (y - b.y) ** 2) / (b.r * b.r); if (r2 < 9) m += b.dm * Math.exp(-r2); }
          return m;
        },
      };
    }
    return w;
  }
  const fieldOf = (camp) => { worldOf(camp); return CACHE[camp.id || camp.world.seed].f; };
  function terrainFrom(e, m) {
    if (e < SEA) return 'sea';
    if (e > 0.78) return 'mountain';
    if (e > 0.66) return 'hills';
    if (m > 0.6 && e < 0.5) return 'marsh';
    if (m > 0.52) return 'forest';
    return 'plain';
  }
  const terrainAt = (camp, cx, cy) => { const f = fieldOf(camp); return terrainFrom(f.e(cx + .5, cy + .5), f.m(cx + .5, cy + .5)); };
  const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  function nearSea(camp, x, y, r) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (inMap(x + i, y + j) && terrainAt(camp, x + i, y + j) === 'sea') return true; return false; }

  // ---- what kind of ground does a place need --------------------------------
  function requirement(name, note) {
    const t = `${name || ''} ${note || ''}`.toLowerCase();
    const n = String(name || '').toLowerCase();
    if (/harbou?r|dock|pier|port\b|lighthouse|wharf|quay|beach|\bcoast|\bbay\b|\bcove\b|haven|seaside|fishing/.test(n)) return 'port';
    if (/mountain|peak|summit|crag|glacier|ridge|highland|\bpass\b/.test(n)) return 'mountain';
    if (/\bcave|cavern|\bmine\b|grotto|barrow|crypt|tomb|dungeon|catacomb|ruin/.test(n)) return 'hills';
    if (/forest|\bwood|grove|thicket|glade|copse|\bwilds?\b/.test(n)) return 'forest';
    if (/marsh|\bfen\b|\bbog\b|swamp|mire|\bmoor|wheelhouse|drowned|reed|peat|wetland/.test(n)) return 'marsh';
    if (/\bhill|downs|\btor\b|heath/.test(n)) return 'hills';
    if (/town|village|city|square|market|tavern|\binn\b|gate|castle|\bkeep\b|fortress|manor|abbey|church|temple|farm|hamlet|crossroads|bridge|mill\b|waystation|outpost|camp/.test(n)) return 'settled';
    if (/harbou?r|lighthouse|\bport\b/.test(t)) return 'port';
    if (/mountain|\bpeak/.test(t)) return 'mountain';
    return 'any';
  }
  function fits(camp, req, x, y) {
    const t = terrainAt(camp, x, y); if (t === 'sea') return 0;
    switch (req) {
      case 'port': return t !== 'mountain' && nearSea(camp, x, y, 1) ? 1 : 0;
      case 'mountain': return t === 'mountain' ? 1 : 0;
      case 'hills': return t === 'hills' ? 1 : t === 'mountain' ? 0.6 : 0;
      case 'forest': return t === 'forest' ? 1 : 0;
      case 'marsh': return t === 'marsh' ? 1 : 0;
      case 'settled': return t === 'plain' ? 1 : t === 'hills' ? 0.6 : 0;
      default: return t === 'mountain' ? 0.3 : 1;
    }
  }
  const DESIRED = { port: [0.40, 0.3], mountain: [0.84, 0.3], hills: [0.70, 0.3], forest: [0.55, 0.72], marsh: [0.44, 0.78], settled: [0.52, 0.3], any: [0.52, 0.3] };

  // ---- reading hints out of text --------------------------------------------
  const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5 };
  function parseDir(text) {
    const t = ` ${String(text || '').toLowerCase()} `;
    const m = t.match(/\b(north[- ]?east|north[- ]?west|south[- ]?east|south[- ]?west|northeast|northwest|southeast|southwest|north|south|east|west)(?:ward|erly|ern)?\b/);
    if (!m) return null; const s = m[1].replace(/[- ]/g, '');
    return { northeast: 'NE', northwest: 'NW', southeast: 'SE', southwest: 'SW', north: 'N', south: 'S', east: 'E', west: 'W' }[s] || null;
  }
  function parseHours(text) {
    const m = String(text || '').toLowerCase().match(/\b(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|half)\s*(?:-|\s)?(league|leagues|mile|miles|km|kilomet\w+|hour|hours|day|days)\b/);
    if (!m) return null; const n = isNaN(m[1]) ? NUM[m[1]] : Number(m[1]); const u = m[2];
    return n * (/league/.test(u) ? 1 : /mile/.test(u) ? 0.33 : /^k/.test(u) ? 0.22 : /hour/.test(u) ? 1 : 8);
  }
  function textAbout(camp, name) {
    const key = String(name).toLowerCase();
    for (const e of camp.entries || []) { const t = [e.title, e.location, ...(e.narrative || [])].join(' '); if (t.toLowerCase().includes(key)) return t; }
    return '';
  }

  // ---- placing locations -----------------------------------------------------
  function cellOf(loc) { return loc && loc.cell ? { x: loc.cell[0], y: loc.cell[1] } : null; }
  function terraform(camp, req, tx, ty) {
    const f = fieldOf(camp), [e, m] = DESIRED[req] || DESIRED.any; const w = camp.world;
    w.bumps.push({ x: tx + .5, y: ty + .5, r: 2.6, de: e - f.e(tx + .5, ty + .5), dm: m - f.m(tx + .5, ty + .5) });
    if (req === 'port' && !nearSea(camp, tx, ty, 1)) w.bumps.push({ x: tx + 3.5, y: ty + .5, r: 1.7, de: -0.75, dm: 0 });
    CACHE[camp.id || w.seed].img = null;
  }
  function placeAll(camp) {
    const w = worldOf(camp); camp.locations = camp.locations || [];
    const locs = camp.locations; let changed = false;
    locs.forEach((loc, i) => {
      if (loc.cell) return;
      const req = requirement(loc.name, loc.note);
      const about = textAbout(camp, loc.name);
      const hint = loc.hint || {};
      const dir = hint.dir || parseDir(loc.note) || parseDir(about);
      let hours = Number(hint.hours) || parseHours(loc.note) || parseHours(about) || 2.5;
      let from = null;
      if (hint.from) from = locs.find((l) => l.cell && l.name.toLowerCase() === String(hint.from).toLowerCase());
      if (!from) for (let j = i - 1; j >= 0; j--) if (locs[j].cell) { from = locs[j]; break; }
      let tx, ty;
      if (!from) { tx = Math.round(W / 2 + (hash(loc.name) % 9) - 4); ty = Math.round(H / 2 + (hash(loc.name + 'y') % 7) - 3); }
      else {
        const a = cellOf(from); const rr = mulberry(hash(loc.name));
        let d = dir ? DIRS[dir] : (() => { const k = Object.keys(DIRS); return DIRS[k[Math.floor(rr() * k.length)]]; })();
        const len = Math.hypot(d[0], d[1]); const dist = Math.max(1.5, hours / (CELL_H * 1.7));
        tx = Math.round(a.x + d[0] / len * dist); ty = Math.round(a.y + d[1] / len * dist);
      }
      tx = Math.max(1, Math.min(W - 2, tx)); ty = Math.max(1, Math.min(H - 2, ty));
      // search near the intended spot only; a fit far away would break the stated direction and distance
      const fromC = from ? cellOf(from) : null, want = fromC ? Math.atan2(ty - fromC.y, tx - fromC.x) : 0;
      const maxR = fromC ? Math.max(2, Math.round(Math.hypot(tx - fromC.x, ty - fromC.y) * 0.4)) : 6;
      let best = null, bestScore = 1e9;
      for (let r = 0; r <= maxR; r++) {
        for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
          if (Math.max(Math.abs(j), Math.abs(k)) !== r) continue;
          const x = tx + k, y = ty + j; if (!inMap(x, y)) continue;
          const fit = fits(camp, req, x, y); if (!fit) continue;
          if (locs.some((l) => l.cell && Math.hypot(l.cell[0] - x, l.cell[1] - y) < 3)) continue;
          let off = 0; if (fromC && (x !== fromC.x || y !== fromC.y)) { const d = Math.abs(((Math.atan2(y - fromC.y, x - fromC.x) - want + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); if (d > 0.5) continue; off = d * 3; }
          const sc = Math.hypot(k, j) + (1 - fit) * 3 + off;
          if (sc < bestScore) { bestScore = sc; best = [x, y]; }
        }
      }
      if (!best) {
        // nothing suitable nearby: shape the land here, nudged along the travel direction off any occupied cell
        const ux = fromC ? Math.cos(want) : 1, uy = fromC ? Math.sin(want) : 0;
        for (let st = 0; st < 8 && locs.some((l) => l !== loc && l.cell && Math.hypot(l.cell[0] - tx, l.cell[1] - ty) < 3); st++) { tx = Math.max(1, Math.min(W - 2, Math.round(tx + ux * 1.5))); ty = Math.max(1, Math.min(H - 2, Math.round(ty + uy * 1.5))); }
        terraform(camp, req, tx, ty);
        for (let r = 0; r <= 3 && !best; r++) for (let j = -r; j <= r && !best; j++) for (let k = -r; k <= r && !best; k++) if (Math.max(Math.abs(j), Math.abs(k)) === r && inMap(tx + k, ty + j) && fits(camp, req, tx + k, ty + j) >= 1) best = [tx + k, ty + j];
        if (!best) best = [tx, ty];
      }
      loc.cell = best; loc.terrain = terrainAt(camp, best[0], best[1]); changed = true;
    });
    if (changed) { const k = CACHE[camp.id || w.seed]; if (k) k.img = null; }
    return changed;
  }

  // ---- travel ---------------------------------------------------------------
  function route(camp, a, b) {
    if (!a || !b) return null;
    const idx = (x, y) => y * W + x, dist = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
    dist[idx(a.x, a.y)] = 0; const open = [[0, a.x, a.y]];
    const terr = new Array(W * H); const T = (x, y) => terr[idx(x, y)] || (terr[idx(x, y)] = terrainAt(camp, x, y));
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [d, x, y] = open.splice(bi, 1)[0]; const id = idx(x, y); if (done[id]) continue; done[id] = 1;
      if (x === b.x && y === b.y) break;
      for (const k in DIRS) {
        const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (!inMap(nx, ny)) continue; const t = T(nx, ny); if (t === 'sea') continue;
        const diag = DIRS[k][0] && DIRS[k][1] ? 1.414 : 1; const c = CELL_H * diag * ((COST[T(x, y)] || 1) + (COST[t] || 1)) / 2;
        const nd = d + c, ni = idx(nx, ny); if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = id; open.push([nd, nx, ny]); }
      }
    }
    const end = idx(b.x, b.y); if (dist[end] > 1e8) return null;
    const path = []; for (let c = end; c !== -1; c = prev[c]) path.push([c % W, Math.floor(c / W)]); path.reverse();
    const mix = {}; path.forEach(([x, y]) => { const t = terrainAt(camp, x, y); mix[t] = (mix[t] || 0) + 1; });
    return { hours: dist[end], path, mix };
  }
  const roundHalf = (h) => Math.max(0.5, Math.round(h * 2) / 2);
  function fmtHours(h) { if (h < 1) return `${Math.round(h * 60)} min`; if (h < 20) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60 / 15) * 15; return mm ? `${hh}h ${mm}m` : `${hh}h`; } return `${(h / 8).toFixed(1).replace('.0', '')} days of travel`; }
  function compassTo(a, b) { const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']; return names[Math.round(((ang + 360) % 360) / 45) % 8]; }
  function curLoc(camp) { const n = String(camp.currentLocation || '').toLowerCase(); return (camp.locations || []).find((l) => l.name.toLowerCase() === n && l.cell) || (camp.locations || []).filter((l) => l.cell).slice(-1)[0] || null; }
  function travelTo(camp, name) { placeAll(camp); const a = curLoc(camp), b = (camp.locations || []).find((l) => l.name.toLowerCase() === String(name).toLowerCase()); if (!a || !b || !b.cell) return null; const r = route(camp, cellOf(a), cellOf(b)); if (!r) return null; return { hours: roundHalf(r.hours), dir: compassTo(cellOf(a), cellOf(b)), mix: r.mix, from: a, to: b, path: r.path }; }

  // ---- surroundings, in words ------------------------------------------------
  function surroundings(camp, loc) {
    const c = cellOf(loc); if (!c) return '';
    const bucket = {}; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
      if (!i && !j) continue; const x = c.x + i, y = c.y + j; if (!inMap(x, y)) continue; const t = terrainAt(camp, x, y); if (t === 'plain') continue;
      const d = compassTo({ x: 0, y: 0 }, { x: i, y: j }); const k = d + '|' + t; bucket[k] = (bucket[k] || 0) + 1;
    }
    const best = {}; Object.entries(bucket).forEach(([k, n]) => { const [d, t] = k.split('|'); if (n >= 6 && (!best[t] || best[t][1] < n)) best[t] = [d, n]; });
    const nice = { sea: 'the sea', mountain: 'mountains', hills: 'hills', forest: 'forest', marsh: 'marshland' };
    const bits = Object.entries(best).map(([t, [d]]) => `${nice[t]} to the ${DIR_NAME[d]}`); return bits.join(', ');
  }
  function nearestTown(camp, loc) {
    const c = cellOf(loc); let best = null; for (const l of camp.locations || []) { if (l === loc || !l.cell || !/settled|port/.test(requirement(l.name, l.note))) continue; const r = route(camp, c, cellOf(l)); if (r && (!best || r.hours < best.hours)) best = { loc: l, hours: roundHalf(r.hours), dir: compassTo(c, cellOf(l)) }; }
    return best;
  }

  // ---- the clock -------------------------------------------------------------
  const TOD_HOUR = { dawn: 6, morning: 9, midday: 12, noon: 12, afternoon: 15, dusk: 18, evening: 19, night: 22, midnight: 0 };
  function hourOf(clock) { if (typeof clock.hour === 'number') return clock.hour; const t = String(clock.timeOfDay || 'morning').toLowerCase(); for (const k in TOD_HOUR) if (t.includes(k)) return TOD_HOUR[k]; return 9; }
  function todLabel(h) { return h >= 5 && h < 8 ? 'Dawn' : h < 11 && h >= 8 ? 'Morning' : h >= 11 && h < 14 ? 'Midday' : h >= 14 && h < 17 ? 'Afternoon' : h >= 17 && h < 20 ? 'Evening' : 'Night'; }
  function advanceClock(camp, hours) {
    const c = camp.worldClock = camp.worldClock || { day: 1, timeOfDay: 'Morning', weather: 'Clear' };
    let h = hourOf(c) + hours; const days = Math.floor(h / 24); h = h - days * 24;
    c.day += days; c.hour = h; c.timeOfDay = todLabel(h);
    try { if (days > 0 && window.DalsEngine) DalsEngine.bridge.dailyRecovery(camp, days); } catch (e) { /* recovery is optional */ }
    return days;
  }

  // ---- quests and deadlines ---------------------------------------------------
  const activeQuests = (camp) => (camp.quests || []).filter((q) => (q.status || 'active') === 'active');
  function deadlineInfo(camp, q) { if (!q.deadlineDay) return null; const left = q.deadlineDay - camp.worldClock.day; return { left, label: left < 0 ? `Overdue by ${-left} day${-left > 1 ? 's' : ''}` : left === 0 ? 'Due today' : `Due in ${left} day${left > 1 ? 's' : ''} (day ${q.deadlineDay})`, state: left < 0 ? 'over' : left <= 1 ? 'soon' : 'ok' }; }
  function risksOnArrival(camp, hours) {
    const c = camp.worldClock; const arrive = c.day + Math.floor((hourOf(c) + hours) / 24);
    return activeQuests(camp).filter((q) => q.deadlineDay && q.deadlineDay < arrive).map((q) => q.title);
  }

  // ---- facts handed to the story model -----------------------------------------
  function promptFacts(camp) {
    try {
      placeAll(camp); const loc = curLoc(camp); if (!loc) return '';
      const c = camp.worldClock, lines = [];
      const near = nearestTown(camp, loc); const sur = surroundings(camp, loc);
      lines.push(`GEOGRAPHY (authoritative, keep the story consistent with it): you are at ${loc.name}, on ${loc.terrain || 'open'} ground.${sur ? ' Around: ' + sur + '.' : ''}${near ? ` Nearest settlement: ${near.loc.name}, about ${fmtHours(near.hours)} on foot to the ${DIR_NAME[near.dir]}.` : ''}`);
      const others = (camp.locations || []).filter((l) => l !== loc && l.cell && !l.isPin).slice(-6).map((l) => { const t = travelTo(camp, l.name); const seen = l.lastVisitDay ? `, last visited day ${l.lastVisitDay} (${Math.max(0, c.day - l.lastVisitDay)} days ago)` : ''; return t ? `${l.name} (${fmtHours(t.hours)} ${DIR_NAME[t.dir]}${seen})` : ''; }).filter(Boolean);
      if (others.length) lines.push('KNOWN PLACES: ' + others.join('; ') + '.');
      lines.push(`TIME IS LINEAR AND DOES NOT PAUSE: Day ${c.day}, ${c.timeOfDay}. Journeys take the hours stated above; walking is about 4.5 km/h. When the hero returns to a place, show what changed there since the last visit (people moved on, weather, consequences). Never move the clock backwards.`);
      const qs = activeQuests(camp).map((q) => { const d = deadlineInfo(camp, q); return d ? `${q.title}: ${d.label}` : ''; }).filter(Boolean);
      if (qs.length) lines.push('QUEST DEADLINES: ' + qs.join('; ') + '. If a deadline has passed, narrate the consequence and set questUpdateStatus to failed.');
      lines.push('For any NEW discovered place, start discoveredPlaceNote with its direction and walking time from the previous place, e.g. "North-east of Crosshaven, about 3 hours on foot. ...". Keep directions consistent with GEOGRAPHY. When a quest is time-sensitive, end questUpdateDesc with "(deadline: N days)".');
      return '\n' + lines.join('\n');
    } catch (e) { return ''; }
  }
  function afterTurn(camp, parsed) {
    try {
      placeAll(camp); const c = camp.worldClock; if (typeof c.hour !== 'number') c.hour = hourOf(c);
      else { const lab = todLabel(c.hour); if (parsed && parsed.timeOfDay && !String(parsed.timeOfDay).toLowerCase().includes(lab.toLowerCase())) c.hour = TOD_HOUR[Object.keys(TOD_HOUR).find((k) => String(parsed.timeOfDay).toLowerCase().includes(k)) || 'morning']; }
      const loc = curLoc(camp); if (loc) loc.lastVisitDay = c.day;
      const dm = parsed && /\(deadline:\s*(\d+)\s*days?\)/i.exec(parsed.questUpdateDesc || ''); if (parsed && dm) parsed.questDeadlineDays = +dm[1];
      if (parsed && parsed.questDeadlineDays > 0) { const t = (parsed.questUpdateTitle || '').split('(')[0].trim().toLowerCase(); const q = (camp.quests || []).find((x) => x.title.split('(')[0].trim().toLowerCase() === t); if (q && !q.deadlineDay) q.deadlineDay = c.day + Math.round(parsed.questDeadlineDays); }
      (camp.quests || []).forEach((q) => { q.overdue = !!(q.deadlineDay && q.deadlineDay < c.day && (q.status || 'active') === 'active'); });
    } catch (e) { /* never break a turn */ }
  }

  // ---- drawing ----------------------------------------------------------------
  const IMG = './img/map_parchment.webp';
  const PARCH = {};
  function parchment(seed, cw, ch) {
    const k = seed + ':' + cw; if (PARCH[k]) return PARCH[k];
    const w2 = cw >> 1, h2 = ch >> 1, c = document.createElement('canvas'); c.width = w2; c.height = h2; const g = c.getContext('2d');
    const id = g.createImageData(w2, h2), D = id.data, L1 = lattice(seed ^ 0x51ed), L2 = lattice(seed ^ 0xbeef);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
      const fib = fbm(L1, x / 3.2, y / 3.2, 2), stain = fbm(L2, x / 55, y / 55, 4);
      const ex = Math.min(x, w2 - 1 - x) / w2, ey = Math.min(y, h2 - 1 - y) / h2, edge = Math.min(1, Math.min(ex * 9, ey * 6));
      let v = 0.86 + (fib - 0.5) * 0.10 - Math.max(0, stain - 0.55) * 0.55; v *= 0.72 + 0.28 * edge;
      const o = (y * w2 + x) * 4; D[o] = 236 * v; D[o + 1] = 218 * v; D[o + 2] = 178 * v * 0.97; D[o + 3] = 255;
    }
    g.putImageData(id, 0, 0); return (PARCH[k] = c);
  }
  function revealed(camp) { const r = []; (camp.locations || []).forEach((l) => { if (l.cell) r.push([l.cell[0], l.cell[1], l.name.toLowerCase() === String(camp.currentLocation || '').toLowerCase() ? 10 : 7]); }); return r; }
  function drawMap(camp) {
    const w = worldOf(camp), f = fieldOf(camp), K = CACHE[camp.id || w.seed];
    const key = JSON.stringify([w.seed, w.bumps.length, (camp.locations || []).map((l) => l.cell)]);
    if (K.img && K.key === key) return K.img;
    const cw = W * PX, ch = H * PX; const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const g = cv.getContext('2d');
    // terrain colour field, per pixel
    const id = g.createImageData(cw, ch), D = id.data; const ink = [58, 40, 22];
    const E = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) E[y * cw + x] = f.e(x / PX, y / PX);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = y * cw + x, e = E[i], o = i * 4; let a = 0, r = 0, gg = 0, b = 0;
      if (e < SEA) {
        r = 96; gg = 128; b = 138; a = 70 + Math.min(70, (SEA - e) * 260);                       // sea wash, deeper = darker
        if (e > SEA - 0.026 && e < SEA - 0.017) { r = ink[0]; gg = ink[1]; b = ink[2]; a = 70; }  // ripple line
      } else {
        const ex = x < cw - 1 ? E[i + 1] : e, ey = y < ch - 1 ? E[i + cw] : e; const shade = (e - ex) * 6 + (e - ey) * 6; // light from the north-west
        const s = Math.max(-1, Math.min(1, shade * 7)); r = s > 0 ? 255 : 40; gg = s > 0 ? 244 : 24; b = s > 0 ? 214 : 10; a = Math.abs(s) * (e > 0.66 ? 70 : 22);
        if (e < SEA + 0.0075) { r = ink[0]; gg = ink[1]; b = ink[2]; a = 235; }                    // coast line
      }
      D[o] = r; D[o + 1] = gg; D[o + 2] = b; D[o + 3] = a;
    }
    g.putImageData(id, 0, 0);
    // ink symbols per cell
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
      const t = terrainAt(camp, cx, cy); if (t === 'sea' || t === 'plain') continue; const R = mulberry(hash(`${w.seed}:${cx}:${cy}`)); const X = cx * PX, Y = cy * PX;
      g.strokeStyle = 'rgba(58,40,22,.72)'; g.fillStyle = 'rgba(58,40,22,.0)'; g.lineWidth = 1.1;
      if (t === 'mountain') { const n = 1 + (R() > .5); for (let k = 0; k < n; k++) { const px = X + 3 + R() * 10, py = Y + 6 + R() * 8, h = 7 + R() * 5; g.beginPath(); g.moveTo(px - h * .7, py); g.lineTo(px, py - h); g.lineTo(px + h * .7, py); g.stroke(); g.beginPath(); g.moveTo(px, py - h); g.lineTo(px + h * .25, py - h * .1); g.lineTo(px + h * .1, py); g.strokeStyle = 'rgba(58,40,22,.4)'; g.stroke(); g.strokeStyle = 'rgba(58,40,22,.72)'; } }
      else if (t === 'hills') { const px = X + 3 + R() * 8, py = Y + 8 + R() * 5; g.beginPath(); g.arc(px + 4, py, 5, Math.PI, 0); g.stroke(); }
      else if (t === 'forest') { for (let k = 0; k < 3; k++) { const px = X + 2 + R() * 12, py = Y + 5 + R() * 9; g.beginPath(); g.moveTo(px - 3, py); g.lineTo(px, py - 6); g.lineTo(px + 3, py); g.closePath(); g.fillStyle = 'rgba(70,84,40,.35)'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + 2); g.stroke(); } }
      else if (t === 'marsh') { for (let k = 0; k < 2; k++) { const px = X + 2 + R() * 12, py = Y + 6 + R() * 8; g.beginPath(); g.moveTo(px - 3, py); g.lineTo(px + 3, py); g.strokeStyle = 'rgba(47,86,104,.65)'; g.stroke(); g.beginPath(); g.moveTo(px, py); g.lineTo(px - 1, py - 5); g.moveTo(px, py); g.lineTo(px + 2, py - 4); g.strokeStyle = 'rgba(58,40,22,.6)'; g.stroke(); } }
    }
    // fog of war: only the explored parts of the land are inked
    const m = document.createElement('canvas'); m.width = cw; m.height = ch; const mg = m.getContext('2d');
    revealed(camp).forEach(([x, y, r]) => { const gr = mg.createRadialGradient((x + .5) * PX, (y + .5) * PX, r * PX * .35, (x + .5) * PX, (y + .5) * PX, r * PX); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); mg.fillStyle = gr; mg.fillRect(0, 0, cw, ch); });
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-over';
    // blank parchment, drawn procedurally: the only geography on the map is the engine's own
    const out = document.createElement('canvas'); out.width = cw; out.height = ch; const og = out.getContext('2d');
    og.drawImage(parchment(w.seed, cw, ch), 0, 0, cw, ch); og.drawImage(cv, 0, 0);
    K.key = key; K.img = out.toDataURL('image/jpeg', 0.88); return K.img;
  }

  // ---- hook into the atlas ------------------------------------------------------
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  // painting the atlas is the heaviest thing at start, so it waits until the Journal is open
  const atlasHidden = () => !document.getElementById('tab-journal').classList.contains('active');
  let atlasStale = false;
  DalsHooks.on('tabShown', (tab) => { if (tab === 'journal' && atlasStale) { atlasStale = false; renderWorldMap(getActiveCampaign()); } });
  DalsHooks.provide('worldMap', function (camp, core) {
    core(camp); // the core fills the place chips; this adds terrain, routes and times
    try {
      placeAll(camp); if (atlasHidden()) { atlasStale = true; return; }
      const svg = document.getElementById('world-map-svg'); const img = drawMap(camp); if (!svg) return; const locs = (camp.locations || []).filter((l) => l.cell);
      const cur = curLoc(camp); let routes = '', nodes = '';
      locs.forEach((l, i) => { if (i && !l.isPin) { const prev = locs.slice(0, i).reverse().find((q) => !q.isPin); if (prev) { const r = route(camp, cellOf(prev), cellOf(l)); if (r) routes += `<polyline points="${r.path.map(([x, y]) => `${(x + .5) * PX},${(y + .5) * PX}`).join(' ')}" fill="none" stroke="#6a2b1f" stroke-width="2.2" stroke-dasharray="1 5.5" stroke-linecap="round" opacity=".85"/>`; } } });
      locs.forEach((l) => {
        const x = (l.cell[0] + .5) * PX, y = (l.cell[1] + .5) * PX, isCur = cur && l === cur; const lab = esc(l.name.length > 24 ? l.name.slice(0, 23) + '…' : l.name);
        nodes += `<g>${isCur ? `<circle class="pin-pulse" cx="${x}" cy="${y}" r="9" fill="none" stroke="#c4562a" stroke-width="2"/>` : ''}${l.isPin ? `<path d="M${x} ${y + 7}V${y - 10}l11 4-11 5" fill="#b8873c" stroke="#3a2a17" stroke-width="1.4"/>` : `<circle cx="${x}" cy="${y}" r="${isCur ? 6.5 : 4.8}" fill="${isCur ? '#c4562a' : '#efe0bd'}" stroke="#2b1c0e" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${isCur ? 2.2 : 1.5}" fill="${isCur ? '#fff0d0' : '#2b1c0e'}"/>`}<text x="${x}" y="${y + 20}" text-anchor="middle" font-family="'Crimson Pro',Georgia,serif" font-style="italic" font-size="${isCur ? 13.5 : 12}" fill="#2b1c0e" stroke="#ead9b4" stroke-width="3.2" paint-order="stroke" stroke-linejoin="round">${lab}</text></g>`;
      });
      svg.setAttribute('viewBox', svg.getAttribute('viewBox') || '0 0 520 250'); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.innerHTML = `<rect x="${-W * PX}" y="${-H * PX}" width="${3 * W * PX}" height="${3 * H * PX}" fill="#120d09"/>` + (img ? `<image href="${img}" x="0" y="0" width="${W * PX}" height="${H * PX}"/>` : '') + routes + nodes;
      // chips: show travel time
      const chips = document.getElementById('discovered-locations-list');
      if (chips) chips.querySelectorAll('.loc-chip').forEach((chip) => { const btn = chip.querySelector('button'); if (!btn) return; const m = /quickTravelTo\('(.*)'\)/.exec(btn.getAttribute('onclick') || ''); if (!m) return; const t = travelTo(camp, m[1].replace(/\\'/g, "'")); if (t) btn.textContent = `${fmtHours(t.hours)}`; btn.title = t ? `On foot: ${fmtHours(t.hours)} to the ${DIR_NAME[t.dir]}` : 'Travel'; });
      // geography line
      let geo = document.getElementById('atlas-geo'); const vp = document.getElementById('atlas-viewport');
      if (!geo && vp) { geo = document.createElement('div'); geo.id = 'atlas-geo'; vp.parentElement.insertBefore(geo, vp); }
      if (geo && cur) {
        const near = nearestTown(camp, cur), sur = surroundings(camp, cur);
        const q = activeQuests(camp).map((x) => ({ x, d: deadlineInfo(camp, x) })).filter((o) => o.d);
        const cap = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
        const around = (sur || '').split(/,\s*/).filter(Boolean).map((t) => { const m = /^(.*?) to the (.*)$/.exec(t); return m ? `<li><b>${esc(cap(m[1]))}</b><i>${esc(m[2].replace('north', 'N').replace('south', 'S').replace('east', 'E').replace('west', 'W').replace(/-/g, ''))}</i></li>` : `<li><b>${esc(cap(t))}</b></li>`; }).join('');
        const wx = (camp.worldClock && camp.worldClock.weather) || '';
        geo.innerHTML = `<div class="ag-head"><span class="ag-name">${esc(cur.name)}</span><span class="ag-terrain">${esc(cap(cur.terrain || 'open ground'))}</span></div>`
          + `<div class="ag-grid">`
          + (wx ? `<div class="ag-cell"><span class="ag-k">Weather</span><span class="ag-v">${esc(wx)}</span></div>` : '')
          + (near ? `<div class="ag-cell"><span class="ag-k">Nearest settlement</span><span class="ag-v">${esc(near.loc.name)}</span><span class="ag-s">${fmtHours(near.hours)} · ${DIR_NAME[near.dir]}</span></div>` : '')
          + `</div>`
          + (around ? `<ul class="ag-around">${around}</ul>` : '')
          + (q.length ? `<div class="ag-dl">${q.map((o) => `<div class="dl ${o.d.state}"><b>${esc(o.x.title)}</b><span>${o.d.label}</span></div>`).join('')}</div>` : ''); }
      const K = CACHE[camp.id || camp.world.seed]; if (!K.centered || K.centeredAt !== (camp.currentLocation || '')) { K.centered = true; K.centeredAt = camp.currentLocation || ''; window.resetAtlasView(); }
    } catch (e) { console.error('world', e); }
  });

  DalsHooks.provide('atlasReset', function (core) {
    if (atlasHidden()) return;
    try { const camp = getActiveCampaign(); placeAll(camp); const cur = curLoc(camp); const cx = cur ? (cur.cell[0] + .5) * PX : W * PX / 2, cy = cur ? (cur.cell[1] + .5) * PX : H * PX / 2; const vw = 520, vh = 250; atlasView = { x: Math.round(Math.max(0, Math.min(W * PX - vw, cx - vw / 2))), y: Math.round(Math.max(0, Math.min(H * PX - vh, cy - vh / 2))), w: vw, h: vh }; applyAtlasViewBox(); } catch (e) { core(); }
  });


  // ---- travelling back --------------------------------------------------------
  DalsHooks.provide('travel', function (locName, core) {
    const camp = getActiveCampaign(); const t = travelTo(camp, locName);
    if (!t) return core(locName);
    const arrival = (() => { const c = camp.worldClock; const h = hourOf(c) + t.hours; return { day: c.day + Math.floor(h / 24), tod: todLabel(h % 24) }; })();
    const risk = risksOnArrival(camp, t.hours); const tight = activeQuests(camp).filter((q) => q.deadlineDay && q.deadlineDay === arrival.day).map((q) => q.title);
    if (risk.length || tight.length || t.hours >= 8) {
      const msg = `${t.to.name} is about ${fmtHours(t.hours)} away to the ${DIR_NAME[t.dir]}. You would arrive on day ${arrival.day}, ${arrival.tod.toLowerCase()}.` + (risk.length ? `\n\nThis would make you miss: ${risk.join(', ')}.` : tight.length ? `\n\nDue that same day: ${tight.join(', ')}.` : '') + '\n\nTravel anyway?';
      if (!window.confirm(msg)) return;
    }
    const days = advanceClock(camp, t.hours); saveAppState();
    const terr = Object.entries(t.mix).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k).join(' and ');
    if (typeof switchTab === 'function') switchTab('story');
    const lastSeen = t.to.lastVisitDay ? ` Last time the hero was at ${t.to.name} was day ${t.to.lastVisitDay}.` : '';
    prepareAndExecuteTurn(`Travel back along known paths toward ${t.to.name}. [ENGINE: the journey takes about ${fmtHours(t.hours)} on foot to the ${DIR_NAME[t.dir]}, mostly across ${terr}. The clock has already advanced: it is now Day ${camp.worldClock.day}, ${camp.worldClock.timeOfDay}.${lastSeen} Narrate the road, then the arrival, showing what has changed there since the last visit.]`, 'No Roll', 'No Roll', 0, null);
  });


  window.DalsWorld = { hourOf, risksOnArrival, placeAll, travelTo, promptFacts, afterTurn, advanceClock, deadlineInfo, activeQuests, fmtHours, curLoc, surroundings, nearestTown, terrainAt, requirement, route, W, H };
})();
