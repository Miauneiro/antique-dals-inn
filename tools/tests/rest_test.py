"""Make camp in the real app, AI mocked. Exits 1 on failure. Usage: python tools/tests/rest_test.py [port] [shots_dir]"""
import sys, re, asyncio, threading, http.server, functools, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8381
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Srv(http.server.ThreadingHTTPServer): request_queue_size = 128
srv = Srv(('127.0.0.1', PORT), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = re.search(r'MOCK = r"""(.*?)"""', (ROOT / 'tools/tests/e2e.py').read_text(encoding='utf-8'), re.S).group(1)
SETUP = """(place) => { const c = getActiveCampaign(); c.currentLocation = place; c.hero.hp = 5; c.hero.currency = 14; c.worldClock = { day: 3, hour: 21, timeOfDay: 'Night', weather: 'Clear' };
  c.hero.health = { injuries: [{ location: 'arms', severity: 'severe', treated: true }], status: 'active', dyingRounds: 0 }; window.__next = __turn({ dayNumber: 4, hpDelta: 0 }); renderAll(); }"""
STATE = """() => { const c = getActiveCampaign(); return { hp: c.hero.hp, max: c.hero.maxHp, coins: c.hero.currency, day: c.worldClock.day, wound: ((c.hero.health.injuries || [])[0] || {}).severity, fight: DalsEngine.bridge.inCombat(c), pending: !!c.pendingTurn, prompts: __prompts.length, last: (__prompts[__prompts.length - 1] || {}).user || '', shown: (c.entries[c.entries.length - 1].action || {}).text }; }"""
INN, WILD = "Old Greg's Tavern", 'North Fen Road'
bad = []
def check(case, ok, info=''):
    if not ok: bad.append(case)
    print(('ok   ' if ok else 'FAIL ') + case, '' if ok else info)
async def run(b, name, place, steps):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); pg = await ctx.new_page()
    pg.on('pageerror', lambda e: check(f'{name}: page error', False, str(e)))
    try:
        await pg.goto(f'http://127.0.0.1:{PORT}/index.html'); await pg.wait_for_timeout(500)
        await pg.evaluate("appState.onboardingSeen=true; appState.apiKey='k'; saveAppState()"); await pg.wait_for_timeout(200)
        await pg.reload(); await pg.wait_for_timeout(700); await pg.evaluate(MOCK); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700)
        await pg.evaluate(SETUP, place); await steps(pg)
    except Exception as e: check(f'{name}: finished', False, str(e)[:300])
    await ctx.close()
async def tap(pg, sel):
    await pg.evaluate("openCampModal()"); await pg.wait_for_timeout(500)
    if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(SHOTS / f"camp_{sel.strip('#.').replace('.', '_')}.png"))
    await pg.click(sel); await pg.wait_for_timeout(1500); return await pg.evaluate(STATE)
async def inn(pg):
    s = await tap(pg, '#rest-inn'); check('inn: full health, 2 coins, next day, wound eases', (s['hp'], s['coins'], s['day'], s['wound']) == (s['max'], 12, 4, 'moderate'), s)
    check('inn: one request, story shows the plain action', s['prompts'] == 1 and '[ENGINE' not in (s['shown'] or '') and 'already resolved' in s['last'], s)
    await pg.evaluate("rewindTurn()"); s = await pg.evaluate(STATE); check('inn: rewind gives the evening back', (s['hp'], s['coins'], s['day'], s['wound']) == (5, 14, 3, 'severe'), s)
async def wild(pg):
    await pg.evaluate("Math.random = () => 0.9"); await pg.evaluate("openCampModal()"); check('wild: no inn on the road', await pg.is_disabled('#rest-inn'), await pg.inner_text('#rest-inn-note'))
    s = await tap(pg, '.rest.wild'); check('wild: half the health, free, no fight', (s['hp'], s['coins'], s['day'], s['fight']) == (min(s['max'], 5 + -(-s['max'] // 2)), 14, 4, False), s)
async def ambush(pg):
    await pg.evaluate("Math.random = () => 0.1; window.__next = __turn({ dayNumber: 4, combatActive: false, hpDelta: -9 })"); s = await tap(pg, '.rest.wild')
    check('ambush: fight starts and the AI cannot cancel it or deal damage', s['fight'] and s['hp'] == min(s['max'], 5 + -(-s['max'] // 2)) and 'attacked at first light' in s['last'], s)
    await pg.evaluate("openCampModal()"); check('no resting in a fight', not await pg.evaluate("document.getElementById('camp-modal').classList.contains('open')"))
async def fails(pg):
    await pg.evaluate("window.__ok = fetchTurnStream; window.fetchTurnStream = async () => { throw new Error('Failed to fetch'); }; 0"); s = await tap(pg, '#rest-inn')
    check('AI fails: night kept, waiting for Retry', s['pending'] and s['hp'] == s['max'] and s['coins'] == 12, s)
    await pg.evaluate("window.fetchTurnStream = window.__ok; retryPendingTurn()"); await pg.wait_for_timeout(900); s = await pg.evaluate(STATE)
    check('AI fails: Retry narrates without charging twice', not s['pending'] and s['coins'] == 12 and s['day'] == 4, s)
async def drop(pg):
    await pg.evaluate("window.fetchTurnStream = async () => { throw new Error('Failed to fetch'); }; 0"); await tap(pg, '#rest-inn'); await pg.evaluate("retryPendingTurn()"); await pg.wait_for_timeout(500)
    await pg.evaluate("dropPendingTurn()"); s = await pg.evaluate(STATE); check('Change action undoes the night', (s['hp'], s['coins'], s['day'], s['pending']) == (5, 14, 3, False), s)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await asyncio.gather(*(run(b, n, pl, f) for n, pl, f in (('inn', INN, inn), ('wild', WILD, wild), ('ambush', WILD, ambush), ('fails', INN, fails), ('drop', INN, drop))))
        await b.close()
asyncio.run(main()); srv.shutdown(); print('all passed' if not bad else f'{len(bad)} failed'); sys.exit(bool(bad))
