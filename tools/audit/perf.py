"""Performance on a phone size with 4x CPU throttling. No AI calls.
Usage: python tools/audit/perf.py [game_folder] [runs]
Numbers are the median of the runs. Headless Chromium draws in software, so compare, do not quote as device numbers."""
import asyncio, functools, http.server, json, pathlib, statistics, sys, threading
from playwright.async_api import async_playwright

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2])
RUNS = int(sys.argv[2]) if len(sys.argv) > 2 else 3
PORT = 8335
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Srv(http.server.ThreadingHTTPServer): request_queue_size = 128

PROBE = """
window.__long = []; window.__raf = 0;
new PerformanceObserver((l) => l.getEntries().forEach((e) => __long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });
const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => r((t) => { __raf++; f(t); });
window.__frames = (ms, step) => new Promise((done) => { const d = []; let last = 0, t0 = 0;
  const tick = (t) => { if (!t0) t0 = t; if (last) d.push(t - last); last = t; if (step) step((t - t0) / ms); if (t - t0 < ms) r(tick); else done(d); }; r(tick); });
"""
# 200 entries of normal size, taken from the sample campaign
LONG = """() => { const c = getActiveCampaign(); const base = c.entries.filter((e) => !e.isOoc);
  c.entries = Array.from({ length: 200 }, (_, i) => Object.assign({}, base[i % base.length], { title: 'Turn ' + i })); c.round = 200; }"""
RENDER = """async () => { const t = []; for (let i = 0; i < 7; i++) { const a = performance.now(); renderAll(); document.body.offsetHeight;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); t.push(performance.now() - a); } t.sort((x, y) => x - y); return t[3]; }"""

def stats(d):
    d = sorted(d) or [0]
    return (round(statistics.median(d), 1), round(d[int(len(d) * .95)], 1), sum(x > 50 for x in d))

async def run(browser):
    out = {}
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, has_touch=True, is_mobile=True, service_workers='block')
    await ctx.route('**/fonts.g*/**', lambda r: r.abort())   # outside the game, and varies run to run
    pg = await ctx.new_page(); cdp = await ctx.new_cdp_session(pg)
    await cdp.send('Network.enable'); await cdp.send('Performance.enable')
    size = {'bytes': 0, 'n': 0}; urls = {}
    def fin(e): size['bytes'] += e.get('encodedDataLength', 0); size['n'] += 1
    cdp.on('Network.loadingFinished', fin)
    await pg.add_init_script(PROBE)
    url = f'http://127.0.0.1:{PORT}/index.html'
    await pg.goto(url); await pg.wait_for_timeout(300)
    await pg.evaluate("appState.onboardingSeen = true; appState.apiKey = 'test'; saveAppState()"); await pg.wait_for_timeout(300)
    await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    await cdp.send('Network.clearBrowserCache'); size.update(bytes=0, n=0)
    await pg.goto(url, wait_until='load')
    await pg.evaluate('window.DalsReady')
    out['load event ms'] = round(await pg.evaluate("performance.getEntriesByType('navigation')[0].loadEventEnd"))
    await pg.wait_for_timeout(1200)
    out['KB loaded at start'] = round(size['bytes'] / 1024); out['requests at start'] = size['n']
    lt = await pg.evaluate('__long'); out['long tasks at start (count / total ms / worst)'] = [len(lt), sum(lt), max(lt or [0])]

    async def idle(secs=1.5):
        m = lambda r: {x['name']: x['value'] for x in r['metrics']}
        a = m(await cdp.send('Performance.getMetrics')); await pg.evaluate('__raf = 0; __long.length = 0')
        await pg.wait_for_timeout(secs * 1000)
        b = m(await cdp.send('Performance.getMetrics'))
        return [round(100 * (b['TaskDuration'] - a['TaskDuration']) / secs), round(await pg.evaluate('__raf') / secs)]

    out['menu idle (main thread % / rAF per s)'] = await idle()
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
    out['story idle (main thread % / rAF per s)'] = await idle()
    out['scroll frames (median ms / p95 / over 50)'] = stats(await pg.evaluate(
        "__frames(1500, (p) => { const m = document.getElementById('main-scroll'); m.scrollTop = (m.scrollHeight - m.clientHeight) * Math.abs(1 - 2 * p); })"))
    await pg.evaluate("__long.length = 0; void DalsHooks.use('rollDice', null, 'One Handed', 3, 12, 17)")
    out['dice frames (median ms / p95 / over 50)'] = stats(await pg.evaluate('__frames(2200)'))
    out['long tasks during roll'] = len(await pg.evaluate('__long'))
    await pg.wait_for_timeout(900)
    out['renderAll short campaign ms'] = round(await pg.evaluate(RENDER))
    await pg.evaluate(LONG)
    out['renderAll 200 entries, first ms'] = round(await pg.evaluate("async () => { const a = performance.now(); renderAll(); document.body.offsetHeight; await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }"))
    out['renderAll 200 entries, again ms'] = round(await pg.evaluate(RENDER))
    await pg.evaluate("scrollToLatestStory()"); await pg.wait_for_timeout(900)
    out['200 entries: story idle (main thread % / rAF per s)'] = await idle()
    out['200 entries: scroll frames (median / p95 / over 50)'] = stats(await pg.evaluate(
        "__frames(1500, (p) => { const m = document.getElementById('main-scroll'); m.scrollTop = m.scrollHeight - m.clientHeight - 6000 * Math.abs(Math.sin(p * 3.14)); })"))
    await pg.evaluate("""Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange'))""")
    await pg.wait_for_timeout(500)
    out['hidden page (main thread % / rAF per s)'] = await idle()
    out['hidden page: CSS animations still running'] = await pg.evaluate("document.getAnimations().filter((a) => a.playState === 'running').length")
    await ctx.close()
    return out

def median(vals):
    if isinstance(vals[0], (list, tuple)): return [median([v[i] for v in vals]) for i in range(len(vals[0]))]
    m = statistics.median(vals); return round(m, 1) if isinstance(m, float) else m

async def main():
    srv = Srv(('127.0.0.1', PORT), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        runs = [await run(b) for _ in range(RUNS)]
        await b.close()
    srv.shutdown()
    for k in runs[0]: print(f'{k:55} {median([r[k] for r in runs])}')

if __name__ == '__main__': asyncio.run(main())
