"""Screenshots of every screen (desktop, 390x844, 360x640), with the AI mocked. About 40 s.
Usage: python tools/audit/shots.py <out_dir> [port] [phone|small|desktop|both|all] [screen,screen]
Use a different port for each run at the same time. Exit code 1 on any browser error."""
import sys, re, asyncio, threading, http.server, functools, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Srv(http.server.ThreadingHTTPServer): request_queue_size = 128
def serve(port):
    srv = Srv(('127.0.0.1', port), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv
MOCK = re.search(r'MOCK = r"""(.*?)"""', (ROOT / 'tools/tests/e2e.py').read_text(encoding='utf-8'), re.S).group(1).replace('const choice', 'var choice')
FIGHT = """window.__next = __turn({ combatActive: true, enemyType: 'knight', enemyName: 'Ser Aldric', threatDistance: 'In melee reach!', title: 'Steel at the Ford',
 narrative: ['Rain hammers the ford as Ser Aldric lowers his visor and steps into the shallows, blade levelled at your throat.', 'Behind him the far bank is lost in mist. There is no way round him, and he knows it.'],
 choices: [choice('Drive your blade at the gap below his helm.','attack'), choice('Give ground and let him tire in the current.','none','Thief','Acrobatics',13), choice('Call out his name and demand to know who sent him.','none','Silver','Speech',12), choice('Lower your sword.','none','No Roll','No Roll',0)] }); void selectChoice(0)"""
def place(loc, tod): return f"""window.__next = __turn({{ location: '{loc}', title: '{loc.title()}', timeOfDay: '{tod}', hpDelta: 0, narrative: ['You arrive as the light settles over the {loc.lower()}, and for a moment nothing moves at all.'] }}); void selectChoice(0)"""
def strike(setup, hero_attacks, foe_attacks):
    # forced dice: the engine draws hero attack, foe defence, then the rest; same order for the foe
    hero = '(n===1?.95:n===2?.05:R())' if hero_attacks else '(n===1?.02:n===2?.9:n===3?.95:n===4?.05:R())'
    slow = "(()=>{const f=window.fetchTurnStream; window.fetchTurnStream=async(...a)=>{await new Promise(r=>setTimeout(r,6000)); return f(...a)}})()"   # a real narrator is not instant
    return [FIGHT, 3000, slow, setup, f"(()=>{{const R=Math.random; let n=0; Math.random=()=>{{n++; return {hero}}}; void selectChoice(getActiveCampaign().choices.findIndex(c=>c.combatAction==='attack'))}})()", 'skip']
modal = lambda i: f"document.getElementById('{i}').classList.add('open')"
# each screen: a list of steps (javascript, a wait in ms, 'skip' for the dice, or 'wait:<selector>')
SCREENS = {
  'menu': None, 'story': [], 'fight': [FIGHT, 3000],
  'victory': strike("(()=>{const c=getActiveCampaign(); c.combat.enemyHealth.hp=1; c.combat.enemyHp=1; c.combat.enemy.armour='none'})()", True, False) + ['wait:.fx-banner', 400],
  'defeat': strike("(()=>{const c=getActiveCampaign(); c.hero.hp=1})()", False, True) + ['wait:.fx-banner.fx-defeat', 400],
  'hero': ["switchTab('hero')"], 'pack': ["switchTab('gear')"], 'journal': ["switchTab('journal')"], 'settings': ["switchTab('settings')"],
  'dice': ["(()=>{const st=window.setTimeout; window.setTimeout=(f,ms,...a)=>ms===1300?0:st(f,ms,...a)})()",   # hold the result
    "void DalsHooks.use('rollDice', null, 'One Handed', 3, 12, 20)", 'wait:#dice-modal[data-result]', 200],
  'levelup': ["openLevelUpModal()"], 'camp': ["openCampModal()"], 'death': ["triggerDeathSaveModal()"], 'worlds': ["DalsMenu.openSheet(true)"],
  'coast-day': [place('THE HARBOUR DOCKS', 'Noon'), 2500], 'tavern-night': [place('THE COMMON ROOM TAVERN', 'Night'), 2500], 'forest': [place('DEEP FOREST GLADE', 'Morning'), 2500],
  'mountain': [place('MOUNTAIN PASS', 'Dawn'), 2500], 'castle': [place('CASTLE KEEP', 'Dusk'), 2500], 'ruins': [place('ANCIENT RUINS', 'Noon'), 2500],
}
SIZES = {'phone': (390, 844), 'small': (360, 640), 'desktop': (1366, 820), 'wide': (1920, 1080)}
DESKTOPS = ('desktop', 'wide')
errs = []
async def open_game(b, port, size, tag, **kw):
    w, h = SIZES[size]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=size not in DESKTOPS, service_workers='block', **kw)
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'{tag}: {e}'))
    pg.on('console', lambda m: m.type == 'error' and errs.append(f'{tag}: {m.text}'))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(400)
    await pg.evaluate("appState.onboardingSeen=true; appState.apiKey='test'; saveAppState()"); await pg.wait_for_timeout(300)
    await pg.reload(); await pg.wait_for_timeout(800)
    return ctx, pg
async def play(pg, steps):
    await pg.evaluate(MOCK); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
    for s in steps:
        if isinstance(s, int): await pg.wait_for_timeout(s)
        elif s == 'skip':
            await pg.wait_for_selector('#dice-modal.open'); await pg.mouse.click(5, 5); await pg.wait_for_timeout(200); await pg.mouse.click(5, 5)
        elif s.startswith('wait:'): await pg.wait_for_selector(s[5:], timeout=8000)
        else: await pg.evaluate(s)
async def shot(b, port, sem, out, name, size):
    async with sem:
        ctx, pg = await open_game(b, port, size, f'{name}/{size}')
        try:
            if SCREENS[name] is not None:
                await play(pg, SCREENS[name]); await pg.wait_for_timeout(100 if name == 'dice' else 200 if name in ('victory', 'defeat') else 900)
            else: await pg.wait_for_timeout(1500)
            await pg.screenshot(path=str(out / f'{name}_{size}.png'))
            over = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            if over > 0: errs.append(f'{name}/{size}: page is {over}px too wide')
        except Exception as e: errs.append(f'{name}/{size}: {str(e)[:200]}')
        await ctx.close()
async def main():
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 8301
    which = sys.argv[3] if len(sys.argv) > 3 else 'all'
    sizes = list(SIZES) if which == 'all' else ['phone', 'desktop'] if which == 'both' else [which]
    names = sys.argv[4].split(',') if len(sys.argv) > 4 else list(SCREENS)
    srv = serve(port)
    async with async_playwright() as p:
        b = await p.chromium.launch(); sem = asyncio.Semaphore(6)
        await asyncio.gather(*(shot(b, port, sem, out, n, s) for n in names for s in sizes))
        await b.close()
    srv.shutdown()
    print('\n'.join(errs) or 'no browser errors'); sys.exit(bool(errs))
if __name__ == '__main__': asyncio.run(main())
