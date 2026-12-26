"""UI audit of DAL's Inn: plays a scripted first 10 minutes with the AI mocked
(replies = João's real session text from 14 Dec 2026) and measures 7 things.
Usage: python3 ui_audit.py <app_dir> <out_json> <shots_dir>"""
import sys, json, os, threading, http.server, functools, socketserver, re
from playwright.sync_api import sync_playwright
from PIL import Image

root, out_json, shots = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(shots, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
PORT = int(sys.argv[4]) if len(sys.argv) > 4 else 8211
srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()

# ---- João's real turns (14 Dec), used as the model's replies --------------------
REAL = [
 dict(location='North Fen Road', title='Vibrations in the Peat', combat=False, narrative=[
  "Dal draws his heirloom iron blade with a rasp of oiled scabbard leather, reversing his grip to firmly drive the broad flat into the squelching mire. Beneath the rotting tangle of black moss and cold water, the strike rings out through the dense peat like a submerged bell. Crystal's ears instantly pin flat against his skull, the tomcat freezing mid-stride with his golden tail twitching like a coiled whip.",
  "A dull, shuddering vibration ripples through the turf three paces out. The muck bubbles violently as a slick, chitinous ridge breaks the surface—a pale, blind subterranean bog-crawler, churning the peat with segmented scythe-legs. Dal's measured probe caught it completely unawares while burrowing upward; the beast reels in confusion, disoriented by the concussive thump through the earth, blind snout snapping harmlessly at empty marsh air.",
  "The dyke remains clear behind, while ahead the drowned wheelhouse's skeletal timbers loom faintly through the shifting mist. Dal has the creature cold before it can dig down or muster an ambush."],
  choices=[("Brute","One Handed",8,"Bring down a swift, executioner's chop across the beast's exposed neck joint while it flails.","attack"),
           ("Thief","Sneak",12,"Slip back along the dyke and circle behind the crawler before it recovers.","none"),
           ("Sacred","Holy Power",14,"Steady your breath and call on your faith to sense whether more of them stir below.","none"),
           ("No Roll","No Roll",0,"Call Crystal to your side and back away toward the road.","none")]),
 dict(location='North Fen Road', title='Slaughter in the Silt', combat=True, narrative=[
  "Dal steps into the freezing muck, steel flashing in the pale morning light as he brings his heirloom blade down in a heavy, practiced arc. The iron bites deep into the bog-crawler's pale chitinous neck-joint, dark ichor spraying across the dead reeds.",
  "The blind beast lets out a wet, whistling hiss before its segmented legs spasm and lock, sinking back into the churning black peat. Crystal delicately skirts the edge of the dark puddle, giving the dying monstrosity a look of profound disdain before glancing expectantly up at Dal."],
  choices=[("Brute","One Handed",12,"Finish the thrashing crawler before it can burrow away.","attack"),
           ("Sacred","Holy Power",14,"Chant a brief, silent prayer over the carcass to ensure the wretched thing's restless marsh spirit doesn't linger in the fen.","none"),
           ("Thief","Search",10,"Search the churned peat for anything the crawler dragged down with it.","none"),
           ("No Roll","No Roll",0,"Wipe your blade and move on toward the wheelhouse.","none")]),
 dict(location='North Fen Road', title='The Ghost in the Fen', combat=True, narrative=[
  "Dal kneels in the squelching peat, murmuring a sharp, silent rite of passage to settle the dead crawler's spirit. But as the prayer leaves his lips, the marsh water around the carcass turns pitch-black and freezing, bubbling with an unnatural frost that creeps up his gauntlet.",
  "Instead of laying the entity to rest, the flawed incantation draws a vicious, bitter echo from the fen bed. Crystal yowls sharply, his golden fur standing on end as a second, larger disturbance erupts in the black mire only two paces away—another blind crawler, driven into a frenzy by the botched ritual, snapping its segmented jaws directly toward Dal's shin."],
  choices=[("Brute","One Handed",8,"Brace your stance in the suctioning muck and thrust your blade straight into the new crawler's blind maw.","attack"),
           ("Thief","Acrobatics",13,"Leap back onto the hard dyke before its jaws close.","attack_gap"),
           ("Magician","Destruction",15,"Hurl a burst of force into the frozen water around it.","attack"),
           ("No Roll","No Roll",0,"Shout for Crystal and run for the road.","none")]),
 dict(location='North Fen Road', title='Belly of the Fen', combat=False, narrative=[
  "Dal doesn't flinch as the second bog-crawler bursts from the roiling muck, its blind maw snapping wide with rows of needle-teeth. Planted deep in the suctioning peat, he drives his heirloom blade forward with brutal precision, burying the steel straight through the beast's gaping mouth and deep into its cranial node.",
  "The creature thrashes violently, black ichor boiling into the freezing marsh water before going completely limp. Crystal lets out a low, satisfied purr, shaking a stray drop of foul water from his white-and-golden paw with supreme irritation."],
  choices=[("Sacred","Spirits",15,"Inspect the unnatural frost left by the botched ritual to glean what disturbed the fen spirits here.","none"),
           ("Thief","Search",10,"Search both carcasses for anything of value.","none"),
           ("Silver","Speech",12,"Ask Crystal, half in jest, what he makes of all this.","none"),
           ("No Roll","No Roll",0,"Press on toward the drowned wheelhouse.","none")]),
 dict(location='North Fen Road', title='Frost on the Fen', combat=False, narrative=[
  "Dal presses his gauntleted hand into the bubbling black slush where the frost still clings to the reeds, closing his eyes to attune his senses to the residual static of the fen. Crystal watches from a dry tussock, his tail flicking with aristocratic disdain as a thin rime of dark ice coats the nearby stalks. Through the veil of the spirit-realm, Dal feels a cold, pulsing malice radiating from deeper within the wetlands, tied not to mere beasts but to an old, stagnant sorrow festering beneath the roots.",
  "The vision clarifies into a sharp, bitter ache of unburied bones and drowned malice, whispering of a forgotten cairn or sunken ruin somewhere further up the North Fen Road. It is clear these blind crawlers are merely scavengers driven mad by a much larger corruption bleeding into the water table from the north-east. Crystal lets out a low, warning meow, sensing the shift in the ambient air as the pale sunlight struggles to pierce the creeping mist.",
  "With the immediate threat neutralized and the nature of the frost understood, Dal stands up and shakes the freezing mire from his boots, ready to press on toward the drowned wheelhouse. The bounty on Frida Quenby still waits, but the taint in the marsh suggests human malice is far from the only peril haunting these sodden wastes. He checks his gear, his spirit sharpened by the successful communion, knowing every step deeper into the fen brings him closer to whatever source feeds this unnatural frost."],
  choices=[("No Roll","No Roll",0,"Follow the road north-east toward the drowned wheelhouse.","none"),
           ("Thief","Sneak",12,"Approach the wheelhouse off the road, through the reeds.","none"),
           ("Sacred","Holy Power",13,"Mark the frost with a ward so you can find this place again.","none"),
           ("Silver","Speech",10,"Head back to Crosshaven and ask Jasper about a sunken cairn.","none")]),
 dict(location='Crosshaven Outskirts', title='Fork', combat=False, narrative=[
  "Now, the massive iron-bound town gates of Crosshaven loom behind Dal, their spiked portcullis casting long shadows across the churned mud. The dry gravel quickly yields to a desolate dyke cutting through the vast expanse of the northern marshes. Pale sunlight struggles through rising vapor, gleaming weakly off stagnant pools choked with dead rushes.",
  "Beside Dal's boots, Crystal picks his way along the narrow spine of hard-packed earth. The great tomcat lifts each white paw with exaggerated distress, casting an outraged glance across the boundless, dreary swamp as if the landscape itself were an affront to good breeding. He gives a faint, pathetic shudder, staying glued to Dal's heels.",
  "Behind them, the smoke and sturdy timber walls of Crosshaven fade into the morning haze. Ahead, the road runs desolate toward the drowned wheelhouse."],
  choices=[("Thief","Search",12,"Step off the gravel into the spongy black peat to search the reedline.","none"),
           ("Brute","One Handed",10,"Draw your sword and probe the black peat ahead with the blade's flat.","none"),
           ("Sacred","Spirits",13,"Listen to the fen for anything that does not belong.","none"),
           ("No Roll","No Roll",0,"Keep to the dyke and walk on.","none")]),
]

MOCK = r"""
window.__q = []; window.__reqT = [];
window.fetchTurnStream = async (model, sys, user) => {
  window.__reqT.push(performance.now());
  const t = window.__q.shift();
  const body = 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(t) }] } }] }) + '\n\n';
  return { response: new Response(body), format: 'gemini' };
};
"""

MEASURE = r"""
(() => {
const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, [onclick], [role=button], [tabindex]:not([tabindex="-1"]), .mm-item, .choice-btn, summary, label[for]';
function onScreen(el) {
  const r = el.getBoundingClientRect();
  if (r.width < 3 || r.height < 3 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false; }
  // must be the top-most thing at one of 5 points
  const pts = [[.5,.5],[.15,.5],[.85,.5],[.5,.2],[.5,.8]];
  return pts.some(([a,b]) => { const x = Math.min(innerWidth-1, Math.max(0, r.left + r.width*a)), y = Math.min(innerHeight-1, Math.max(0, r.top + r.height*b)); const t = document.elementFromPoint(x, y); return t && (t === el || el.contains(t)); });
}
function label(el) {
  const t = (el.getAttribute('aria-label') || el.title || el.innerText || el.value || el.placeholder || '').replace(/\s+/g, ' ').trim();
  return (t || ('<' + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '>')).slice(0, 60);
}
window.__audit = {
  buttons() {
    const all = [...document.querySelectorAll(SEL)].filter(onScreen);
    const top = all.filter((el) => !all.some((o) => o !== el && o.contains(el)));
    return top.map((el) => ({ label: label(el), tag: el.tagName.toLowerCase() }));
  },
  styles() {
    const out = { buttons: {}, radii: {}, fonts: {}, sizes: {}, weights: {}, families: {} };
    const all = [...document.querySelectorAll(SEL)].filter(onScreen);
    all.filter((el) => !all.some((o) => o !== el && o.contains(el))).forEach((el) => {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      const bg = cs.backgroundImage !== 'none' ? 'gradient/image' : cs.backgroundColor;
      const sig = [cs.borderRadius, bg, cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor, cs.fontSize, cs.fontWeight, cs.textTransform].join(' | ');
      (out.buttons[sig] = out.buttons[sig] || { n: 0, ex: [] }).n++; if (out.buttons[sig].ex.length < 3) out.buttons[sig].ex.push(label(el));
    });
    document.querySelectorAll('body *').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.borderRadius && cs.borderRadius !== '0px' && onScreenLite(el)) out.radii[cs.borderRadius] = (out.radii[cs.borderRadius] || 0) + 1;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (own && onScreenLite(el)) {
        const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
        const k = fam + ' ' + cs.fontSize + ' ' + cs.fontWeight;
        out.fonts[k] = (out.fonts[k] || 0) + 1; out.sizes[cs.fontSize] = (out.sizes[cs.fontSize] || 0) + 1;
        out.weights[cs.fontWeight] = (out.weights[cs.fontWeight] || 0) + 1; out.families[fam] = (out.families[fam] || 0) + 1;
      }
    });
    return out;
  },
  density() {
    const C = 6, W = Math.ceil(innerWidth / C), H = Math.ceil(innerHeight / C), grid = new Uint8Array(W * H);
    let words = 0, numbers = 0, chars = 0, blocks = 0;
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const txt = n.textContent; if (!txt.trim()) continue;
      const el = n.parentElement; if (!el || !onScreenLite(el)) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      let vis = false;
      for (const r of rg.getClientRects()) {
        if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2, t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, cx)), Math.min(innerHeight - 1, Math.max(0, cy)));
        if (!t || !(t === el || el.contains(t) || t.contains(el))) continue;
        vis = true;
        for (let y = Math.max(0, Math.floor(r.top / C)); y < Math.min(H, Math.ceil(r.bottom / C)); y++) for (let x = Math.max(0, Math.floor(r.left / C)); x < Math.min(W, Math.ceil(r.right / C)); x++) grid[y * W + x] = 1;
      }
      if (vis) { const ws = txt.trim().split(/\s+/); words += ws.length; numbers += ws.filter((w) => /\d/.test(w)).length; chars += txt.trim().length; blocks++; }
    }
    let on = 0; for (const v of grid) on += v;
    return { textAreaPct: +(100 * on / grid.length).toFixed(1), words, numbers, chars, textNodes: blocks };
  },
  textColors() {
    const res = [];
    document.querySelectorAll('body *').forEach((el) => {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own.length || !onScreen(el)) return;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      const inSvg = !!el.closest('svg'); res.push({ label: own.map((n) => n.textContent.trim()).join(' ').replace(/\s+/g, ' ').slice(0, 50), x: r.left, y: r.top, w: r.width, h: r.height, color: inSvg ? cs.fill : cs.color, size: parseFloat(cs.fontSize), weight: +cs.fontWeight || 400 });
    });
    return res;
  },
  controls() {
    const all = [...document.querySelectorAll(SEL)].filter(onScreen);
    return all.filter((el) => !all.some((o) => o !== el && o.contains(el))).map((el) => { const r = el.getBoundingClientRect(); return { label: label(el), iconOnly: !(el.innerText || el.value || el.placeholder || '').trim(), x: r.left, y: r.top, w: r.width, h: r.height }; });
  },
  newestText() {
    const feed = document.getElementById('story-feed') || document.body;
    const entries = feed.querySelectorAll('.story-entry, .entry, article');
    const last = entries[entries.length - 1];
    const story = last ? (last.querySelector('.story-text, .narrative, .entry-body') || last).innerText : '';
    const choices = [...document.querySelectorAll('.choice-btn')].filter(onScreenLite).map((b) => b.innerText.replace(/\s+/g, ' ').trim());
    return { story, choices };
  },
};
function onScreenLite(el) {
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
  const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none';
}
})();
"""

def turn(d, i):
    return dict(location=d['location'], title=d['title'], discoveredPlaceName='', discoveredPlaceNote='', dayNumber=1, timeOfDay='Morning',
        weather='Cold marsh mist, weak sunlight', narrative=d['narrative'], hpDelta=0, xpDelta=2, currencyDelta=0, companionXpDelta=0,
        powerGain=dict(power='none', sourceTier='none', callout=''), conditions=[], combatActive=d['combat'], enemyName='Bog-Crawler' if d['combat'] else '',
        enemyType='wolf', enemyRank='common', threatDistance='In melee reach!' if d['combat'] else '', turnSummaryBullet=d['title'],
        questUpdateTitle='', questUpdateStatus='none', questUpdateDesc='', newItemName='', newItemDesc='', newItemHealPct=0, newItemEquipStat='',
        newItemAcBonus=0, newItemBonusSkill='', newItemBonusVal=0, codexDelta=[], merchantShopName='', merchantItems=[],
        choices=[dict(front=f, skill=s, dc=dc, text=t, combatAction=ca) for (f, s, dc, t, ca) in d['choices']])

WPM, DECIDE = 230, 6.0  # reading speed (words/min) and seconds to pick an option

def words(t): return len(re.findall(r"[\w'’-]+", t or ''))
def sentences(t): return [s for s in re.split(r'(?<=[.!?])\s+', (t or '').strip()) if words(s)]

R = dict(timeline=[], reading=[], styles={}, density={}, popups=[], waits=[], colors={}, shots=[])
with sync_playwright() as p:
    b = p.chromium.launch()
    for vp_name, vp in [('desktop', dict(width=1366, height=820)), ('mobile', dict(width=390, height=844))]:
        pg = b.new_page(viewport=vp)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: d.accept())
        pg.goto('http://127.0.0.1:%d/index.html' % PORT + ''); pg.wait_for_timeout(700)
        # first run: a returning player with a key (onboarding seen), default Dal campaign
        pg.evaluate("appState.onboardingSeen = true; appState.apiKey = 'test'; saveAppState();")
        pg.reload(); pg.wait_for_timeout(1200)
        pg.evaluate(MOCK); pg.evaluate(MEASURE)
        pg.evaluate("window.__q = " + json.dumps([turn(d, i) for i, d in enumerate(REAL)]))
        clock = [0.0]; tl = []; style_acc = {'buttons': {}, 'radii': {}, 'fonts': {}, 'sizes': {}, 'weights': {}, 'families': {}}
        def snap(state, shot=False):
            bt = pg.evaluate("__audit.buttons()")
            tl.append(dict(t=round(clock[0], 1), state=state, n=len(bt), buttons=[x['label'] for x in bt]))
            if vp_name == 'desktop':
                st = pg.evaluate("__audit.styles()")
                for k in ['radii', 'fonts', 'sizes', 'weights', 'families']:
                    for kk, v in st[k].items(): style_acc[k][kk] = style_acc[k].get(kk, 0) + v
                for sig, v in st['buttons'].items():
                    a = style_acc['buttons'].setdefault(sig, {'n': 0, 'ex': [], 'states': []}); a['n'] += v['n']
                    for e in v['ex']:
                        if e not in a['ex'] and len(a['ex']) < 4: a['ex'].append(e)
                    if state not in a['states'] and len(a['states']) < 3: a['states'].append(state)
            if shot:
                path = f"{shots}/{vp_name}_{len(R['shots'])}_{re.sub('[^a-z0-9]+', '_', state.lower())[:30]}.png"
                pg.screenshot(path=path); R['shots'].append(dict(vp=vp_name, state=state, path=path,
                    texts=pg.evaluate("__audit.textColors()") if vp_name == 'desktop' else [], controls=pg.evaluate("__audit.controls()") if vp_name == 'desktop' else [],
                    density=pg.evaluate("__audit.density()")))
        def read(state):
            nt = pg.evaluate("__audit.newestText()")
            st, ch = nt['story'], ' '.join(nt['choices'])
            w = words(st) + words(ch)
            R['reading'].append(dict(vp=vp_name, t=round(clock[0], 1), state=state, story_words=words(st), choice_words=words(ch), block=w,
                sentences=[words(s) for s in sentences(st) + nt['choices']], paragraphs=[words(x) for x in st.split('\n') if words(x)]))
            clock[0] += w / WPM * 60 + DECIDE
        def timed(js, state, wait_until, cap=15000):
            t0 = pg.evaluate("performance.now()")
            pg.evaluate(js)
            pg.wait_for_function(wait_until, timeout=cap)
            dt = (pg.evaluate("performance.now()") - t0) / 1000
            R['waits'].append(dict(vp=vp_name, t=round(clock[0], 1), what=state, seconds=round(dt, 2)))
            clock[0] += dt
            return dt
        def play(idx, state):
            n = pg.evaluate("__reqT.length")
            timed(f"selectChoice({idx})", state + ': roll + engine until the model is asked', f"__reqT.length > {n}")
            timed("0", state + ': reply shown', "!document.querySelector('.choice-btn[disabled]') && document.querySelectorAll('.choice-btn').length > 0")
            pg.wait_for_timeout(400)

        # minute 0: main menu, continue
        snap('Main menu', True); clock[0] += 4
        timed("document.querySelector('#main-menu [data-id=\"continue\"]').click()", 'Main menu → Continue', "!document.querySelector('#main-menu.open')")
        snap('Story (opening)', True); read('Opening scene')
        play(0, 'Turn 1'); snap('Story after turn 1', True); read('Turn 1')
        play(0, 'Turn 2 (fight starts)'); snap('Fight: duel board', True); read('Turn 2')
        play(0, 'Turn 3'); snap('Fight continues', True); read('Turn 3')
        # look around
        pg.evaluate("switchTab('hero')"); pg.wait_for_timeout(300); snap('Hero tab', True); clock[0] += 20
        pg.evaluate("switchTab('story')"); pg.wait_for_timeout(200)
        play(0, 'Turn 4'); snap('Story after turn 4', True); read('Turn 4')
        pg.evaluate("switchTab('journal')"); pg.wait_for_timeout(500); snap('Journal / Atlas', True); clock[0] += 25
        pg.evaluate("switchTab('gear')"); pg.wait_for_timeout(300); snap('Gear tab', True); clock[0] += 15
        pg.evaluate("switchTab('story')"); pg.wait_for_timeout(200)
        play(0, 'Turn 5'); snap('Story after turn 5', True); read('Turn 5')
        pg.evaluate("switchTab('settings')"); pg.wait_for_timeout(300); snap('Settings tab', True); clock[0] += 30
        timed("openWorldsModal()", 'Open main menu from header', "!!document.querySelector('#main-menu.open')")
        pg.wait_for_timeout(1000); snap('Main menu (from game)'); clock[0] += 5
        timed("DalsMenu.openSheet(false)", 'Chronicles sheet', "document.getElementById('worlds-modal').classList.contains('open')")
        pg.wait_for_timeout(800); snap('Chronicles sheet', True); clock[0] += 20
        pg.evaluate("DalsMenu.back(); DalsMenu.close(); switchTab('story')"); pg.wait_for_timeout(300)
        snap('Back in story', True)
        play(0, 'Turn 6'); snap('Story after turn 6', True); read('Turn 6')
        R['timeline'].append(dict(vp=vp_name, steps=tl, end=round(clock[0], 1), errors=errs))
        if vp_name == 'desktop':
            R['styles'] = style_acc
            # ---- popups & transitions -----------------------------------------
            pops = [
              ('Main menu (open)', "openWorldsModal()", "#main-menu", "DalsMenu.close()"),
              ('Chronicles sheet', "DalsMenu.openSheet(false)", "#worlds-modal", "DalsMenu.back(); DalsMenu.close()"),
              ('OOC (ask the GM) modal', "openOocModal()", "#ooc-modal", "closeOocModal ? closeOocModal() : document.getElementById('ooc-modal').classList.remove('open')"),
              ('Camp modal', "document.getElementById('camp-modal').classList.add('open')", "#camp-modal", "document.getElementById('camp-modal').classList.remove('open')"),
              ('Level-up modal', "document.getElementById('levelup-modal').classList.add('open')", "#levelup-modal", "document.getElementById('levelup-modal').classList.remove('open')"),
              ('Companion level-up modal', "document.getElementById('comp-levelup-modal').classList.add('open')", "#comp-levelup-modal", "document.getElementById('comp-levelup-modal').classList.remove('open')"),
              ('Death modal', "document.getElementById('death-modal').classList.add('open')", "#death-modal", "document.getElementById('death-modal').classList.remove('open')"),
              ('Onboarding modal', "document.getElementById('onboarding-modal').classList.add('open')", "#onboarding-modal", "document.getElementById('onboarding-modal').classList.remove('open')"),
              ('Toast message', "showToast('Audit toast')", "#toast, .toast", ""),
              ('Tab switch (story → hero)', "switchTab('hero')", "#tab-hero, [data-panel=hero], .tab-panel.active", "switchTab('story')"),
            ]
            for name, open_js, sel, close_js in pops:
                info = pg.evaluate("""async ([openJs, sel]) => {
                  const t0 = performance.now(); try { (0, eval)(openJs); } catch (e) { return { error: String(e) }; }
                  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                  const el = document.querySelector(sel);
                  const anims = document.getAnimations().filter((a) => a.effect && a.effect.target && (!el || el.contains(a.effect.target) || a.effect.target === el));
                  const list = anims.map((a) => { const tm = a.effect.getComputedTiming(); return { kind: a.constructor.name.replace('CSS', '').replace('Animation', '') || 'Animation', name: a.animationName || a.transitionProperty || '', ms: tm.duration === Infinity ? 'loop' : Math.round(tm.duration + (tm.delay || 0)), loop: tm.iterations === Infinity, target: (a.effect.target.id || a.effect.target.className || a.effect.target.tagName || '').toString().slice(0, 30) }; });
                  const finite = anims.filter((a) => a.effect.getComputedTiming().iterations !== Infinity);
                  let blocked = null;
                  if (el) { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); blocked = cs.pointerEvents !== 'none' && r.width > innerWidth * 0.9 && r.height > innerHeight * 0.9; }
                  await Promise.race([Promise.all(finite.map((a) => a.finished.catch(() => 0))), new Promise((r) => setTimeout(r, 4000))]);
                  const cs = el ? getComputedStyle(el) : null;
                  return { settleMs: Math.round(performance.now() - t0), anims: list, coversScreen: blocked, transition: cs ? (cs.transitionDuration + ' ' + cs.transitionProperty).slice(0, 80) : '', animation: cs ? cs.animationName + ' ' + cs.animationDuration : '' };
                }""", [open_js, sel])
                info['name'] = name; R['popups'].append(info)
                if close_js:
                    try: pg.evaluate(close_js)
                    except Exception: pass
                pg.wait_for_timeout(500)
            # dice: a roll on its own
            pg.evaluate("window.__q.push(" + json.dumps(turn(REAL[0], 0)) + ")")
            dt = pg.evaluate("""async () => { const t0 = performance.now(); const n = __reqT.length; selectChoice(1);
              let covered = null; await new Promise((r) => setTimeout(r, 300)); const m = document.getElementById('dice-modal'); if (m) { const r = m.getBoundingClientRect(); covered = getComputedStyle(m).display !== 'none' && r.width > innerWidth * .9; }
              while (__reqT.length === n && performance.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 50));
              return { ms: Math.round(performance.now() - t0), covered }; }""")
            R['popups'].append(dict(name='Dice roll (3D d20)', settleMs=dt['ms'], anims=[], coversScreen=dt['covered'], transition='', animation='scripted canvas animation'))
        pg.close()
    b.close()
srv.shutdown()

# ---- colour analysis on the desktop screenshots ----------------------------------
def lum(c):
    def ch(v):
        v /= 255; return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])
def ratio(a, b):
    la, lb = lum(a), lum(b); hi, lo = max(la, lb), min(la, lb); return (hi + 0.05) / (lo + 0.05)
def parse_rgba(s):
    m = re.findall(r'[\d.]+', s or '')
    if len(m) < 3: return None
    return tuple(int(float(x)) for x in m[:3]) + ((float(m[3]),) if len(m) > 3 else (1.0,))
def blend(fg, bg):
    a = fg[3]; return tuple(int(fg[i] * a + bg[i] * (1 - a)) for i in range(3))
def colors4(img, box):
    x0, y0, x1, y1 = [int(v) for v in box]; x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(img.width, x1), min(img.height, y1)
    if x1 - x0 < 3 or y1 - y0 < 3: return []
    crop = img.crop((x0, y0, x1, y1)).quantize(colors=4, method=Image.Quantize.MEDIANCUT); pal = crop.getpalette()
    return [(n, tuple(pal[i * 3:i * 3 + 3])) for n, i in sorted(crop.getcolors(), reverse=True)]
def dominant(img, box):
    x0, y0, x1, y1 = [int(v) for v in box]; x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(img.width, x1), min(img.height, y1)
    if x1 - x0 < 2 or y1 - y0 < 2: return None
    crop = img.crop((x0, y0, x1, y1)).convert('RGB').quantize(colors=4, method=Image.Quantize.MEDIANCUT)
    pal = crop.getpalette(); counts = sorted(crop.getcolors(), reverse=True)
    i = counts[0][1]; return tuple(pal[i * 3:i * 3 + 3])
palette = {}; low_text = []; low_ctrl = []
for s in R['shots']:
    if s['vp'] != 'desktop': continue
    img = Image.open(s['path']).convert('RGB')
    q = img.resize((img.width // 4, img.height // 4)).quantize(colors=12, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette(); tot = q.width * q.height
    for cnt, i in q.getcolors():
        c = tuple(pal[i * 3:i * 3 + 3]); key = '#%02x%02x%02x' % tuple(v // 16 * 16 for v in c)
        palette[key] = palette.get(key, 0) + cnt / tot
    for t in s['texts']:
        bg = dominant(img, (t['x'], t['y'], t['x'] + t['w'], t['y'] + t['h']))
        if not bg: continue
        fg = parse_rgba(t['color'])
        if not fg or fg[3] < 0.05: continue  # invisible on purpose (e.g. menu hints shown on hover)
        fg = blend(fg, bg); r = ratio(fg, bg)
        large = t['size'] >= 24 or (t['size'] >= 18.66 and t['weight'] >= 700)
        need = 3.0 if large else 4.5
        if r < need: low_text.append(dict(state=s['state'], text=t['label'], fg='#%02x%02x%02x' % fg, bg='#%02x%02x%02x' % bg, ratio=round(r, 2), need=need, size=t['size']))
    for c in s['controls']:
        if not c.get('iconOnly'): continue
        cols = colors4(img, (c['x'], c['y'], c['x'] + c['w'], c['y'] + c['h']))
        if len(cols) < 2: continue
        bg = cols[0][1]; ink = max((col for _, col in cols[1:]), key=lambda col: ratio(col, bg)); r = ratio(ink, bg)
        if r < 3.0: low_ctrl.append(dict(state=s['state'], control=c['label'], bg='#%02x%02x%02x' % bg, ink='#%02x%02x%02x' % ink, ratio=round(r, 2)))
n_desk = len([s for s in R['shots'] if s['vp'] == 'desktop'])
R['colors'] = dict(palette=sorted(([k, round(100 * v / n_desk, 1), round(lum(tuple(int(k[i:i + 2], 16) for i in (1, 3, 5))), 3)] for k, v in palette.items()), key=lambda x: -x[1])[:16],
                   low_text=low_text, low_controls=low_ctrl)
for s in R['shots']: s.pop('texts', None); s.pop('controls', None)
json.dump(R, open(out_json, 'w'), indent=1)
print('ok', len(R['timeline']), 'runs;', len(R['reading']), 'reads;', len(R['popups']), 'popups;', len(low_text), 'low-contrast texts;', len(low_ctrl), 'low controls')
for t in R['timeline']: print(t['vp'], 'end', t['end'], 's', t['errors'][:3])
