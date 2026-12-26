"""Pictures for README.md, taken from the real game with a scripted narrator (no key needed). Under a minute.
Usage: python tools/readme/capture.py [port] [name,name]   writes docs/readme/*.webp"""
import sys, re, io, base64, asyncio, threading, http.server, functools, pathlib
from PIL import Image
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / 'docs/readme'; OUT.mkdir(parents=True, exist_ok=True)
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8391
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
want = lambda name: not ONLY or name in ONLY
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Srv(http.server.ThreadingHTTPServer): request_queue_size = 128
srv = Srv(('127.0.0.1', PORT), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = re.search(r'MOCK = r"""(.*?)"""', (ROOT / 'tools/tests/e2e.py').read_text(encoding='utf-8'), re.S).group(1).replace('const choice', 'var choice').replace('hpDelta: -10', 'hpDelta: 0')
# the scripted narrator writes a few characters at a time, like a real model
STREAM = r"""window.fetchTurnStream = async () => { const enc = new TextEncoder(), text = JSON.stringify(window.__next); let i = 0;
  return { format: 'gemini', response: new Response(new ReadableStream({ async pull(c) { if (i >= text.length) return c.close(); if (!i) await new Promise(r => setTimeout(r, 900));
    const part = text.slice(i, i += 22); c.enqueue(enc.encode('data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: part }] } }] }) + '\n\n')); await new Promise(r => setTimeout(r, 45)); } })) }; };
window.seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;"""
FIGHT = """window.__next = __turn({ location: 'DEEP FOREST', discoveredPlaceName: 'Deep Forest', combatActive: true, enemyType: 'bandit', enemyRank: 'common', enemyName: 'Red Marten', threatDistance: '5 paces, closing', title: 'The Toll', timeOfDay: 'Dusk',
 narrative: ['A man in a rust-red hood steps out from behind the oak, sword already drawn. "Road toll," he says. "Everything you have."', 'Crystal flattens his ears. There is nobody else on the road.'],
 choices: [choice('Step in and cut at his sword arm.', 'attack'), choice('Slip behind the oak and come at him from the side.', 'none', 'Thief', 'Stealth', 13), choice('Tell him who you are, and that he should leave.', 'none', 'Silver', 'Intimidation', 12)] }); selectChoice(0); 0"""
ROUND = """(() => { const c = getActiveCampaign(); let s = 1e9, ok = false; for (; !ok && s < 1e9 + 4e8; s += 1e5) { const k = JSON.parse(JSON.stringify(c)); const r = DalsEngine.bridge.resolveRound(k, 'attack', seeded(s)); if (r.playerAttack.hit && r.playerAttack.damage >= 6 && r.enemyAttack && !r.enemyAttack.hit && k.combat.active) { ok = true; break; } }
  if (!ok) throw new Error('no seed gives the round this picture needs');
  window.__next = __turn({ location: 'DEEP FOREST', combatActive: true, enemyType: 'bandit', enemyName: 'Red Marten', title: 'First Blood', threatDistance: 'In melee reach', timeOfDay: 'Dusk', narrative: ['You step inside his guard and the longsword bites. He reels back against the oak, one hand clamped to the wound.', 'His answering swing is wild and passes over your shoulder. "Who are you?" he spits.'],
    choices: [choice('Press him before he finds his footing.', 'attack'), choice('Kick his sword into the ditch.', 'none', 'Thief', 'Acrobatics', 12), choice('Offer him his life for a name.', 'none', 'Silver', 'Persuasion', 11)] });
  const B = DalsEngine.bridge, real = B.resolveRound; B.resolveRound = (k, a) => real(k, a, seeded(s)); selectChoice(c.choices.findIndex(x => x.combatAction === 'attack')); return s; })()"""
PLACES = [('The Harbour Docks', 'Midday', 'Gulls fight over the morning catch. A ship with no flag is taking on water barrels in a hurry.'),
  ('Castle Keep', 'Afternoon', 'The throne is empty and swept clean. Someone still lights the candles every day.'),
  ('Mountain Pass', 'Dawn', 'The rope bridge creaks under fresh snow. There is one set of tracks, and it only goes one way.'),
  ('Ancient Ruins', 'Midday', 'Ivy has pulled half the arch down. The letters on the other half have been cleaned with a knife.'),
  ('The Common Room Tavern', 'Night', 'Rain on the shutters, stew on the fire. The only free chair is across from a man who has been waiting for you.'),
  ('Deep Forest Glade', 'Morning', 'Light comes down in columns between the trunks. Something large has slept here, and not long ago.')]
async def page(b, w, h, scale=1, enter=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale, service_workers='block'); pg = await ctx.new_page()
    pg.on('pageerror', lambda e: sys.exit(f'page error: {e}'))
    await pg.goto(f'http://127.0.0.1:{PORT}/index.html'); await pg.wait_for_function('window.DalsNet && window.DalsMenu')
    await pg.evaluate("appState.onboardingSeen=true; appState.apiKey='k'; saveAppState()"); await pg.wait_for_timeout(300); await pg.reload(); await pg.wait_for_timeout(1600)
    if enter: await pg.evaluate(MOCK); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1500)
    return pg
async def still(pg, name, width=None):
    im = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')
    if width and im.width > width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(OUT / f'{name}.webp', quality=84, method=6); return im
def animate(frames, name, quality):
    ims, ms = zip(*frames); ims[0].save(OUT / f'{name}.webp', save_all=True, append_images=ims[1:], duration=list(ms), loop=0, quality=quality, method=4)
async def menu(b): await still(await page(b, 1280, 640, 1.5, False), 'menu', 1600)
async def phone(b, name, js, wait=1200):
    pg = await page(b, 390, 844, 2)
    if js: await pg.evaluate(js); await pg.wait_for_timeout(wait)
    await still(pg, name, 640)
async def places(b):
    pg = await page(b, 1100, 700); shots = []
    for name, tod, text in PLACES:
        await pg.evaluate("([n, t, x]) => { window.__next = __turn({ location: n, discoveredPlaceName: n, title: n, timeOfDay: t, narrative: [x], choices: [choice('Look around.', 'none', 'No Roll', 'No Roll', 0), choice('Search for tracks.', 'none', 'Thief', 'Stealth', 11)] }); selectChoice(getActiveCampaign().choices.findIndex(c => c.front === 'No Roll')); }", [name, tod, text])
        await pg.wait_for_timeout(3200); shots.append(Image.open(io.BytesIO(await pg.screenshot())).convert('RGB').crop((340, 62, 1100, 590)))   # the story column only
    frames = [(a, 2300) for a in shots]   # clean cuts: fading two pages of text into each other is unreadable
    animate(frames, 'places', 80)
async def fight(b):
    pg = await page(b, 390, 844); await pg.evaluate(FIGHT); await pg.wait_for_timeout(2600); await pg.evaluate(STREAM + '0')
    cdp = await pg.context.new_cdp_session(pg); raw = []
    def on(e): raw.append((e['metadata']['timestamp'], e['data'])); asyncio.ensure_future(cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']}))
    cdp.on('Page.screencastFrame', on); await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'everyNthFrame': 1})
    await pg.wait_for_timeout(1300); await pg.evaluate(ROUND); await pg.wait_for_function("!getActiveCampaign().pendingTurn && !document.body.classList.contains('turn-locked')", timeout=20000); await pg.wait_for_timeout(2600)
    await cdp.send('Page.stopScreencast'); frames, last = [], None
    for t, d in raw:
        if last is None or t - last >= 0.079: frames.append([t, d]); last = t
    out = []
    for i, (t, d) in enumerate(frames):
        end = frames[i + 1][0] if i + 1 < len(frames) else t + 1.2
        out.append((Image.open(io.BytesIO(base64.b64decode(d))).convert('RGB').resize((360, 779), Image.LANCZOS), max(40, round((end - t) * 1000))))
    animate(out, 'fight', 62); print('fight frames', len(out), 'seconds', round(sum(m for _, m in out) / 1000, 1))
PHONE = {'story': '', 'hero': "switchTab('hero')", 'map': "switchTab('journal')", 'levelup': 'openLevelUpModal()',
         'camp': "getActiveCampaign().currentLocation = \"Old Greg's Tavern\"; openCampModal()"}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if want('fight'): await fight(b)   # alone: it records in real time
        jobs = {'menu': lambda: menu(b), 'places': lambda: places(b)}
        for n, js in PHONE.items(): jobs[n] = lambda n=n, js=js: phone(b, n, js)
        await asyncio.gather(*(job() for n, job in jobs.items() if want(n)))
        await b.close()
asyncio.run(main()); srv.shutdown()
for f in sorted(OUT.glob('*.webp')): print(f.name, f.stat().st_size // 1024, 'KB', Image.open(f).size)
