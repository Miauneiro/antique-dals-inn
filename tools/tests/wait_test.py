"""Waiting and error states, with the provider mocked at window.fetch so the real net.js runs.
Page timers are faked (page.clock), so long waits take no real time.
Usage: python wait_test.py [case,case]   Exit code 1 on failure."""
import asyncio, functools, http.server, pathlib, sys, threading
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = 8331
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Srv(http.server.ThreadingHTTPServer): request_queue_size = 128

# __script is a queue of replies. {delay, status, error, offline, chunks:[[ms,text]], drop}
MOCK = r"""
(() => {
  const real = window.fetch.bind(window);
  window.__calls = []; window.__script = [];
  const turn = (over) => JSON.stringify(Object.assign({ location: 'ROAD', title: 'New Turn', narrative: ['Narrated once.'], hpDelta: 0, xpDelta: 1,
    combatActive: false, choices: [{front:'No Roll',skill:'No Roll',dc:0,text:'Walk on',combatAction:'none'},{front:'Thief',skill:'Acrobatics',dc:12,text:'Climb',combatAction:'none'}] }, over || {}));
  const world = JSON.stringify({ worldName:'Testland', worldLore:'L', startingLocation:'Inn', memoryLedger:'m', heroName:'Kaelen', archetype:'Sellsword', bio:'b', maxHp:22,
    currencyName:'Crowns', currency:5, ambitionTitle:'A', tracks:[], bruteSkills:{'One Handed':2}, thiefSkills:{}, magicianSkills:{}, silverSkills:{}, sacredSkills:{},
    equipped:[], spells:[], inventory:[], questTitle:'Q', questDesc:'D', openingLocation:'INN', openingTitle:'Open', openingNarrative:['Hello.'],
    choices:[{front:'No Roll',skill:'No Roll',dc:0,text:'Walk',combatAction:'none'}] });
  window.__turn = turn; window.__world = world;
  const sse = (t) => 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] }) + '\n\n';
  window.fetch = (url, opts = {}) => {
    url = String(url);
    if (!/generativelanguage|api\.openai|groq|openrouter/.test(url)) return real(url, opts);
    const stream = /stream/.test(url);
    const s = window.__script.shift() || {};
    window.__calls.push({ url: url.replace(/key=[^&]*/, ''), body: String(opts.body || '') });
    return new Promise((resolve, reject) => {
      const sig = opts.signal; let ctl = null;
      const abort = () => { const e = new DOMException('aborted', 'AbortError'); reject(e); try { ctl && ctl.error(e); } catch (x) {} };
      if (sig) { if (sig.aborted) return abort(); sig.addEventListener('abort', abort); }
      setTimeout(() => {
        if (s.offline) return reject(new TypeError('Failed to fetch'));
        if (s.status) return resolve(new Response(JSON.stringify({ error: { message: s.error } }), { status: s.status }));
        const text = s.text !== undefined ? s.text : (stream ? turn() : world);
        if (!stream) return resolve(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })));
        const enc = new TextEncoder();
        const chunks = s.chunks || [[0, text]];
        const body = new ReadableStream({ start(c) {
          ctl = c; let at = 0;
          chunks.forEach(([ms, t], i) => { at += ms; setTimeout(() => { try { c.enqueue(enc.encode(sse(t))); if (i === chunks.length - 1 && !s.hang) { if (s.drop) c.error(new TypeError('network error')); else c.close(); } } catch (x) {} }, at); });
        } });
        resolve(new Response(body));
      }, s.delay || 0);
    });
  };
})();
"""

SEE = r"""() => {
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && cs.visibility !== 'hidden'; };
  const q = (id) => document.getElementById(id);
  const txt = (id) => vis(q(id)) ? q(id).innerText.replace(/\s+/g, ' ').trim() : '';
  const c = getActiveCampaign();
  return { status: txt('wait-status'), pill: txt('wait-pill'), banner: txt('retry-banner'), create: txt('create-status'), ooc: txt('ooc-reply-box'),
    stream: txt('streaming-box'), toast: q('toast').classList.contains('show') ? q('toast').textContent : '',
    calls: __calls.length, entries: c.entries.length, round: c.round, pending: !!c.pendingTurn, name: c.hero.name, camps: appState.campaigns.length,
    createBtn: q('create-world-btn').disabled };
}"""

NOW = "window.__t = prepareAndExecuteTurn('Look around', 'No Roll', 'No Roll', 0, null); 0"

async def boot(browser, errs, name):
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, service_workers='block')
    await ctx.route('**/fonts.g*/**', lambda r: r.abort())
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
    pg.on('dialog', lambda d: d.accept())
    await pg.clock.install()
    await pg.add_init_script(MOCK)
    await pg.goto(f'http://127.0.0.1:{PORT}/index.html'); await pg.wait_for_timeout(300)
    await pg.evaluate("appState.onboardingSeen = true; appState.apiKey = 'test'; appState.provider = 'gemini'; appState.ttsOn = false; saveAppState()")
    await pg.wait_for_timeout(300)
    await enter(pg)
    return ctx, pg

async def enter(pg):
    await pg.reload(); await pg.wait_for_function('() => !!window.DalsReady'); await pg.evaluate('window.DalsReady'); await pg.wait_for_timeout(300)
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)

async def script(pg, *steps): await pg.evaluate('s => { __script = s; }', list(steps))
async def adv(pg, seconds):
    for _ in range(int(seconds)):
        await pg.clock.run_for(1000)
    await pg.wait_for_timeout(120)
see = lambda pg: pg.evaluate(SEE)

# ---- cases ------------------------------------------------------------------
def slow(secs):
    async def run(pg, chk):
        n = (await see(pg))['entries']
        await script(pg, {'delay': secs * 1000}); await pg.evaluate(NOW); await pg.wait_for_timeout(200)
        s = await see(pg); chk(s['status'], 'status shown at once')
        at = min(secs - 1, 58)
        await adv(pg, at); s = await see(pg)
        chk(f'{at} s' in s['status'] or f'{at + 1} s' in s['status'], f"elapsed time shown: {s['status']!r}")
        chk('Cancel' in s['status'], 'cancel offered')
        await adv(pg, secs - at + 2); s = await see(pg)
        if secs < 60:
            chk(s['entries'] == n + 1 and not s['pending'] and not s['status'], f"narrated once: {s['entries'] - n}, pending={s['pending']}")
        else:
            chk('No answer within' in s['banner'] and 'Retry' in s['banner'], f"timeout explained on screen: {s['banner']!r}")
            chk(s['pending'] and s['entries'] == n, 'turn kept')
    return run

async def first_byte(pg, chk):
    n = (await see(pg))['entries']
    t = await pg.evaluate('__turn()'); k = t.index('Narrated once.') + 6
    await script(pg, {'chunks': [[20000, t[:k]], [8000, t[k:]]]}); await pg.evaluate(NOW)
    await adv(pg, 18); chk('18 s' in (await see(pg))['status'] or '19 s' in (await see(pg))['status'], 'elapsed while waiting for first word')
    await adv(pg, 4); s = await see(pg); chk('Narrat' in s['stream'] and 'Writing' in s['status'], f"live text and writing status: {s['status']!r}")
    await adv(pg, 9); s = await see(pg); chk(s['entries'] == n + 1 and not s['pending'], 'finished once')

def fails(step, want, wait=2, extra=None):
    async def run(pg, chk):
        n = (await see(pg))['entries']
        await script(pg, *(step if isinstance(step, list) else [step])); await pg.evaluate(NOW); await adv(pg, wait)
        s = await see(pg)
        chk(want.lower() in s['banner'].lower(), f"plain message on screen: {s['banner']!r}")
        chk('Retry' in s['banner'] and 'Change' in s['banner'], 'Retry and Change action offered')
        chk(s['pending'] and s['entries'] == n, 'turn kept, nothing half applied')
        calls = s['calls']; await pg.evaluate('selectChoice(0); 0'); await adv(pg, 1)
        chk((await see(pg))['calls'] == calls, 'another choice cannot replace the unnarrated turn')
        await script(pg, {}); await pg.evaluate('retryPendingTurn(); 0'); await adv(pg, 2); s = await see(pg)
        chk(s['entries'] == n + 1 and not s['pending'] and not s['banner'], f"retry works: entries +{s['entries'] - n}")
    return run

async def chain400(pg, chk):
    n = (await see(pg))['entries']; bad = {'status': 400, 'error': 'Invalid argument: thinking'}
    await script(pg, bad, bad, bad, {}); await pg.evaluate(NOW); await adv(pg, 2); s = await see(pg)
    chk(s['calls'] == 4 and s['entries'] == n + 1 and not s['banner'], f"4th mode answers: calls={s['calls']}")

async def quota_switch(pg, chk):
    n = (await see(pg))['entries']
    await pg.evaluate("appState.model = 'gemini-3.8-flash'")
    await script(pg, {'status': 429, 'error': 'quota'}, {}); await pg.evaluate(NOW); await adv(pg, 2); s = await see(pg)
    chk(s['calls'] == 2 and s['entries'] == n + 1, f"switched to fast model and answered: calls={s['calls']}")

async def roll_kept(pg, chk):
    n = (await see(pg))['entries']
    await script(pg, {'offline': True}); await pg.evaluate("window.__t = prepareAndExecuteTurn('Climb the wall', 'Thief', 'Acrobatics', 12, 17); 0")
    await adv(pg, 8); await enter(pg)
    s = await see(pg); chk(s['pending'] and 'Retry' in s['banner'], f"after reload the failed turn is offered again: {s['banner']!r}")
    await script(pg, {}); await pg.evaluate('retryPendingTurn(); 0'); await adv(pg, 2); s = await see(pg)
    body = await pg.evaluate('__calls[0].body'); chk('d20 (17)' in body and s['entries'] == n + 1, 'same d20 roll sent after reload')

async def double_tap(pg, chk):
    n = (await see(pg))['entries']
    await script(pg, {'delay': 3000}, {}, {}, {})
    await pg.evaluate("selectChoice(0); selectChoice(0); 0"); await adv(pg, 6)
    await pg.evaluate("renderAll(); selectChoice(0); 0"); await adv(pg, 1)
    first = await see(pg)
    await script(pg, {'delay': 3000}); await pg.evaluate(NOW); await pg.wait_for_timeout(100)
    calls = (await see(pg))['calls']
    await pg.evaluate("renderAll(); selectChoice(0); prepareAndExecuteTurn('x','No Roll','No Roll',0,null); retryPendingTurn(); 0")
    await adv(pg, 5); s = await see(pg)
    chk(s['calls'] == calls, f"no second request while waiting: {s['calls']} vs {calls}")
    chk(s['entries'] == first['entries'] + 1, f"one story entry per action: +{s['entries'] - first['entries']}")

async def tab_switch(pg, chk):
    n = (await see(pg))['entries']
    await script(pg, {'delay': 8000}); await pg.evaluate(NOW); await pg.evaluate("switchTab('hero')"); await adv(pg, 3)
    s = await see(pg); chk('s' in s['pill'] and 'writing' in s['pill'].lower(), f"other tabs show the wait: {s['pill']!r}")
    await pg.click('#wait-pill'); s = await see(pg); chk(s['status'], 'pill goes back to the story')
    await adv(pg, 7); s = await see(pg); chk(s['entries'] == n + 1 and not s['pill'], 'finished once')

async def reload_waiting(pg, chk):
    n = (await see(pg))['entries']
    await script(pg, {'delay': 30000}); await pg.evaluate(NOW); await adv(pg, 2); await enter(pg)
    s = await see(pg); chk(s['pending'] and 'Retry' in s['banner'] and s['entries'] == n, f"turn offered after reload: {s['banner']!r}")
    await script(pg, {}); await pg.evaluate('retryPendingTurn(); 0'); await adv(pg, 2); chk((await see(pg))['entries'] == n + 1, 'retry after reload')

async def cancel_and_change(pg, chk):
    n = (await see(pg))['entries']
    await script(pg, {'delay': 30000}); await pg.evaluate(NOW); await adv(pg, 2)
    if not (await see(pg))['status']: return chk(False, 'no cancel button')
    await pg.click('#wait-cancel'); await pg.wait_for_timeout(150); s = await see(pg)
    chk('cancel' in s['banner'].lower() and s['pending'], f"cancel keeps the turn: {s['banner']!r}")
    await adv(pg, 32); chk((await see(pg))['entries'] == n, 'late reply ignored')
    await pg.click('#retry-drop'); s = await see(pg); chk(not s['pending'] and not s['banner'], 'change action unlocks choices')
    await script(pg, {}); await pg.evaluate(NOW); await adv(pg, 2); chk((await see(pg))['entries'] == n + 1, 'new action works')

async def rewind_waiting(pg, chk):
    await script(pg, {}); await pg.evaluate(NOW); await adv(pg, 2); n = (await see(pg))['entries']
    await script(pg, {'delay': 5000}); await pg.evaluate(NOW); await adv(pg, 1); await pg.evaluate('rewindTurn()'); await adv(pg, 8)
    s = await see(pg); chk(s['entries'] < n + 1 and not s['pending'] and not s['status'], f"rewind stops the request: {s['entries']} vs {n}")

async def open_create(pg):
    await pg.evaluate("openWorldsModalCore()"); await pg.fill('#new-char-name', 'Kaelen')
    await pg.evaluate("document.getElementById('create-world-btn').scrollIntoView({block:'center'})")

async def create_slow(pg, chk):
    n = (await see(pg))['camps']; await open_create(pg)
    await script(pg, {'delay': 15000}, {}); await pg.evaluate('generateNewCampaign(); generateNewCampaign(); 0'); await adv(pg, 14); s = await see(pg)
    chk('14 s' in s['create'] or '15 s' in s['create'], f"elapsed shown: {s['create']!r}"); chk(s['calls'] == 1, f"one request: {s['calls']}")
    await adv(pg, 3); s = await see(pg); chk(s['camps'] == n + 1 and s['name'] == 'Kaelen' and not s['createBtn'], 'created once')

async def create_fail(pg, chk):
    n = (await see(pg))['camps']; await open_create(pg)
    await script(pg, {'status': 400, 'error': 'API key not valid. Please pass a valid API key.'}); await pg.evaluate('generateNewCampaign(); 0')
    await adv(pg, 6); s = await see(pg)
    chk('key' in s['create'].lower() and not s['createBtn'], f"error stays on screen: {s['create']!r}")
    chk(await pg.evaluate("(() => { const el = document.getElementById('create-status'); if (!el) return false; const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + 5, r.top + r.height / 2)); })()"), 'error not scrolled out of the dialog')
    await script(pg, {'delay': 30000}); await pg.evaluate('generateNewCampaign(); 0'); await adv(pg, 2)
    if not await pg.locator('#create-cancel').is_visible(): return chk(False, 'no cancel button')
    await pg.click('#create-cancel'); await adv(pg, 32); s = await see(pg); chk(s['camps'] == n and not s['createBtn'], 'cancel creates nothing')

async def create_reload(pg, chk):
    await open_create(pg); await script(pg, {'delay': 30000}); await pg.evaluate('generateNewCampaign(); 0'); await adv(pg, 2); await enter(pg)
    await pg.evaluate("openWorldsModalCore()")
    chk(await pg.input_value('#new-char-name') == 'Kaelen', 'typed hero kept after reload')

async def ooc(pg, chk):
    await pg.evaluate("openOocModal()"); await pg.fill('#ooc-input', 'why?')
    await script(pg, {'delay': 10000, 'offline': True}); await pg.evaluate('submitOocQuery(); submitOocQuery(); 0'); await adv(pg, 8)
    t = (await pg.inner_text('#ooc-send-btn')).lower(); chk('8 s' in t or '9 s' in t, f'elapsed on button: {t!r}')
    await adv(pg, 4); s = await see(pg); chk('connection' in s['ooc'].lower() and s['calls'] == 1, f"error stays on screen: {s['ooc']!r}")

CASES = {
  'slow_3s': slow(3), 'slow_15s': slow(15), 'slow_60s_timeout': slow(61), 'slow_first_byte': first_byte,
  'stream_stall': fails({'hang': True, 'chunks': [[0, '{"narr']]}, 'stopped responding', 47),
  'stream_drop': fails({'drop': True, 'chunks': [[0, '{"narr']]}, 'No connection'),
  'offline': fails({'offline': True}, 'No connection', 8),
  'bad_key': fails({'status': 400, 'error': 'API key not valid. Please pass a valid API key.'}, 'API key was refused'),
  'quota_out': fails([{'status': 429, 'error': 'Resource has been exhausted (quota).'}] * 2, 'quota', 2),
  'quota_switch': quota_switch,
  'broken_reply': fails({'text': 'sorry, no'}, 'broken'), 'empty_reply': fails({'text': ''}, 'broken'),
  'chain_400': chain400, 'roll_kept_reload': roll_kept, 'double_tap': double_tap, 'tab_switch': tab_switch,
  'reload_waiting': reload_waiting, 'cancel_change': cancel_and_change, 'rewind_waiting': rewind_waiting,
  'create_slow_double': create_slow, 'create_error_cancel': create_fail, 'create_reload': create_reload, 'ooc_question': ooc,
}

async def main():
    srv = Srv(('127.0.0.1', PORT), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    names = sys.argv[1].split(',') if len(sys.argv) > 1 else list(CASES)
    errs, results = [], {}
    async with async_playwright() as p:
        b = await p.chromium.launch(); sem = asyncio.Semaphore(6)
        async def one(name):
            async with sem:
                bad = []
                chk = lambda ok, what: None if ok else bad.append(what)
                ctx = None
                try:
                    ctx, pg = await boot(b, errs, name)
                    await asyncio.wait_for(CASES[name](pg, chk), 90)
                except Exception as e: bad.append('crash: ' + str(e).split('\n')[0][:160])
                if ctx: await ctx.close()
                results[name] = bad
        await asyncio.gather(*(one(n) for n in names))
        await b.close()
    srv.shutdown()
    for n in names:
        print(('ok   ' if not results[n] else 'FAIL ') + n)
        for w in results[n]: print('       - ' + w)
    print('\n'.join(errs) or 'no page errors')
    print(f"{sum(not v for v in results.values())}/{len(names)} passed")
    sys.exit(1 if errs or any(results.values()) else 0)

if __name__ == '__main__': asyncio.run(main())
