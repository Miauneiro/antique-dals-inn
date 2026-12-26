// ============================================================================

// ui.js — UI Rendering, Pannable Atlas, Codex, Modals & Onboarding

// ============================================================================

  function switchWorldSubtab(subName) {
    ['atlas', 'beasts', 'chars'].forEach(k => {
      document.getElementById(`world-sub-${k}`).style.display = (k === subName) ? 'block' : 'none';
      document.getElementById(`subbtn-${k}`).classList.toggle('active', k === subName);
    });
  }

  let atlasView = { x: 0, y: 0, w: 520, h: 250 };
  let atlasPanBound = false;

  function applyAtlasViewBox() {
    const svg = document.getElementById('world-map-svg');
    if (svg) svg.setAttribute('viewBox', `${atlasView.x} ${atlasView.y} ${atlasView.w} ${atlasView.h}`);
  }

  function zoomAtlas(factor) {
    const cx = atlasView.x + atlasView.w / 2;
    const cy = atlasView.y + atlasView.h / 2;
    atlasView.w = Math.max(240, Math.min(1100, Math.round(atlasView.w * factor)));
    atlasView.h = Math.max(95, Math.min(560, Math.round(atlasView.h * factor)));
    atlasView.x = Math.round(cx - atlasView.w / 2);
    atlasView.y = Math.round(cy - atlasView.h / 2);
    applyAtlasViewBox();
  }

  function resetAtlasView() { return DalsHooks.use('atlasReset', resetAtlasViewCore); }
  function resetAtlasViewCore() {
    const camp = getActiveCampaign();
    const count = Math.max(1, (camp.locations || []).length);
    atlasView = { x: Math.max(0, (count - 4) * 108), y: 0, w: 520, h: 250 };
    applyAtlasViewBox();
  }

  function bindAtlasPanEvents() {
    if (atlasPanBound) return;
    const vp = document.getElementById('atlas-viewport');
    if (!vp) return;
    atlasPanBound = true;
    let dragging = false;
    let startX = 0, startY = 0, origX = 0, origY = 0;

    vp.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origX = atlasView.x;
      origY = atlasView.y;
      vp.setPointerCapture(e.pointerId);
    });
    vp.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = vp.getBoundingClientRect();
      const scaleX = atlasView.w / Math.max(1, rect.width);
      const scaleY = atlasView.h / Math.max(1, rect.height);
      atlasView.x = Math.round(origX - (e.clientX - startX) * scaleX);
      atlasView.y = Math.round(origY - (e.clientY - startY) * scaleY);
      applyAtlasViewBox();
    });
    vp.addEventListener('pointerup', () => { dragging = false; });
    vp.addEventListener('pointercancel', () => { dragging = false; });
  }

  function addCustomMapPin() {
    const inp = document.getElementById('custom-pin-input');
    const val = inp ? inp.value.trim() : '';
    if (!val) return;
    const camp = getActiveCampaign();
    camp.locations = camp.locations || [];
    camp.locations.push({ name: val, note: 'Player pinned rumor / landmark', isPin: true });
    inp.value = '';
    saveAppState();
    renderAll();
    showToast(`📍 Pinned "${val}" to Atlas!`);
  }

  function renderWorldMap(camp) { return DalsHooks.use('worldMap', renderWorldMapCore, camp); }
  function renderWorldMapCore(camp) {
    bindAtlasPanEvents();
    const svg = document.getElementById('world-map-svg');
    const locs = camp.locations && camp.locations.length > 0
      ? camp.locations
      : [{ name: camp.currentLocation || camp.worldName, note: 'Starting area' }];
    const curLoc = (camp.currentLocation || locs[locs.length - 1].name).toLowerCase();

    let gridLines = '';
    for (let gx = -200; gx <= 1600; gx += 80) {
      gridLines += `<line x1="${gx}" y1="-100" x2="${gx}" y2="320" stroke="#c89d54" stroke-opacity="0.06" stroke-width="1" />`;
    }
    for (let gy = -80; gy <= 300; gy += 60) {
      gridLines += `<line x1="-200" y1="${gy}" x2="1600" y2="${gy}" stroke="#c89d54" stroke-opacity="0.06" stroke-width="1" />`;
    }

    let lines = '';
    let nodes = '';
    locs.forEach((loc, i) => {
      const cx = 65 + i * 115;
      const cy = i % 2 === 0 ? 72 : 118;
      if (i > 0) {
        const prevX = 65 + (i - 1) * 115;
        const prevY = (i - 1) % 2 === 0 ? 72 : 118;
        lines += `<line x1="${prevX}" y1="${prevY}" x2="${cx}" y2="${cy}" stroke="${loc.isPin ? '#eab308' : '#2dd4bf'}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="5 4" />`;
      }
      const isCur = loc.name.toLowerCase() === curLoc;
      const fill = isCur ? '#2dd4bf' : loc.isPin ? '#eab308' : '#1a1612';
      const stroke = isCur ? '#fde047' : loc.isPin ? '#fef08a' : '#c89d54';
      const label = loc.name.length > 18 ? loc.name.slice(0, 17) + '…' : loc.name;
      nodes += `
        <circle cx="${cx}" cy="${cy}" r="${isCur ? 9 : 6.5}" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <text x="${cx}" y="${cy + 21}" font-family="Cinzel, Georgia, serif" font-size="9.5" font-weight="700" fill="${isCur ? '#5eead4' : loc.isPin ? '#fde047' : '#d6cbb9'}" text-anchor="middle">${label}</text>
      `;
    });
    svg.innerHTML = gridLines + lines + nodes;
    applyAtlasViewBox();

    document.getElementById('discovered-locations-list').innerHTML = locs.map((l) => {
      const isCur = l.name.toLowerCase() === curLoc;
      return `
        <div class="loc-chip ${isCur ? 'current' : ''}">
          <span>${isCur ? '📍' : l.isPin ? '📌' : '🧭'} ${l.name}</span>
          ${!isCur ? `<button class="mini-btn" style="padding:2px 6px;font-size:11px;" onclick="quickTravelTo('${l.name.replace(/'/g, "\\'")}')">Travel</button>` : ''}
        </div>`;
    }).join('');

    // Render Regional Factions
    const facDiv = document.getElementById('factions-list');
    if (facDiv) {
      facDiv.innerHTML = (camp.factions || []).map(f => {
        const st = Number(f.standing ?? 50);
        const col = st >= 75 ? 'var(--emerald)' : st >= 55 ? 'var(--gold)' : st >= 35 ? 'var(--blue)' : 'var(--red)';
        const barCls = st >= 75 ? '' : st >= 55 ? 'gold' : st >= 35 ? 'blue' : 'hp';
        return `
          <div class="faction-row">
            <div class="faction-top">
              <strong style="color:var(--text);">${f.name}</strong>
              <span style="color:${col};">${f.status || 'Neutral'} (${st}%)</span>
            </div>
            <div class="bar-track" style="height:6px;margin-bottom:4px;">
              <div class="bar-fill ${barCls}" style="width:${st}%"></div>
            </div>
            <div style="font-size:12px;color:var(--muted);">${f.note || ''}</div>
          </div>`;
      }).join('');
    }
  }

  // travel moves the clock first, so it must not start while a turn is open
  function quickTravelTo(locName) { if (turnLocked()) { showToast('Finish your last action first.'); return; } return DalsHooks.use('travel', quickTravelToCore, locName); }
  function quickTravelToCore(locName) {
    switchTab('story');
    prepareAndExecuteTurn(`Travel back along known paths toward ${locName}.`, 'No Roll', 'No Roll', 0, null);
  }

  function renderCodex(camp) {
    // Beastpedia
    const beastsDiv = document.getElementById('beastpedia-list');
    const beasts = camp.beastpedia || [];
    if (beasts.length === 0) {
      beastsDiv.innerHTML = `<div style="font-size:13px;color:var(--muted);">No beasts or monsters documented yet. Explore the wilds to uncover entries.</div>`;
    } else {
      beastsDiv.innerHTML = beasts.map((b, idx) => {
        const tier = b.tier || 1;
        const tierLabel = tier >= 3 ? 'Tier III · Mastered' : tier === 2 ? 'Tier II · Studied' : 'Tier I · Sighting';
        const tierCls = tier >= 3 ? 't3' : tier === 1 ? 't1' : '';
        const thumb = b.imageUrl || (window.DalsVisuals && DalsVisuals.artOn(camp) && DalsVisuals.beastArt(b.name, `${b.summary || ''} ${b.visualPrompt || ''}`)) || makeAvatarSvg(b.name.slice(0, 6), '#2a1618', '#0d090a', '#f87171');
        return `
          <div class="codex-card ${tier >= 3 ? 'tier-3' : ''}">
            <div class="codex-top">
              <img src="${thumb}" class="codex-thumb" loading="lazy" alt="${b.name}" />
              <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
                  <strong style="font-family:var(--font-medieval);font-size:14.5px;color:var(--text);">${b.name}</strong>
                  <span class="tier-pill ${tierCls}">${tierLabel}</span>
                </div>
                <div style="font-size:11px;color:var(--gold);margin-top:2px;">📍 ${b.habitat || 'Unknown Habitat'}</div>
                <p style="font-size:12px;color:#cbd5e1;line-height:1.45;margin-top:4px;">${b.summary}</p>
              </div>
            </div>
            ${tier >= 2
              ? `<div class="codex-stats-box"><strong>Weaknesses & Traits:</strong> ${b.weaknesses || '???'}<br/><strong>Combat Profile:</strong> ${tier >= 3 ? (b.stats || 'Documented') : '??? (Defeat or study further)'}</div>`
              : `<div class="codex-locked">🔒 Weaknesses & Stats: ??? (Encounter or study this creature to unlock)</div>`}
            <div style="margin-top:7px;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;color:var(--muted);">Art prompt saved</span>
              <button class="mini-btn" style="border-color:var(--purple);color:var(--purple);" onclick="paintCodexEntry('beast', ${idx})">🎨 Paint Beast</button>
            </div>
          </div>`;
      }).join('');
    }

    // Characterpedia
    const charsDiv = document.getElementById('characterpedia-list');
    const chars = camp.characterpedia || [];
    if (chars.length === 0) {
      charsDiv.innerHTML = `<div style="font-size:13px;color:var(--muted);">No characters chronicled yet.</div>`;
    } else {
      charsDiv.innerHTML = chars.map((ch, idx) => {
        const tier = ch.tier || 1;
        const att = (ch.attitude || 'Neutral').toLowerCase();
        const isPartner = !!ch.isPartner || att.includes('partner') || att.includes('significant');
        const attCls = isPartner ? 'att-partner' : att.includes('invest') || att.includes('devot') ? 'att-invested' : att.includes('warm') ? 'att-warming' : att.includes('hostil') ? 'att-hostile' : att.includes('curio') ? 'att-curious' : 'att-neutral';
        const attText = isPartner ? '❤️ Significant Other' : `${ch.attitude || 'Neutral'} (${ch.trust ?? 50}%)`;
        const thumb = ch.imageUrl || (window.DalsVisuals && DalsVisuals.artOn(camp) && DalsVisuals.npcArt(ch.name, ch.summary || '', ch.visualPrompt || '')) || makeAvatarSvg(ch.name.slice(0, 6), '#1f1633', '#0c0914', '#c084fc');
        const canRomance = (ch.trust ?? 50) >= 80 && !isPartner;

        return `
          <div class="codex-card ${isPartner ? 'partner-card' : tier >= 3 ? 'tier-3' : ''}">
            <div class="codex-top">
              <img src="${thumb}" class="codex-thumb" loading="lazy" alt="${ch.name}" />
              <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
                  <strong style="font-family:var(--font-medieval);font-size:14.5px;color:var(--text);">${ch.name}</strong>
                  <span class="att-badge ${attCls}">${attText}</span>
                </div>
                <div style="font-size:11px;color:var(--emerald);margin-top:2px;">📍 Met at: ${ch.locationFound || camp.worldName} · Tier ${tier}/3</div>
                <p style="font-size:12px;color:#cbd5e1;line-height:1.45;margin-top:4px;">${ch.summary}</p>
              </div>
            </div>
            ${tier >= 3
              ? `<div class="codex-stats-box"><strong>Party Stats & Role:</strong> ${ch.stats || 'Trusted Ally'}</div>`
              : `<div class="codex-locked">🔒 Full Stats & Secrets: ??? (Recruit into party or build deeper trust to unlock)</div>`}
            <div style="margin-top:7px;display:flex;justify-content:flex-end;gap:5px;flex-wrap:wrap;">
              ${canRomance ? `<button class="mini-btn" style="border-color:var(--pink);color:var(--pink);" onclick="declareSignificantOther(${idx})">❤️ Confess / Bond</button>` : ''}
              <button class="mini-btn" style="border-color:var(--purple);color:var(--purple);" onclick="paintCodexEntry('char', ${idx})">🎨 Paint Portrait</button>
            </div>
          </div>`;
      }).join('');
    }
  }

  function declareSignificantOther(idx) {
    const camp = getActiveCampaign();
    const ch = camp.characterpedia[idx];
    if (!ch) return;
    if (!confirm(`Deepen your bond with ${ch.name} as ${camp.hero.name}'s Significant Other?`)) return;
    ch.isPartner = true;
    ch.attitude = 'Significant Other';
    ch.tier = 3;
    ch.trust = 100;
    camp.entries.push({
      isMilestone: true,
      location: 'HEARTBOND · MILESTONE',
      title: `Significant Other: ${ch.name}`,
      narrative: [`${camp.hero.name} and ${ch.name} share an unspoken vow amidst a harsh world—standing together not merely as allies, but as partners.`]
    });
    entryHtmlCache.clear();
    saveAppState();
    renderAll();
    showToast(`❤️ ${ch.name} is now ${camp.hero.name}'s Significant Other!`);
  }

  function buildEntryHtml(entry, idx, camp) { return DalsHooks.filter('entryHtml', buildEntryHtmlCore(entry, idx, camp), entry, idx, camp); }
  function buildEntryHtmlCore(entry, idx, camp) {
    const h = camp.hero;
    if (entry.isMilestone) {
      return `
        <div class="milestone-card">
          <div class="milestone-tag">★ ${entry.title}</div>
          <div>${highlightText(entry.narrative.join(' '), camp)}</div>
        </div>`;
    }
    if (entry.isOoc) {
      return `
        <div class="ooc-card">
          <div class="ooc-label">💬 OOC Whisper · You asked: "${highlightText(entry.oocQuestion, camp)}"</div>
          <div>${highlightText(entry.narrative.join(' '), camp)}</div>
        </div>`;
    }
    let actionHtml = '';
    if (entry.action) {
      const cardCls = entry.action.isNoRoll ? 'action-card noroll' : (entry.action.success ? 'action-card' : 'action-card fail');
      const badgeCls = entry.action.isNoRoll ? 'badge-roll noroll' : (entry.action.success ? 'badge-roll' : 'badge-roll fail');
      actionHtml = `
        <div class="${cardCls}">
          <div class="action-card-top">
            <span style="color:var(--emerald);">${h.name}</span>
            <span class="${badgeCls}">${entry.action.badge}</span>
          </div>
          <div style="font-size:13px;">${highlightText(entry.action.text, camp)}</div>
        </div>`;
    }
    let powerHtml = '';
    if (entry.powerCallout && entry.powerCallout.text) {
      const pKey = entry.powerCallout.power || 'holy';
      powerHtml = `
        <div class="power-callout ${pKey}">
          <span class="power-callout-tag">✦ ${entry.powerCallout.label || 'Resonance Awakened'}</span>
          <div>${highlightText(entry.powerCallout.text, camp)}</div>
        </div>`;
    }
    const imgHtml = entry.imageUrl ? `<img src="${entry.imageUrl}" class="scene-illustration" onload="scrollToLatestStory()" alt="${entry.title}" />` : '';
    const paras = entry.narrative.map(p => `<p>${highlightText(p, camp)}</p>`).join('');
    const btnsHtml = `
      <div class="scene-actions">
        <button class="mini-btn" style="padding:2px 6px;font-size:11px;" onclick="paintScene(${idx})" title="Paint Scene">🎨</button>
        <button class="mini-btn" style="padding:2px 6px;font-size:11px;" onclick="speakEntry(${idx})" title="Read Aloud">🔊</button>
        ${idx < camp.entries.length - 1 ? `<button class="mini-btn" style="padding:2px 6px;font-size:11px;color:var(--gold);" onclick="forkTimeline(${idx})" title="Fork Alternate Timeline Here">⑂ Fork</button>` : ''}
      </div>`;

    return `
      <div class="story-entry">
        ${actionHtml}
        <div class="scene-header"><span>${entry.location}</span>${btnsHtml}</div>
        <div class="scene-title">${entry.title}</div>
        ${imgHtml}
        ${paras}
        ${powerHtml}
      </div>`;
  }


  // the add-on files hook in through DalsHooks (see hooks.js) instead of replacing these functions
  function renderAll() { const r = renderAllCore(); DalsHooks.run('afterRender', getActiveCampaign()); return r; }
  function renderAllCore() {
    const camp = getActiveCampaign();
    const h = camp.hero;
    h.skillXp = h.skillXp || {};
    h.conditions = h.conditions || [];
    camp.worldClock = camp.worldClock || { day: 1, timeOfDay: "Morning", weather: "Clear" };

    // HUD & Avatars
    document.getElementById('hud-hp').textContent = `♥ ${h.hp}/${h.maxHp}`;
    document.getElementById('hud-ac').textContent = `🛡 ${h.ac}`;
    document.getElementById('hud-cr').textContent = `🪙 ${h.currency}`;
    document.getElementById('header-avatar').src = camp.avatar;
    document.getElementById('sheet-avatar').src = camp.avatar;
    const sideAv = document.getElementById('side-avatar');
    if (sideAv) {
      sideAv.src = camp.avatar;
      document.getElementById('side-lvl').textContent = `LVL ${h.level}`;
      document.getElementById('side-name').textContent = h.name;
      document.getElementById('side-sub').textContent = h.archetype;
      document.getElementById('side-loc').textContent = `${camp.currentLocation || camp.worldName} · R${camp.round}`;
      const sideTracks = document.getElementById('side-tracks');
      if (sideTracks && Array.isArray(h.tracks)) {
        sideTracks.innerHTML = h.tracks.map(t => `
          <div class="bar-wrap" style="margin-top:6px;">
            <div class="bar-label" style="font-size:11px;"><span>${t.label.replace(' Resonance', '')}</span><span>${formatPct(t.val)}%</span></div>
            <div class="bar-track" style="height:6px;"><div class="bar-fill ${t.color || ''}" style="width:${Math.min(100, t.val)}%"></div></div>
          </div>`).join('');
      }
      const sideComp = document.getElementById('side-companion');
      if (sideComp && Array.isArray(camp.companions) && camp.companions.length > 0) {
        const c0 = camp.companions[0];
        sideComp.innerHTML = `<strong style="color:var(--emerald);">🐾 ${c0.name} (Lvl ${c0.level || 1})</strong> · ${c0.role || 'Companion'}`;
      }
    }

    // Audio Buttons
    const ambBtn = document.getElementById('ambient-btn');
    ambBtn.textContent = appState.ambientOn ? '🔊' : '🔇';
    ambBtn.classList.toggle('on', !!appState.ambientOn);
    document.getElementById('tts-btn').classList.toggle('on', !!appState.ttsOn);

    // Hero Dossier & Chronicle Sheet
    document.getElementById('hero-name').textContent = h.name;
    document.getElementById('hero-level-crest').textContent = `LVL ${h.level}`;
    document.getElementById('hero-subtitle').textContent = `${h.archetype}`;
    document.getElementById('hero-realm-label').textContent = `${camp.worldName} · Round ${camp.round}`;
    document.getElementById('hero-bio').textContent = h.bio;

    const affStrip = document.getElementById('hero-affinities-strip');
    if (h.tracks && h.tracks.length > 0) {
      affStrip.innerHTML = h.tracks.map(t => {
        const k = String(t.key || '').toLowerCase();
        const ic = k === 'aura' ? '◈' : k === 'magic' ? '🔥' : k === 'spirits' ? '🌿' : '✦';
        const col = k === 'aura' ? '#fca5a5' : k === 'magic' ? '#e9d5ff' : k === 'spirits' ? '#5eead4' : '#fde047';
        return `<span class="affinity-sigil" style="color:${col};border-color:${col}44;">${ic} ${t.label.replace(' Resonance', '')} ${formatPct(t.val)}%</span>`;
      }).join('');
    } else {
      affStrip.innerHTML = '';
    }

    const hpPct = Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100));
    const xpPct = Math.max(2, Math.min(99, (h.xp / Math.max(1, h.maxXp)) * 100));
    document.getElementById('sheet-hp-text').textContent = `${h.hp} / ${h.maxHp}`;
    document.getElementById('sheet-hp-bar').style.width = `${hpPct}%`;
    document.getElementById('sheet-xp-text').textContent = `${h.xp} / ${h.maxXp}`;
    document.getElementById('sheet-xp-bar').style.width = `${xpPct}%`;
    const xpOrb = document.getElementById('sheet-xp-orb');
    if (xpOrb) xpOrb.style.left = `${xpPct}%`;

    // Ambition / Progression Tracks with Polished Elemental Animations
    const ambCard = document.getElementById('ambition-card');
    if (h.tracks && h.tracks.length > 0) {
      ambCard.style.display = 'block';
      document.getElementById('ambition-title').textContent = h.ambitionTitle || 'Character Progression';
      document.getElementById('ambition-bars').innerHTML = h.tracks.map((t, ti) => {
        const keyLower = String(t.key || '').toLowerCase();
        const theme = ['aura', 'magic', 'spirits', 'holy'].includes(keyLower)
          ? keyLower
          : (t.color === 'hp' ? 'aura' : t.color === 'purple' ? 'magic' : t.color === 'blue' ? 'spirits' : 'holy');
        const fillPct = Math.max(4, Math.min(100, Number(t.val) || 0));

        let icon = '◈';
        let labelColor = 'var(--text)';
        let fxOverlay = '';

        if (theme === 'aura') {
          icon = '◈';
          labelColor = '#fda4af';
          fxOverlay = `<div class="xp-tip-orb" style="left:${Math.min(98, fillPct)}%;background:radial-gradient(circle,#fff 0%,#fb7185 45%,transparent 75%);box-shadow:0 0 10px #f43f5e,0 0 18px #e11d48;"></div>`;
        } else if (theme === 'magic') {
          icon = '🔥';
          labelColor = '#e9d5ff';
          fxOverlay = `
            <div class="magic-fire-clip" style="width:${Math.min(100, fillPct + 3)}%;">
              <svg class="magic-fire-svg" viewBox="0 0 260 22" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="fireGradA_${ti}" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stop-color="#9333ea" stop-opacity="0.95"/>
                    <stop offset="55%" stop-color="#e879f9" stop-opacity="0.85"/>
                    <stop offset="100%" stop-color="#fde047" stop-opacity="0"/>
                  </linearGradient>
                </defs>
                <path class="flame-wisp-1" d="M0,22 Q10,8 20,17 Q30,4 42,16 Q54,6 66,17 Q78,3 90,16 Q102,7 114,17 Q126,4 138,16 Q150,6 162,17 Q174,3 186,16 Q198,7 210,17 Q222,4 234,16 Q246,7 260,18 L260,22 Z" fill="url(#fireGradA_${ti})" />
                <path class="flame-wisp-2" d="M0,22 Q16,11 32,18 Q48,6 64,18 Q80,9 96,18 Q112,5 128,18 Q144,8 160,18 Q176,6 192,18 Q208,9 224,18 Q240,7 260,19 L260,22 Z" fill="rgba(245,158,11,0.45)" />
                <circle class="flame-ember" cx="28" cy="12" r="1.4" fill="#fde047" />
                <circle class="flame-ember" cx="74" cy="10" r="1.2" fill="#f0abfc" style="animation-delay:0.5s" />
                <circle class="flame-ember" cx="132" cy="11" r="1.5" fill="#fde047" style="animation-delay:0.9s" />
                <circle class="flame-ember" cx="195" cy="10" r="1.3" fill="#f0abfc" style="animation-delay:0.3s" />
              </svg>
            </div>`;
        } else if (theme === 'spirits') {
          icon = '🌿';
          labelColor = '#5eead4';
          fxOverlay = `
            <svg class="power-fx-svg spirit-vines-svg" viewBox="0 0 300 24" preserveAspectRatio="none">
              <path d="M2 14 C35 4, 65 21, 102 11 C138 3, 172 21, 210 11 C245 3, 272 19, 298 11" fill="none" stroke="#10b981" stroke-width="1.5" stroke-linecap="round" />
              <path d="M14 10 C48 20, 88 4, 128 14 C168 21, 212 4, 255 14 C272 17, 286 15, 295 13" fill="none" stroke="#2dd4bf" stroke-width="1" stroke-opacity="0.75" stroke-linecap="round" />
              <ellipse class="spirit-leaf" cx="38" cy="7" rx="4.2" ry="2" transform="rotate(-24 38 7)" fill="#34d399" />
              <ellipse class="spirit-leaf" cx="76" cy="17" rx="4.2" ry="2" transform="rotate(22 76 17)" fill="#2dd4bf" style="animation-delay:0.4s" />
              <ellipse class="spirit-leaf" cx="122" cy="7" rx="4.5" ry="2" transform="rotate(-18 122 7)" fill="#6ee7b7" style="animation-delay:0.8s" />
              <ellipse class="spirit-leaf" cx="168" cy="17" rx="4.2" ry="2" transform="rotate(25 168 17)" fill="#2dd4bf" style="animation-delay:1.1s" />
              <ellipse class="spirit-leaf" cx="218" cy="7" rx="4.5" ry="2" transform="rotate(-22 218 7)" fill="#34d399" style="animation-delay:0.6s" />
              <ellipse class="spirit-leaf" cx="264" cy="16" rx="4.2" ry="2" transform="rotate(20 264 16)" fill="#6ee7b7" style="animation-delay:1.4s" />
            </svg>`;
        } else if (theme === 'holy') {
          icon = '✦';
          labelColor = '#fef08a';
          const rayCenter = Math.max(35, Math.min(265, Math.round(fillPct * 2.8)));
          fxOverlay = `
            <svg class="power-fx-svg holy-rays-svg" viewBox="0 0 300 32" preserveAspectRatio="none">
              <defs>
                <radialGradient id="holyBloom_${ti}" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
                  <stop offset="38%" stop-color="#fde047" stop-opacity="0.55" />
                  <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
                </radialGradient>
                <linearGradient id="holyBeam_${ti}" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#fef9c3" stop-opacity="0" />
                  <stop offset="50%" stop-color="#ffffff" stop-opacity="0.85" />
                  <stop offset="100%" stop-color="#fef9c3" stop-opacity="0" />
                </linearGradient>
              </defs>
              <ellipse cx="${rayCenter}" cy="16" rx="72" ry="14" fill="url(#holyBloom_${ti})" />
              <polygon points="${rayCenter-22},2 ${rayCenter-14},2 ${rayCenter-8},30 ${rayCenter-16},30" fill="url(#holyBeam_${ti})" opacity="0.65" />
              <polygon points="${rayCenter-3},0 ${rayCenter+3},0 ${rayCenter+5},32 ${rayCenter-5},32" fill="url(#holyBeam_${ti})" opacity="0.9" />
              <polygon points="${rayCenter+14},2 ${rayCenter+22},2 ${rayCenter+16},30 ${rayCenter+8},30" fill="url(#holyBeam_${ti})" opacity="0.65" />
            </svg>`;
        }

        return `
          <div class="bar-wrap power-wrap power-${theme}">
            <div class="bar-label"><span style="color:${labelColor};">${icon} ${t.label}</span><span style="color:${labelColor};">${formatPct(t.val)}%</span></div>
            <div class="power-track-shell">
              <div class="power-track-inner">
                <div class="bar-fill ${t.color || ''}" style="width:${fillPct}%"></div>
              </div>
              ${fxOverlay}
            </div>
          </div>`;
      }).join('');
    } else {
      ambCard.style.display = 'none';
    }

    // Companions & Pets on Hero Tab (with inline editor for name, gender/pronouns & bio)
    const heroCompDiv = document.getElementById('hero-companions-list');
    heroCompDiv.innerHTML = (camp.companions || []).length > 0
      ? camp.companions.map((c, ci) => {
          const cLvl = c.level || 1;
          const cXp = c.xp || 0;
          const cMax = c.maxXp || 20;
          const cPct = Math.min(100, Math.round((cXp / cMax) * 100));
          const traitsHtml = (c.traits || []).map(tr => `<span class="cond-pill" style="background:var(--emerald-bg);color:var(--emerald);border-color:rgba(45,212,191,0.35);">🐾 ${tr}</span>`).join(' ');
          return `
            <div style="padding:8px 0;border-bottom:1px solid var(--border);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <div>
                  <strong style="font-family:var(--font-medieval);font-size:14.5px;color:var(--emerald);">${c.name} · Lvl ${cLvl}</strong>
                  <span style="font-size:11px;color:var(--brass);margin-left:5px;">[${c.gender || 'Unspecified'}]</span>
                </div>
                <div style="display:flex;align-items:center;gap:5px;">
                  <span style="font-size:11px;color:var(--gold);">${c.role || 'Companion'}</span>
                  <button type="button" class="mini-btn" style="padding:2px 6px;font-size:11px;border-color:var(--brass);color:#f3d28e;" onclick="toggleCompanionEditor(${ci})">✏️ Edit</button>
                </div>
              </div>
              <p id="comp-desc-view-${ci}" style="font-size:14.5px;color:#dfd5c5;line-height:1.45;margin:4px 0;">${c.desc}</p>
              <div id="comp-edit-wrap-${ci}" style="display:none;margin:6px 0;padding:8px;background:#090806;border:1px solid var(--brass);border-radius:8px;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
                  <div>
                    <label style="font-family:var(--font-medieval);font-size:11px;color:var(--brass);display:block;margin-bottom:2px;">Name</label>
                    <input type="text" id="comp-edit-name-${ci}" value="${String(c.name || '').replace(/"/g, '&quot;')}" style="width:100%;background:#12100d;border:1px solid var(--border);color:var(--text);padding:5px 7px;border-radius:4px;font-size:13px;" />
                  </div>
                  <div>
                    <label style="font-family:var(--font-medieval);font-size:11px;color:var(--brass);display:block;margin-bottom:2px;">Gender / Pronouns</label>
                    <input type="text" id="comp-edit-gender-${ci}" value="${String(c.gender || '').replace(/"/g, '&quot;')}" placeholder="Male (he/him)" style="width:100%;background:#12100d;border:1px solid var(--border);color:var(--text);padding:5px 7px;border-radius:4px;font-size:13px;" />
                  </div>
                </div>
                <div style="margin-bottom:6px;">
                  <label style="font-family:var(--font-medieval);font-size:11px;color:var(--brass);display:block;margin-bottom:2px;">Role / Title</label>
                  <input type="text" id="comp-edit-role-${ci}" value="${String(c.role || '').replace(/"/g, '&quot;')}" style="width:100%;background:#12100d;border:1px solid var(--border);color:var(--text);padding:5px 7px;border-radius:4px;font-size:13px;" />
                </div>
                <div style="margin-bottom:6px;">
                  <label style="font-family:var(--font-medieval);font-size:11px;color:var(--brass);display:block;margin-bottom:2px;">Description &amp; Personality</label>
                  <textarea id="comp-edit-desc-${ci}" rows="3" style="width:100%;background:#12100d;border:1px solid var(--border);color:var(--text);padding:6px;border-radius:4px;font-family:var(--font-chronicle);font-size:14.5px;">${c.desc || ''}</textarea>
                </div>
                <div style="display:flex;justify-content:flex-end;gap:6px;">
                  <button type="button" class="mini-btn" onclick="toggleCompanionEditor(${ci}, false)">Cancel</button>
                  <button type="button" class="mini-btn" style="border-color:var(--emerald);color:var(--emerald);" onclick="saveCompanionEdit(${ci})">Save Companion</button>
                </div>
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;margin:5px 0;">${traitsHtml}</div>
              <div class="bar-wrap" style="margin-top:4px;">
                <div class="bar-label"><span>Bond &amp; Instinct XP</span><span>${cXp} / ${cMax}</span></div>
                <div class="bar-track"><div class="bar-fill gold" style="width:${cPct}%"></div></div>
              </div>
            </div>`;
        }).join('')
      : `<div style="font-size:13px;color:var(--muted);">Traveling solo.</div>`;

    // Skills with XP Progress Bars
    const skillsDiv = document.getElementById('skills-container');
    skillsDiv.innerHTML = '';
    for (const [front, skills] of Object.entries(h.skills)) {
      let rows = '';
      for (const [name, baseMod] of Object.entries(skills)) {
        const gearBonus = getGearSkillBonus(camp, name);
        const totalMod = baseMod + gearBonus;
        const cls = totalMod > 0 ? 'skill-val' : totalMod < 0 ? 'skill-val neg' : 'skill-val zero';
        const sign = totalMod > 0 ? `+${totalMod}` : `${totalMod}`;
        const bonusNote = gearBonus !== 0 ? `<span class="skill-gear-bonus">(${gearBonus > 0 ? '+' : ''}${gearBonus})</span>` : '';
        const curXp = h.skillXp[name] || 0;
        const reqXp = getSkillXpReq(baseMod);
        const pct = Math.min(100, Math.round((curXp / reqXp) * 100));

        rows += `
          <div class="skill-row">
            <div class="skill-left">
              <span class="${cls}">${sign}</span>
              <span class="skill-name">${name} ${bonusNote}</span>
            </div>
            <div class="skill-xp-wrap">
              <div class="skill-xp-bar"><div class="skill-xp-fill" style="width:${pct}%"></div></div>
              <span class="skill-xp-txt">${curXp}/${reqXp}</span>
            </div>
          </div>`;
      }
      skillsDiv.innerHTML += `<div class="card"><h3>${front}</h3>${rows}</div>`;
    }

    // Gear, Merchant & Spells
    document.getElementById('gear-crowns-label').textContent = `${h.currency} ${h.currencyName || 'Crowns'}`;
    document.getElementById('equipped-list').innerHTML = (camp.equipped || []).length > 0
      ? camp.equipped.map((eq, i) => `
          <div class="item-row">
            <div>
              <div style="font-weight:600;color:${eq.color || 'var(--text)'};">${eq.name}</div>
              <div style="font-size:12px;color:var(--muted);">${eq.sub} · <span style="color:var(--emerald);">${eq.stat}</span></div>
            </div>
            <button class="mini-btn" onclick="unequipGear(${i})">Unequip</button>
          </div>`).join('')
      : `<div style="font-size:13px;color:var(--muted);">Nothing equipped.</div>`;

    const merchCard = document.getElementById('merchant-card');
    const shopShortcut = document.getElementById('shop-shortcut-btn');
    if (camp.merchant && Array.isArray(camp.merchant.items) && camp.merchant.items.length > 0) {
      merchCard.style.display = 'block';
      shopShortcut.style.display = 'inline-block';
      document.getElementById('merchant-title').textContent = `🛒 ${camp.merchant.shopName || 'Merchant'}`;
      document.getElementById('merchant-list').innerHTML = camp.merchant.items.map((mi, idx) => `
        <div class="item-row">
          <div>
            <div style="font-weight:600;color:var(--gold);">${mi.name}</div>
            <div style="font-size:12px;color:var(--muted);">${mi.desc}</div>
          </div>
          <button class="mini-btn" style="border-color:var(--gold);color:var(--gold);" onclick="buyMerchantItem(${idx})">Buy (${mi.price})</button>
        </div>
      `).join('');
    } else {
      merchCard.style.display = 'none';
      shopShortcut.style.display = 'none';
    }

    document.getElementById('spells-list').innerHTML = (camp.spells || []).length > 0
      ? camp.spells.map((sp, i) => `
          <div class="item-row">
            <div>
              <div style="font-weight:600;color:var(--emerald);">${sp.name}</div>
              <div style="font-size:12px;color:var(--muted);">${sp.desc}</div>
            </div>
            ${sp.healDice ? `<button class="mini-btn" onclick="castHealSpell(${i})">Cast</button>` : ''}
          </div>`).join('')
      : `<div style="font-size:13px;color:var(--muted);">No active spells learned yet.</div>`;

    const invDiv = document.getElementById('inventory-list');
    invDiv.innerHTML = '';
    (camp.inventory || []).forEach((item, idx) => {
      if (item.qty <= 0) return;
      let actionBtns = '';
      if (item.healPct > 0) {
        actionBtns += `<button class="mini-btn" style="border-color:var(--emerald);color:var(--emerald);" onclick="useConsumable(${idx})">Use</button>`;
      }
      if (item.equipStat && item.equipStat !== 'None') {
        actionBtns += `<button class="mini-btn" style="border-color:var(--gold);color:var(--gold);" onclick="equipFromInventory(${idx})">Equip</button>`;
      }
      actionBtns += `<button class="mini-btn" style="color:var(--muted);" onclick="dropItem(${idx})" title="Drop">✕</button>`;

      invDiv.innerHTML += `
        <div class="item-row">
          <div>
            <div style="font-weight:600;">${item.name} ${item.qty > 1 ? `(x${item.qty})` : ''}</div>
            <div style="font-size:12px;color:var(--muted);">${item.desc}</div>
          </div>
          <div style="display:flex;gap:5px;">${actionBtns}</div>
        </div>`;
    });

    // Journal, Map, Beastpedia & Characterpedia
    document.getElementById('world-clock-badge').textContent = `Day ${camp.worldClock.day} · ${camp.worldClock.timeOfDay}`;
    document.getElementById('world-weather-display').textContent = `Weather: ${camp.worldClock.weather} · Current: ${camp.currentLocation || camp.worldName}`;
    renderWorldMap(camp);
    renderCodex(camp);

    document.getElementById('world-name-display').textContent = `${camp.worldName} (${camp.genre})`;
    document.getElementById('world-lore-display').textContent = camp.worldLore;
    document.getElementById('memory-ledger-editor').value = camp.memoryLedger || "";

    document.getElementById('quests-list').innerHTML = (camp.quests || []).map((q, qi) => {
      const st = q.status || 'active';
      const stCls = st === 'completed' ? 'qb-completed' : st === 'failed' ? 'qb-failed' : 'qb-active';
      return `
        <div style="margin-bottom:10px;">
          <div style="font-weight:700;color:var(--gold);font-size:13px;">
            ${q.title}<span class="quest-badge ${stCls}" onclick="cycleQuestStatus(${qi})">${st}</span>
          </div>
          <p style="font-size:13px;color:var(--muted);line-height:1.45;margin-top:2px;">${q.desc}</p>
        </div>`;
    }).join('');

    // Cached Story Feed rendering
    const feed = document.getElementById('story-feed');
    const isLastForkHidden = camp.entries.length;
    const htmlChunks = camp.entries.map((entry, idx) => {
      const cacheKey = `${camp.id}_${idx}_${entry.title}_${entry.imageUrl ? 1 : 0}_${idx === isLastForkHidden - 1 ? 1 : 0}`;
      if (entryHtmlCache.has(cacheKey)) return entryHtmlCache.get(cacheKey);
      const html = buildEntryHtml(entry, idx, camp);
      entryHtmlCache.set(cacheKey, html);
      return html;
    });
    // rebuilding 200 unchanged turns costs more than everything else here
    const feedHtml = htmlChunks.join('');
    if (feed.dalsHtml !== feedHtml) feed.innerHTML = feed.dalsHtml = feedHtml;

    // Active Combat HUD & Quick Consumables
    const combatHud = document.getElementById('combat-hud');
    if (camp.combat && camp.combat.active && camp.combat.enemyHp > 0) {
      combatHud.classList.add('active');
      const tier = (camp.combat.threat || {}).tier;
      const tierLabel = { trivial: 'Trivial', fair: 'Fair fight', dangerous: 'Dangerous', deadly: 'Deadly' }[tier];
      document.getElementById('enemy-name-label').textContent = `⚔️ ${camp.combat.enemyName}${tierLabel ? ' · ' + tierLabel : ''}`;
      const distEl = document.getElementById('enemy-dist-label');
      if (camp.combat.threatDistance) {
        distEl.style.display = 'inline-block';
        distEl.textContent = `⚠️ ${camp.combat.threatDistance}`;
      } else {
        distEl.style.display = 'none';
      }
      document.getElementById('enemy-hp-label').textContent = `${camp.combat.enemyHp} / ${camp.combat.enemyMaxHp} HP`;
      const pct = Math.max(0, Math.min(100, (camp.combat.enemyHp / Math.max(1, camp.combat.enemyMaxHp)) * 100));
      document.getElementById('enemy-hp-bar').style.width = `${pct}%`;

      let quickHtml = '';
      (camp.spells || []).forEach((sp, si) => {
        if (sp.healDice) {
          quickHtml += `<button class="mini-btn" style="border-color:var(--emerald);color:var(--emerald);" onclick="castHealSpell(${si})">✨ ${sp.name}</button>`;
        }
      });
      (camp.inventory || []).forEach((it, ii) => {
        if (it.qty > 0 && it.healPct > 0) {
          quickHtml += `<button class="mini-btn" style="border-color:var(--gold);color:var(--gold);" onclick="useConsumable(${ii})">🧪 ${it.name} (${it.qty})</button>`;
        }
      });
      document.getElementById('combat-quick-bar').innerHTML = quickHtml || `<span style="font-size:11px;color:var(--muted);">No quick heals available</span>`;
    } else {
      combatHud.classList.remove('active');
    }

    // Status Condition Badges
    const statusStrip = document.getElementById('status-strip');
    const injuryPills = DalsEngine.bridge.injuryLabels(camp).map(c => `<span class="cond-pill" style="border-color:var(--red);color:var(--red);">🩸 ${c}</span>`);
    statusStrip.innerHTML = (h.conditions || []).map(c => `<span class="cond-pill">⚡ ${c}</span>`).concat(injuryPills).join('');

    // Choices Dock
    document.getElementById('round-label').textContent = `Round ${camp.round} · Day ${camp.worldClock.day} ${camp.worldClock.timeOfDay}`;
    document.getElementById('rewind-btn').disabled = (camp.historySnapshots || []).length === 0;

    const grid = document.getElementById('choices-grid');
    grid.innerHTML = '';
    camp.choices.forEach((ch, idx) => {
      const isNoRoll = ch.front === 'No Roll' || ch.skill === 'No Roll';
      const cleanSkill = isNoRoll ? 'No Roll' : normalizeSkillName(ch.skill);
      const mod = isNoRoll ? 0 : getTotalSkillModifier(camp, cleanSkill);
      const sign = mod >= 0 ? `+${mod}` : `${mod}`;
      let tagCls = 'tag-noroll';
      if (ch.front === 'Brute') tagCls = 'tag-brute';
      else if (ch.front === 'Thief') tagCls = 'tag-thief';
      else if (ch.front === 'Magician') tagCls = 'tag-magician';
      else if (ch.front === 'Silver Tongue') tagCls = 'tag-silver';
      else if (ch.front === 'Spirit & Holy') tagCls = 'tag-sacred';

      const isAttack = ch.combatAction === 'attack' || ch.combatAction === 'attack_gap';
      const hit = isAttack ? DalsEngine.bridge.heroHitChance(camp, ch.combatAction === 'attack_gap') : null;
      const tagLabel = hit !== null
        ? `⚔️ ${ch.combatAction === 'attack_gap' ? 'Aimed Strike' : 'Attack'} · ${Math.round(hit * 100)}% to hit`
        : ch.combatAction === 'auto_resolve'
          ? '⚡ Quick finish · trivial fight'
          : isNoRoll
          ? (ch.presetNat ? 'Queued Nat 20 · No Roll' : 'No Roll · Direct Action')
            : `${ch.front} · ${cleanSkill} (${sign}) · DC ${ch.dc}`;

      grid.innerHTML += `
        <button class="choice-btn" onclick="selectChoice(${idx})">
          <span class="choice-tag ${tagCls}">${tagLabel}</span>
          <span class="choice-text">${ch.text}</span>
        </button>`;
    });

    // Settings
    document.getElementById('provider-select').value = appState.provider || 'gemini';
    document.getElementById('custom-baseurl-input').value = appState.customBaseUrl || '';
    document.getElementById('api-key-input').value = appState.apiKey || '';
    document.getElementById('image-provider-select').value = appState.imageProvider || 'horde';
    syncProviderUi(false);
    document.getElementById('gm-persona-select').value = appState.gmPersona || 'tavernkeeper';
    document.getElementById('trivial-fights-select').value = appState.trivialFights || 'auto';
    document.getElementById('toggle-custom-bar').checked = !!appState.showCustomBar;
    document.getElementById('toggle-ambient-setting').checked = !!appState.ambientOn;
    document.getElementById('toggle-tts-setting').checked = !!appState.ttsOn;
    document.getElementById('custom-row').classList.toggle('visible', !!appState.showCustomBar);
    document.getElementById('portrait-hero-label').textContent = h.name;
  }


  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(`tab-${tabName}`).classList.add('active');
    document.querySelector(`.nav-btn[data-tab="${tabName}"]`).classList.add('active');
    DalsHooks.run('tabShown', tabName);
    document.getElementById('choices-dock').style.display = (tabName === 'story') ? 'flex' : 'none';
    if (tabName === 'story') scrollToLatestStory();
  }

  function showToast(msg) {
    const hold = DalsHooks.filter('toastDelay', 0); if (hold > 0) return setTimeout(() => showToast(msg), hold);
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2900);
  }

  // Context-Aware Level-Up Milestone Overlay
  function buildContextLevelBoons(camp) {
    const recentActions = camp.entries.slice(-3).map(e => (e.action?.text || '') + ' ' + (e.narrative || []).join(' ')).join(' ').toLowerCase();
    const boons = [];

    if (recentActions.includes('sword') || recentActions.includes('blade') || recentActions.includes('strike') || recentActions.includes('cleave') || recentActions.includes('pommel')) {
      boons.push({
        id: 'blade_edge',
        color: 'var(--red)',
        title: '⚔️ Battle-Tempered Edge (+3 Max HP & +1 One Handed XP)',
        desc: 'Earned from recent steel-to-flesh combat in the field.',
        apply: (c) => { c.hero.maxHp += 3; c.hero.hp = c.hero.maxHp; awardSkillXp(c, 'One Handed', 3); }
      });
    } else {
      boons.push({
        id: 'iron_grit',
        color: 'var(--red)',
        title: '♥ Survivor’s Constitution (+4 Max HP & Full Heal)',
        desc: 'Hardened endurance against harsh elements and ambushes.',
        apply: (c) => { c.hero.maxHp += 4; c.hero.hp = c.hero.maxHp; }
      });
    }

    if (recentActions.includes('church') || recentActions.includes('prayer') || recentActions.includes('holy') || recentActions.includes('help') || recentActions.includes('mercy')) {
      boons.push({
        id: 'holy_grace',
        color: 'var(--gold)',
        title: '✦ Sanctified Vessel (+0.8% Holy Power Resonance)',
        desc: 'The holy light answers your devotion and mercy.',
        apply: (c) => {
          const t = (c.hero.tracks || []).find(x => x.key === 'holy');
          if (t) t.val = Math.min(100, Number((t.val + 0.8).toFixed(1)));
        }
      });
    } else if (recentActions.includes('spirit') || recentActions.includes('marsh') || recentActions.includes('grave') || recentActions.includes('forest') || recentActions.includes('river')) {
      boons.push({
        id: 'spirit_attune',
        color: 'var(--blue)',
        title: '👻 Liminal Sight (+0.8% Spirits Resonance)',
        desc: 'Communing with wild, haunted waters sharpens your spirit-sense.',
        apply: (c) => {
          const t = (c.hero.tracks || []).find(x => x.key === 'spirits');
          if (t) t.val = Math.min(100, Number((t.val + 0.8).toFixed(1)));
        }
      });
    } else {
      boons.push({
        id: 'battle_reflex',
        color: 'var(--blue)',
        title: '🛡 Battle Reflexes (+1 Permanent Base AC)',
        desc: 'Quick footwork and defensive awareness in close quarters.',
        apply: (c) => { c.hero.baseAc = Number(c.hero.baseAc || 10) + 1; recalculateAc(c); }
      });
    }

    boons.push({
      id: 'companion_bond',
      color: 'var(--emerald)',
      title: '🐾 Kindred Instinct (+5 Companion Bond XP & +2 Max HP)',
      desc: 'Deepen trust with your companion while toughening your stride.',
      apply: (c) => {
        c.hero.maxHp += 2;
        c.hero.hp = c.hero.maxHp;
        if (c.companions && c.companions[0]) c.companions[0].xp = (c.companions[0].xp || 0) + 5;
      }
    });

    return boons;
  }

  function openLevelUpModal() {
    const camp = getActiveCampaign();
    const h = camp.hero;
    document.getElementById('lvlup-heading').textContent = `Level ${h.level} Achieved!`;
    const sel = document.getElementById('lvlup-skill-select');
    sel.innerHTML = '';
    for (const [front, skills] of Object.entries(h.skills)) {
      for (const [name, mod] of Object.entries(skills)) {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = `${front}: ${name} (currently ${mod >= 0 ? '+' : ''}${mod})`;
        sel.appendChild(opt);
      }
    }

    currentLevelBoons = buildContextLevelBoons(camp);
    selectedLevelBoonIdx = 0;
    const container = document.getElementById('lvlup-perks-container');
    container.innerHTML = currentLevelBoons.map((b, i) => `
      <button type="button" class="perk-card ${i === 0 ? 'picked' : ''}" id="lvlboon-${i}" onclick="selectLevelBoon(${i})">
        <div style="font-weight:700;color:${b.color};">${b.title}</div>
        <div style="font-size:12px;color:var(--muted);">${b.desc}</div>
      </button>
    `).join('');

    document.getElementById('levelup-modal').classList.add('open');
  }

  function selectLevelBoon(idx) {
    selectedLevelBoonIdx = idx;
    currentLevelBoons.forEach((_, i) => {
      const el = document.getElementById(`lvlboon-${i}`);
      if (el) el.classList.toggle('picked', i === idx);
    });
  }

  function confirmLevelUp() {
    const camp = getActiveCampaign();
    const h = camp.hero;
    const chosenSkill = document.getElementById('lvlup-skill-select').value;
    for (const front of Object.keys(h.skills)) {
      if (Object.prototype.hasOwnProperty.call(h.skills[front], chosenSkill)) {
        h.skills[front][chosenSkill] += 1;
        break;
      }
    }
    const chosenBoon = currentLevelBoons[selectedLevelBoonIdx];
    if (chosenBoon && typeof chosenBoon.apply === 'function') {
      chosenBoon.apply(camp);
    }

    // Append permanent milestone card in the story feed
    camp.entries.push({
      isMilestone: true,
      location: 'CHRONICLE MILESTONE',
      title: `${h.name} Reached Level ${h.level}`,
      narrative: [`Allocated +1 ${chosenSkill} and unlocked ${chosenBoon ? chosenBoon.title.replace(/^[^\w]+/, '') : 'Heroic Grit'}.`]
    });
    entryHtmlCache.clear();

    document.getElementById('levelup-modal').classList.remove('open');
    saveAppState();
    renderAll();
    const main = document.getElementById('main-scroll');
    main.scrollTop = main.scrollHeight;
    showToast(`Level ${h.level} build logged to chronicle!`);
  }

  // Companion / Pet Level-Up Modal (Crystal & Party)
  function openCompanionLevelUp(compIdx) {
    const camp = getActiveCampaign();
    const comp = camp.companions[compIdx];
    if (!comp) return;
    pendingCompanionLevelUpIdx = compIdx;
    document.getElementById('comp-lvlup-heading').textContent = `${comp.name} Reached Level ${comp.level}!`;

    const isCrystal = comp.name.toLowerCase() === 'crystal';
    currentCompPerks = isCrystal ? [
      {
        title: '🐾 Keen Marsh-Whiskers (+1 Trap, Ambush & Stealth Sense)',
        desc: 'Crystal’s ears twitch at the faintest ripple beneath peat or floorboards.',
        trait: 'Keen Marsh-Whiskers (+1 Ambush Sense)',
        apply: (c) => { awardSkillXp(c, 'Stealth', 2); }
      },
      {
        title: '⚡ Aristocratic Pounce (Flanking Distraction in Combat)',
        desc: 'Crystal lunges at enemy eyes and ankles, creating openings for Dal’s blade.',
        trait: 'Aristocratic Pounce (Combat Flanking)',
        apply: (c) => { awardSkillXp(c, 'One Handed', 2); }
      },
      {
        title: '✨ Spirit-Touched Coat (+0.5% Spirits Resonance)',
        desc: 'Crystal’s blue eyes pierce lingering spirits and unseen wards.',
        trait: 'Spirit-Touched Coat (+2% Spirits)',
        apply: (c) => {
          const t = (c.hero.tracks || []).find(x => x.key === 'spirits');
          if (t) t.val = Math.min(100, Number((t.val + 0.5).toFixed(1)));
        }
      }
    ] : [
      {
        title: '🛡️ Shield-Brother Guard (+1 Party Defense)',
        desc: 'Watches your blindside during chaotic skirmishes.',
        trait: 'Shield-Brother Guard (+1 Defense)',
        apply: (c) => { c.hero.maxHp += 2; c.hero.hp = Math.min(c.hero.maxHp, c.hero.hp + 2); }
      },
      {
        title: '🗣️ Seasoned Back-Up (+1 Persuasion & Intimidation XP)',
        desc: 'Lends weight to your words in tense negotiations.',
        trait: 'Seasoned Back-Up (+Social Support)',
        apply: (c) => { awardSkillXp(c, 'Persuasion', 2); }
      }
    ];

    selectedCompPerkIdx = 0;
    document.getElementById('comp-perks-container').innerHTML = currentCompPerks.map((p, i) => `
      <button type="button" class="perk-card ${i === 0 ? 'picked' : ''}" id="compboon-${i}" onclick="selectCompBoon(${i})">
        <div style="font-weight:700;color:var(--emerald);">${p.title}</div>
        <div style="font-size:12px;color:var(--muted);">${p.desc}</div>
      </button>
    `).join('');

    document.getElementById('comp-levelup-modal').classList.add('open');
  }

  function selectCompBoon(idx) {
    selectedCompPerkIdx = idx;
    currentCompPerks.forEach((_, i) => {
      const el = document.getElementById(`compboon-${i}`);
      if (el) el.classList.toggle('picked', i === idx);
    });
  }

  function confirmCompanionLevelUp() {
    const camp = getActiveCampaign();
    const comp = camp.companions[pendingCompanionLevelUpIdx];
    const perk = currentCompPerks[selectedCompPerkIdx];
    if (comp && perk) {
      comp.traits = comp.traits || [];
      comp.traits.push(perk.trait);
      if (typeof perk.apply === 'function') perk.apply(camp);
      camp.entries.push({
        isMilestone: true,
        location: 'COMPANION BOND · MILESTONE',
        title: `${comp.name} Reached Level ${comp.level}`,
        narrative: [`${comp.name} gained a new instinct: ${perk.trait}.`]
      });
      entryHtmlCache.clear();
    }
    document.getElementById('comp-levelup-modal').classList.remove('open');
    saveAppState();
    renderAll();
    showToast(`🐾 ${comp ? comp.name : 'Companion'} evolved!`);
  }

  // Export & Import Codex (Beastpedia & Characterpedia as Markdown or JSON)
  function exportCodexMarkdown(kind) {
    const camp = getActiveCampaign();
    let md = `# ${camp.worldName} — ${kind === 'beasts' ? 'Beastpedia' : 'Characterpedia'}\n_Exported at Round ${camp.round}_\n\n`;
    if (kind === 'beasts') {
      (camp.beastpedia || []).forEach(b => {
        md += `## ${b.name} (Tier ${b.tier || 1})\n- **Habitat:** ${b.habitat || 'Unknown'}\n- **Observation:** ${b.summary}\n- **Weaknesses:** ${b.tier >= 2 ? (b.weaknesses || 'Unknown') : '???'}\n- **Combat Stats:** ${b.tier >= 3 ? (b.stats || 'Unknown') : '???'}\n- **Visual Prompt:** ${b.visualPrompt || ''}\n\n`;
      });
    } else {
      (camp.characterpedia || []).forEach(c => {
        md += `## ${c.name} (${c.isPartner ? 'Significant Other' : c.attitude || 'Neutral'} · ${c.trust ?? 50}%)\n- **Met At:** ${c.locationFound || camp.worldName}\n- **Notes:** ${c.summary}\n- **Stats:** ${c.tier >= 3 ? (c.stats || 'Ally') : '???'}\n- **Visual Prompt:** ${c.visualPrompt || ''}\n\n`;
      });
    }
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dals-inn-${kind}-r${camp.round}.md`;
    a.click();
    showToast(`📄 Exported ${kind}.md!`);
  }

  function exportCodexJson() {
    const camp = getActiveCampaign();
    const payload = { beastpedia: camp.beastpedia || [], characterpedia: camp.characterpedia || [] };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dals-inn-codex-r${camp.round}.json`;
    a.click();
    showToast('💾 Exported Codex JSON!');
  }

  function importCodexJson(event) {
    const file = event.target.files[0];
    if (!file) return;
    const camp = getActiveCampaign();
    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const data = JSON.parse(e.target.result);
        if (Array.isArray(data.beastpedia)) camp.beastpedia = data.beastpedia;
        if (Array.isArray(data.characterpedia)) camp.characterpedia = data.characterpedia;
        saveAppState();
        renderAll();
        showToast('📥 Codex imported!');
      } catch (err) {
        showToast('Invalid Codex JSON');
      }
    };
    reader.readAsText(file);
  }


  function triggerDeathSaveModal() {
    const camp = getActiveCampaign();
    const hh = DalsEngine.bridge.heroHealth(camp);
    const desc = document.getElementById('death-desc');
    if (hh.status === 'dead') { showHeroDeath(camp, 'a mortal wound'); return; }
    desc.textContent = hh.status === 'dying'
      ? `You are bleeding out. Each roll is one round: succeed (DC 12) to stabilise. ${3 - hh.dyingRounds} round(s) left.`
      : 'Darkness closes in around the edges of your vision. Roll a d20 Death Save (DC 12) to cling to consciousness—or be dragged back to safety at a bitter price.';
    document.getElementById('death-heading').textContent = `${camp.hero.name} Has Fallen!`;
    document.getElementById('death-roll-result').textContent = '';
    const btn = document.getElementById('death-roll-btn');
    btn.disabled = false;
    btn.textContent = '🎲 Roll Death Save (DC 12)';
    document.getElementById('death-modal').classList.add('open');
  }

  function rollDeathSave() {
    const camp = getActiveCampaign();
    const h = camp.hero;
    const btn = document.getElementById('death-roll-btn');
    const resDiv = document.getElementById('death-roll-result');
    btn.disabled = true;

    const nat = Math.floor(Math.random() * 20) + 1;
    const regenMod = getTotalSkillModifier(camp, 'Regeneration');
    const total = nat + regenMod;
    const saved = nat === 20 || (nat !== 1 && total >= 12);

    playDiceSound(saved);

    // Realistic mode: dying is a countdown of stabilisation rolls.
    if (DalsEngine.bridge.heroHealth(camp).status === 'dying') {
      const att = DalsEngine.bridge.dyingAttempt(camp, saved);
      if (att.status === 'dead') {
        resDiv.style.color = 'var(--red)';
        resDiv.textContent = `Rolled ${nat} + ${regenMod} = ${total}. The bleeding will not stop...`;
        setTimeout(() => showHeroDeath(camp, 'blood loss'), 1400);
        return;
      }
      if (att.status === 'dying') {
        resDiv.style.color = 'var(--red)';
        resDiv.textContent = `Rolled ${nat} + ${regenMod} = ${total} (Failed). ${att.roundsLeft} round(s) left.`;
        btn.disabled = false;
        return;
      }
    }

    if (saved) {
      const recoverHp = Math.max(4, Math.round(h.maxHp * 0.25));
      h.hp = recoverHp;
      h.conditions = Array.from(new Set([...(h.conditions || []), 'Battered']));
      resDiv.style.color = 'var(--emerald)';
      resDiv.textContent = `Rolled ${nat} + ${regenMod} = ${total}! Clung to life (+${recoverHp} HP)!`;
      camp.entries.push({
        location: (camp.currentLocation || camp.worldName).toUpperCase(),
        title: "Back From the Brink",
        action: { isNoRoll: false, success: true, badge: `Death Save (${total}/12)`, text: "Fight off the encroaching darkness and stagger upright." },
        narrative: [`Through sheer grit and a flicker of inner grace, ${h.name} gasps back to consciousness in the dirt, bruised and bleeding (${recoverHp} HP), refusing to yield the field.`]
      });
    } else {
      const safeHub = (camp.locations && camp.locations.length > 0) ? camp.locations[0].name : "Old Greg's Tavern";
      const lostCoin = Math.min(h.currency, Math.max(2, Math.floor(h.currency * 0.35)));
      h.currency -= lostCoin;
      h.hp = Math.max(6, Math.round(h.maxHp * 0.5));
      h.conditions = Array.from(new Set([...(h.conditions || []), 'Recovering']));
      camp.combat = { active: false, enemyName: "", enemyHp: 0, enemyMaxHp: 0 };
      camp.currentLocation = safeHub;
      camp.worldClock.day += 1;
      camp.worldClock.timeOfDay = "Morning";
      resDiv.style.color = 'var(--red)';
      resDiv.textContent = `Rolled ${nat} + ${regenMod} = ${total} (Failed). Dragged back to ${safeHub} (-${lostCoin} ${h.currencyName}).`;
      camp.entries.push({
        location: `${safeHub.toUpperCase()} · DAY ${camp.worldClock.day}`,
        title: `Waking at ${safeHub}`,
        action: { isNoRoll: false, success: false, badge: `Death Save (${total}/12)`, text: "Succumb to wounds and blackness." },
        narrative: [`${h.name} wakes hours later on a coarse cot at ${safeHub}, bandaged in rough linen with a throbbing skull. Whoever dragged you out of the mire took ${lostCoin} ${h.currencyName} for their trouble—but you are alive to settle the score.`]
      });
    }

    setTimeout(() => {
      document.getElementById('death-modal').classList.remove('open');
      saveAppState();
      renderAll();
      const main = document.getElementById('main-scroll');
      main.scrollTop = main.scrollHeight;
    }, 1700);
  }

  // Realistic mode: permanent death (Rewind can still undo the last turn)
  function showHeroDeath(camp, cause) {
    const h = camp.hero;
    camp.heroDead = true;
    camp.choices = [];
    camp.combat = DalsEngine.bridge.emptyCombat();
    camp.entries.push({
      location: (camp.currentLocation || camp.worldName).toUpperCase(),
      title: `The End of ${h.name}`,
      action: { isNoRoll: true, success: false, badge: 'Fallen', text: `Succumb to ${cause}.` },
      narrative: [`${h.name} dies of ${cause}. The chronicle of this hero ends here. You may rewind the last turn or begin a new tale.`]
    });
    document.getElementById('death-modal').classList.remove('open');
    saveAppState();
    renderAll();
    const main = document.getElementById('main-scroll');
    main.scrollTop = main.scrollHeight;
  }

  // Shareable Campaign Seed & Illustrated Hero Card PNG
  function copyShareSeed() {
    const camp = getActiveCampaign();
    const seedObj = {
      v: 10,
      worldName: camp.worldName,
      genre: camp.genre,
      worldLore: camp.worldLore,
      memoryLedger: camp.memoryLedger,
      hero: camp.hero,
      equipped: camp.equipped,
      spells: camp.spells,
      companions: camp.companions,
      quests: camp.quests,
      beastpedia: camp.beastpedia,
      characterpedia: camp.characterpedia,
      opening: camp.entries[camp.entries.length - 1],
      choices: camp.choices
    };
    const encoded = 'DALSINN1:' + btoa(unescape(encodeURIComponent(JSON.stringify(seedObj))));
    navigator.clipboard.writeText(encoded).then(() => {
      showToast('📋 Shareable Seed copied to clipboard!');
    }).catch(() => {
      prompt('Copy this Shareable Seed code:', encoded);
    });
  }

  function pasteShareSeed() {
    const raw = prompt('Paste a DALSINN1:... share code here:');
    if (!raw || !raw.trim().startsWith('DALSINN1:')) {
      if (raw) showToast('Invalid seed format (must start with DALSINN1:)');
      return;
    }
    try {
      const jsonStr = decodeURIComponent(escape(atob(raw.trim().slice(9))));
      const s = JSON.parse(jsonStr);
      const newCamp = hydrateCampaignDefaults({
        id: 'camp_seed_' + Date.now(),
        worldName: s.worldName || 'Shared Realm',
        genre: s.genre || 'Classic Fantasy (a varied world)',
        worldLore: s.worldLore || '',
        worldClock: { day: 1, timeOfDay: 'Morning', weather: 'Overcast' },
        currentLocation: s.opening?.title || s.worldName,
        locations: [{ name: s.opening?.title || s.worldName, note: 'Imported seed start' }],
        memoryLedger: s.memoryLedger || '',
        avatar: makeAvatarSvg(s.hero?.name || 'HERO', '#133834', '#091514', '#2dd4bf'),
        round: 1,
        combat: { active: false, enemyName: '', enemyHp: 0, enemyMaxHp: 0 },
        merchant: null,
        hero: s.hero,
        equipped: s.equipped || [],
        spells: s.spells || [],
        inventory: [{ name: 'Traveler Draught', desc: 'Restores +25% HP', qty: 1, healPct: 0.25 }],
        companions: s.companions || [],
        quests: s.quests || [],
        beastpedia: s.beastpedia || [],
        characterpedia: s.characterpedia || [],
        highlightTerms: { hero: [s.hero?.name], npc: (s.characterpedia || []).map(n => n.name), lore: [s.worldName] },
        entries: s.opening ? [{ ...s.opening, imageUrl: '' }] : [],
        choices: s.choices || DAL_CAMPAIGN.choices,
        historySnapshots: []
      });
      appState.campaigns.unshift(newCamp);
      appState.activeCampaignId = newCamp.id;
      saveAppState();
      renderAll();
      switchTab('story');
      showToast(`Imported seed: ${newCamp.hero.name}!`);
    } catch (e) {
      showToast('Could not decode seed string');
    }
  }


  function downloadHeroCardPng() {
    const camp = getActiveCampaign();
    const h = camp.hero;
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 340;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#090b0a';
    ctx.fillRect(0, 0, 600, 340);
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, 576, 316);

    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(28, 32, 128, 128, 16);
      ctx.clip();
      ctx.drawImage(img, 28, 32, 128, 128);
      ctx.restore();

      ctx.fillStyle = '#2dd4bf';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText("THE ANTIQUE DAL'S INN · HERO RECORD", 176, 48);

      ctx.fillStyle = '#e6ece9';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText(h.name, 176, 82);

      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${h.archetype} · Level ${h.level}`, 176, 108);

      ctx.fillStyle = '#8b9a92';
      ctx.font = '13px sans-serif';
      ctx.fillText(`HP ${h.hp}/${h.maxHp}  |  AC ${h.ac}  |  ${h.currency} ${h.currencyName}  |  Round ${camp.round}`, 176, 134);
      ctx.fillText(`Realm: ${camp.worldName}`, 176, 156);

      const flatSkills = [];
      for (const front of Object.keys(h.skills)) {
        for (const [k, v] of Object.entries(h.skills[front])) {
          flatSkills.push({ name: k, val: getTotalSkillModifier(camp, k) });
        }
      }
      flatSkills.sort((a, b) => b.val - a.val);
      const top4 = flatSkills.slice(0, 4);

      ctx.fillStyle = '#111513';
      ctx.fillRect(28, 182, 544, 126);
      ctx.fillStyle = '#2dd4bf';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('SIGNATURE SKILLS & BIO', 44, 204);

      ctx.fillStyle = '#e6ece9';
      ctx.font = '13px sans-serif';
      const skillLine = top4.map(s => `${s.name} (${s.val >= 0 ? '+' : ''}${s.val})`).join('   ·   ');
      ctx.fillText(skillLine, 44, 228);

      ctx.fillStyle = '#8b9a92';
      ctx.font = '12px sans-serif';
      const bioShort = (h.bio || '').slice(0, 150);
      ctx.fillText(bioShort.slice(0, 76), 44, 258);
      if (bioShort.length > 76) ctx.fillText(bioShort.slice(76, 150) + '...', 44, 278);

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${h.name.toLowerCase().replace(/\s+/g, '-')}-hero-card.png`;
      a.click();
      showToast('🪪 Hero Card PNG downloaded!');
    };
    img.src = camp.avatar;
  }

  // Interactive Gear, Merchant, Quests & Timeline Forking

  function openWorldsModal() { return DalsHooks.use('worldsOpen', openWorldsModalCore); }
  function openWorldsModalCore() {
    renderCampaignList();
    document.getElementById('worlds-modal').classList.add('open');
  }

  function closeWorldsModal() { closeWorldsModalCore(); DalsHooks.run('worldsClosed'); }
  function closeWorldsModalCore() {
    document.getElementById('worlds-modal').classList.remove('open');
    scrollToLatestStory();
  }

  function selectGenre(btn, genre) {
    selectedGenre = genre;
    document.querySelectorAll('#genre-chips .chip').forEach(c => c.classList.remove('selected'));
    btn.classList.add('selected');
  }

  function renderCampaignList() {
    const list = document.getElementById('campaign-list');
    list.innerHTML = appState.campaigns.map(c => {
      const isActive = c.id === appState.activeCampaignId;
      const storyPara = getCharacterStoryParagraph(c);
      return `
        <div class="campaign-card ${isActive ? 'active-camp' : ''}">
          <div class="camp-header-row">
            <img src="${c.avatar}" class="camp-thumb" loading="lazy" alt="${c.hero.name}" />
            <div style="flex:1;min-width:0;">
              <div style="font-family:var(--font-medieval);font-weight:700;font-size:16px;color:var(--text);">${c.hero.name}</div>
              <div style="font-size:12px;color:var(--emerald);font-weight:600;">${c.hero.archetype} · Level ${c.hero.level}</div>
              <div style="font-size:11px;color:var(--gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.worldName} · Round ${c.round} · ♥ ${c.hero.hp}/${c.hero.maxHp}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              <button class="mini-btn" style="border-color:var(--emerald);color:var(--emerald);font-weight:700;" onclick="switchCampaign('${c.id}')">${isActive ? 'Continue' : 'Play'}</button>
              ${appState.campaigns.length > 1 ? `<button class="mini-btn" style="color:var(--red);" onclick="deleteCampaign('${c.id}')">Del</button>` : ''}
            </div>
          </div>
          <div class="camp-story-blurb">${highlightText(storyPara, c)}</div>
        </div>`;
    }).join('');
  }

  function switchCampaign(id) {
    appState.activeCampaignId = id;
    stopTurn();
    entryHtmlCache.clear();
    document.getElementById('retry-banner').classList.remove('show');
    saveAppState();
    renderAll();
    closeWorldsModal();
    switchTab('story');
    const c = getActiveCampaign();
    showToast(`Switched to ${c.hero.name} in ${c.worldName}`);
  }

  function deleteCampaign(id) {
    if (appState.campaigns.length <= 1) return;
    if (!confirm('Delete this character and world permanently?')) return;
    appState.campaigns = appState.campaigns.filter(c => c.id !== id);
    if (appState.activeCampaignId === id) {
      appState.activeCampaignId = appState.campaigns[0].id;
    }
    entryHtmlCache.clear();
    saveAppState();
    renderCampaignList();
    renderAll();
  }

  // CHOICE_ITEM_SCHEMA moved to ai.js (must exist before ai.js builds its schemas)


  function syncProviderUi(resetModelToPreset = false) {
    const prov = document.getElementById('provider-select').value;
    const baseField = document.getElementById('custom-baseurl-field');
    const keyLabel = document.getElementById('api-key-label');
    const keyInput = document.getElementById('api-key-input');
    const modelSel = document.getElementById('model-select');
    const customModelInput = document.getElementById('custom-model-input');

    baseField.style.display = (prov === 'custom') ? 'block' : 'none';

    const presets = {
      gemini: [
        ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite (Fastest · 500/day Free Tier)'],
        ['gemini-3.8-flash', 'gemini-3.8-flash (Best Quality · 20/day Free + Auto-Fallback)'],
        ['gemini-4-hydrogen', 'gemini-4-hydrogen (Gemini 4 Free Tier)'],
        ['gemini-3-flash-preview', 'gemini-3-flash-preview (Gemini 3 Flash Preview)'],
        ['custom_model', 'Custom Model ID (Type Below)...']
      ],
      openrouter: [
        ['meta-llama/llama-3.3-70b-instruct:free', 'Llama 3.3 70B Instruct (Free Tier)'],
        ['google/gemma-3-27b-it:free', 'Gemma 3 27B IT (Free Tier)'],
        ['deepseek/deepseek-chat-v3-0324', 'DeepSeek V3'],
        ['anthropic/claude-3.5-sonnet', 'Claude 3.5 Sonnet'],
        ['custom_model', 'Custom OpenRouter Model ID...']
      ],
      openai: [
        ['gpt-4o-mini', 'gpt-4o-mini (Fast & Affordable)'],
        ['gpt-4o', 'gpt-4o'],
        ['gpt-4.1', 'gpt-4.1'],
        ['custom_model', 'Custom OpenAI Model ID...']
      ],
      groq: [
        ['llama-3.3-70b-versatile', 'llama-3.3-70b-versatile (Free Tier · Ultra Fast)'],
        ['qwen-qwq-32b', 'qwen-qwq-32b (Free Tier)'],
        ['custom_model', 'Custom Groq Model ID...']
      ],
      custom: [
        ['custom_model', 'Custom Model ID (Type Below)...']
      ]
    };

    const labels = {
      gemini: ['Google AI Studio API Key (Stored Locally)', 'AIzaSy...'],
      openrouter: ['OpenRouter API Key (Stored Locally)', 'sk-or-v1-...'],
      openai: ['OpenAI API Key (Stored Locally)', 'sk-...'],
      groq: ['Groq API Key (Stored Locally)', 'gsk_...'],
      custom: ['API Key (Stored Locally)', 'sk-...']
    };
    keyLabel.textContent = labels[prov][0];
    keyInput.placeholder = labels[prov][1];

    const opts = presets[prov] || presets.gemini;
    modelSel.innerHTML = opts.map(([val, txt]) => `<option value="${val}">${txt}</option>`).join('');

    const curModel = resetModelToPreset ? opts[0][0] : (appState.model || opts[0][0]);
    const matchesPreset = opts.some(([val]) => val === curModel && val !== 'custom_model');
    if (matchesPreset) {
      modelSel.value = curModel;
      customModelInput.style.display = 'none';
    } else {
      modelSel.value = 'custom_model';
      customModelInput.style.display = 'block';
      customModelInput.value = curModel === 'custom_model' ? '' : curModel;
    }
  }

  function onProviderChange() { const r = onProviderChangeCore(); DalsHooks.run('providerChanged'); return r; }
  function onProviderChangeCore() {
    syncProviderUi(true);
  }

  function onModelSelectChange() {
    const val = document.getElementById('model-select').value;
    document.getElementById('custom-model-input').style.display = (val === 'custom_model') ? 'block' : 'none';
  }

  function saveSettings() {
    appState.provider = document.getElementById('provider-select').value;
    appState.customBaseUrl = document.getElementById('custom-baseurl-input').value.trim();
    appState.apiKey = document.getElementById('api-key-input').value.trim();
    const selModel = document.getElementById('model-select').value;
    const customModel = document.getElementById('custom-model-input').value.trim();
    appState.model = (selModel === 'custom_model' && customModel) ? customModel : selModel;
    appState.imageProvider = document.getElementById('image-provider-select').value;
    saveAppState();
    showToast('API & image settings saved on this device!');
  }

  function toggleCompanionEditor(idx, forceOpen) {
    const wrap = document.getElementById(`comp-edit-wrap-${idx}`);
    const view = document.getElementById(`comp-desc-view-${idx}`);
    if (!wrap || !view) return;
    const open = typeof forceOpen === 'boolean' ? forceOpen : (wrap.style.display === 'none');
    wrap.style.display = open ? 'block' : 'none';
    view.style.display = open ? 'none' : 'block';
  }

  function saveCompanionEdit(idx) {
    const camp = getActiveCampaign();
    const comp = camp.companions[idx];
    if (!comp) return;
    const newName = document.getElementById(`comp-edit-name-${idx}`).value.trim();
    const newGender = document.getElementById(`comp-edit-gender-${idx}`).value.trim();
    const newRole = document.getElementById(`comp-edit-role-${idx}`).value.trim();
    const newDesc = document.getElementById(`comp-edit-desc-${idx}`).value.trim();
    if (newName) comp.name = newName;
    comp.gender = newGender || 'Unspecified';
    if (newRole) comp.role = newRole;
    if (newDesc) comp.desc = newDesc;
    saveAppState();
    renderAll();
    showToast(`🐾 Updated ${comp.name}'s profile!`);
  }

  function savePersonaAndVoice() {
    appState.gmPersona = document.getElementById('gm-persona-select').value;
    appState.ttsVoiceUri = document.getElementById('tts-voice-select').value;
    saveAppState();
    showToast('Narrator preferences updated');
  }

  function saveTrivialFights() {
    appState.trivialFights = document.getElementById('trivial-fights-select').value;
    saveAppState();
    showToast('Trivial fights setting saved');
  }

  function toggleCustomBar() {
    appState.showCustomBar = document.getElementById('toggle-custom-bar').checked;
    saveAppState();
    renderAll();
  }

  function toggleHeroBioEditor(forceOpen) {
    const camp = getActiveCampaign();
    const wrap = document.getElementById('hero-bio-edit-wrap');
    const p = document.getElementById('hero-bio');
    const open = typeof forceOpen === 'boolean' ? forceOpen : (wrap.style.display === 'none');
    if (open) {
      document.getElementById('hero-bio-input').value = camp.hero.bio || '';
      wrap.style.display = 'block';
      p.style.display = 'none';
    } else {
      wrap.style.display = 'none';
      p.style.display = 'block';
    }
  }

  function saveHeroBio() {
    const camp = getActiveCampaign();
    const val = document.getElementById('hero-bio-input').value.trim();
    if (val) {
      camp.hero.bio = val;
      saveAppState();
      renderAll();
      showToast('📜 Character chronicle updated!');
    }
    toggleHeroBioEditor(false);
  }

  function handlePortraitUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const camp = getActiveCampaign();
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 240;
        const ctx = canvas.getContext('2d');
        if (img.height > img.width * 1.6) {
          const sx = img.width * 0.08;
          const sy = img.height * 0.13;
          const sSize = img.width * 0.84;
          ctx.drawImage(img, sx, sy, sSize, sSize * 0.85, 0, 0, 240, 240);
        } else {
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 240, 240);
        }
        camp.avatar = canvas.toDataURL('image/jpeg', 0.85);
        saveAppState();
        renderAll();
        showToast(`${camp.hero.name}'s portrait updated!`);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function exportSave() {
    const camp = getActiveCampaign();
    const blob = new Blob([JSON.stringify(camp, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dals-inn-${camp.hero.name.toLowerCase().replace(/\s+/g, '-')}-r${camp.round}.json`;
    a.click();
  }

  function importSave(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const imported = hydrateCampaignDefaults(JSON.parse(e.target.result));
        if (!imported.hero || !imported.entries) throw new Error('Invalid');
        imported.id = 'camp_' + Date.now();
        appState.campaigns.unshift(imported);
        appState.activeCampaignId = imported.id;
        entryHtmlCache.clear();
        saveAppState();
        renderAll();
        showToast(`Imported ${imported.hero.name}'s campaign!`);
      } catch (err) {
        showToast('Invalid campaign JSON file');
      }
    };
    reader.readAsText(file);
  }


  function dismissOnboarding(saveKey) {
    if (saveKey) {
      const prov = document.getElementById('onboard-provider').value;
      const key = document.getElementById('onboard-key').value.trim();
      if (key) {
        appState.provider = prov;
        appState.apiKey = key;
        if (prov === 'gemini') appState.model = 'gemini-3.5-flash-lite';
        if (prov === 'groq') appState.model = 'llama-3.3-70b-versatile';
        if (prov === 'openrouter') appState.model = 'meta-llama/llama-3.3-70b-instruct:free';
        if (prov === 'openai') appState.model = 'gpt-4o-mini';
        showToast('⚔️ API key saved locally! Ready to play.');
      }
    }
    appState.onboardingSeen = true;
    saveAppState();
    renderAll();
    document.getElementById('onboarding-modal').classList.remove('open');
  }

  // start the game once every script has loaded, so all hooks are registered first
  // Start: the main menu appears at once; the campaign loads behind it.
  // DalsReady resolves when the newest save is loaded and drawn; Continue waits for it.
  let markReady;
  window.DalsReady = new Promise((r) => { markReady = r; });
  function bootGame() {
    openWorldsModal();
    if (!appState.onboardingSeen && !appState.apiKey) document.getElementById('onboarding-modal').classList.add('open', 'over-menu');
    idbLoad().then((idbState) => {
      // use the database copy only if it is at least as new as the quick copy (an old copy has no savedAt)
      if (idbState && Array.isArray(idbState.campaigns) && idbState.campaigns.length > 0 && idbState.savedAt && idbState.savedAt >= (appState.savedAt || 0)) {
        appState = normalizeAppState(idbState);
        entryHtmlCache.clear();
      }
    }).catch(() => { /* the quick copy is already loaded */ }).then(() => {
      resetAtlasView();
      renderAll();
      scrollToLatestStory();
      markReady();
    });
  }
  window.addEventListener('DOMContentLoaded', bootGame);
