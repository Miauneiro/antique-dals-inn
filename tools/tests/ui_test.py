"""Design checklist (guide.md items 1-5, 14, 15, 17). Exit 1 on any failure. Under a minute.
Usage: python tools/tests/ui_test.py [port]"""
import sys, asyncio, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'audit'))
import shots
from playwright.async_api import async_playwright
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8319
fails = []
def check(ok, msg):
    if not ok: fails.append(msg)
# visible controls with a hit area under 44x44 (a checkbox or a link inside prose is judged by its own box)
SMALL = """[...document.querySelectorAll('button,select,input,summary,[role=button],a.key-link')].filter(e=>{const r=e.getBoundingClientRect();
 return r.width>0 && getComputedStyle(e).visibility!=='hidden' && !e.closest('[inert]') && e.type!=='file' && (r.width<43.5||r.height<43.5)})
 .map(e=>`${e.tagName.toLowerCase()}#${e.id}.${[...e.classList].join('.')} "${(e.textContent||'').trim().slice(0,20)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`)"""
TINY = """(()=>{const out=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode,p=n.parentElement;
 if(!n.nodeValue.trim()||!p||p.closest('svg,script,style,option'))continue;const r=p.getBoundingClientRect();if(!r.width||!r.height||p.checkVisibility&&!p.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
 if(p.closest('.duel .vs'))continue;const s=parseFloat(getComputedStyle(p).fontSize);if(s<12.9)out.add(`${p.className||p.tagName} "${n.nodeValue.trim().slice(0,20)}" ${s}px`)}return [...out]})()"""
CHOICES = """(()=>{const nav=document.querySelector('nav').getBoundingClientRect();const limit=nav.top>innerHeight/2?nav.top:innerHeight;
 const box=document.body.classList.contains('in-fight')?document.getElementById('choices-dock'):document.getElementById('main-scroll');
 box.style.scrollBehavior='auto';
 return [...document.querySelectorAll('.choice-btn')].filter(b=>{box.scrollTop+=b.getBoundingClientRect().bottom-box.getBoundingClientRect().bottom;
  const r=b.getBoundingClientRect();return r.bottom>limit+1||r.top<0||r.right>innerWidth+1}).length})()"""
async def screen(b, sem, name, size):
    async with sem:
        ctx, pg = await shots.open_game(b, PORT, size, f'{name}/{size}')
        try:
            if shots.SCREENS[name] is not None: await shots.play(pg, shots.SCREENS[name])
            await pg.wait_for_timeout(1200)
            tag = f'{name}/{size}'
            over = await pg.evaluate("document.documentElement.scrollWidth - innerWidth"); check(over <= 0, f'{tag}: {over}px too wide')
            if size not in shots.DESKTOPS:
                for s in await pg.evaluate(SMALL): check(False, f'{tag}: under 44px: {s}')
                for s in await pg.evaluate(TINY): check(False, f'{tag}: under 13px: {s}')
            if name in ('story', 'fight'):
                if name == 'fight':
                    seen = await pg.evaluate("""(()=>{const b=document.querySelector('.choice-btn.is-attack'),r=b.getBoundingClientRect();
                      return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()""")
                    check(seen, f'{tag}: Attack is not visible on landing')
                    prose = await pg.evaluate("Math.round(document.getElementById('story-scroll').clientHeight)")
                    check(prose >= {'phone': 250, 'small': 160}.get(size, 100), f'{tag}: only {prose}px of prose')
                n = await pg.evaluate(CHOICES); check(n == 0, f'{tag}: {n} choices cannot be brought fully into view')
            if name == 'levelup':
                ok = await pg.evaluate("(()=>{const b=document.getElementById('lvlup-confirm'),r=b.getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=0&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()")
                check(ok, f'{tag}: Confirm cannot be tapped without scrolling')
            if size in shots.DESKTOPS:
                h = await pg.evaluate("document.querySelector('.rail-portrait').offsetHeight"); check(h == 0 or h >= 200 or name in ('menu', 'worlds', 'levelup', 'camp', 'death'), f'{tag}: rail portrait {h}px')
            if name == 'story' and size in shots.DESKTOPS:
                cpl = await pg.evaluate("""(()=>{const p=document.querySelector('.story-entry.live > p:last-of-type');const lines=Math.round(p.getBoundingClientRect().height/parseFloat(getComputedStyle(p).lineHeight));return Math.round(p.textContent.length/lines)})()""")
                check(62 <= cpl <= 77, f'{tag}: {cpl} characters a line')
        except Exception as e: check(False, f'{name}/{size}: {str(e)[:200]}')
        await ctx.close()
async def keyboard(b):
    ctx, pg = await shots.open_game(b, PORT, 'desktop', 'keyboard'); await shots.play(pg, [])
    for m in ('ooc-modal', 'camp-modal', 'worlds-modal'):
        await pg.evaluate(shots.modal(m)); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        check(not await pg.evaluate(f"document.getElementById('{m}').classList.contains('open')"), f'Escape does not close {m}')
    await pg.evaluate('document.activeElement.blur()'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("document.activeElement.classList.contains('choice-btn') && !document.body.classList.contains('turn-locked')"), 'Enter does not go to the first choice without spending a turn')
    await pg.evaluate('document.activeElement.blur(); window.__next=__turn({hpDelta:0,title:"By key"})'); await pg.keyboard.press('2')
    await pg.wait_for_function("document.body.classList.contains('turn-locked') || [...document.querySelectorAll('.scene-title')].pop().textContent==='By key'", timeout=3000)
    for _ in range(3):
        await pg.wait_for_timeout(300); await pg.mouse.click(5, 5)
    await pg.wait_for_function("!document.body.classList.contains('turn-locked')", timeout=8000)
    await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab')
    ring = await pg.evaluate("getComputedStyle(document.activeElement).outlineStyle"); check(ring == 'solid', f'no focus ring when tabbing ({ring})')
    await ctx.close()
async def reduced(b):
    ctx, pg = await shots.open_game(b, PORT, 'phone', 'reduced', reduced_motion='reduce'); await shots.play(pg, shots.SCREENS['victory'])
    moving = await pg.evaluate("document.getAnimations().filter(a=>a.playState==='running' && a.effect.getComputedTiming().duration>20).length")
    check(moving == 0, f'reduced motion: {moving} animations still running')
    check(await pg.evaluate("!!document.querySelector('.fx-banner-title')"), 'reduced motion: the outcome is not shown')
    await ctx.close()
# no height (landscape, or a small phone with the keyboard up): the narrator's words must still be on screen
SHOWN = """(()=>{const nav=document.querySelector('nav').getBoundingClientRect().top;const top=Math.max(document.querySelector('header').getBoundingClientRect().bottom,document.getElementById('duel-board').getBoundingClientRect().bottom);
 const r=document.getElementById('stream-body').getBoundingClientRect();return Math.round(Math.min(r.bottom,nav)-Math.max(r.top,top))})()"""
async def low(b, w, h, custom):
    tag = f'fight/{w}x{h}'; shots.SIZES[tag] = (w, h)
    ctx, pg = await shots.open_game(b, PORT, tag, tag)
    try:
        if custom: await pg.evaluate("appState.showCustomBar=true; saveAppState(); renderAll()")
        await shots.play(pg, shots.SCREENS['fight'])
        await pg.evaluate("window.fetchTurnStream=()=>new Promise(()=>{}); void selectChoice(1)")
        await pg.wait_for_selector('#dice-modal.open'); await pg.mouse.click(5, 5); await pg.wait_for_timeout(200); await pg.mouse.click(5, 5); await pg.wait_for_timeout(2500)
        seen = await pg.evaluate(SHOWN); check(seen >= 30, f'{tag}: {seen}px of the narrator visible while waiting')  # one whole line of the placeholder
    except Exception as e: check(False, f'{tag}: {str(e)[:200]}')
    finally: del shots.SIZES[tag]
    await ctx.close()
# after a fight the new turn is on screen at once, not after a roll through the old ones
async def landing(b):
    ctx, pg = await shots.open_game(b, PORT, 'phone', 'landing')
    await shots.play(pg, shots.SCREENS['fight'])
    await pg.evaluate("window.__next=__turn({hpDelta:0,title:'After',narrative:['It is over.']}); const c=getActiveCampaign(); c.combat=DalsEngine.bridge.emptyCombat(); void selectChoice(1)")
    await pg.wait_for_selector('#dice-modal.open'); await pg.mouse.click(5, 5); await pg.wait_for_timeout(200); await pg.mouse.click(5, 5)
    await pg.wait_for_function("[...document.querySelectorAll('.scene-title')].pop().textContent==='After'", polling='raf')
    off = await pg.evaluate("new Promise(r=>requestAnimationFrame(()=>setTimeout(()=>{const m=document.getElementById('main-scroll'),e=document.querySelector('.story-entry.live'),d=Math.round(e.getBoundingClientRect().top-m.getBoundingClientRect().top);r(m.scrollHeight-m.clientHeight-m.scrollTop<2?Math.min(d,0):d)},0)))")
    check(-4 <= off <= 120, f'after a fight the new turn starts {off}px from the top')
    await ctx.close()
async def main():
    srv = shots.serve(PORT)
    async with async_playwright() as p:
        b = await p.chromium.launch(); sem = asyncio.Semaphore(5)
        names = ['menu', 'story', 'fight', 'hero', 'pack', 'journal', 'settings', 'worlds', 'levelup', 'camp', 'death']
        await asyncio.gather(*(screen(b, sem, n, s) for n in names for s in shots.SIZES), keyboard(b), reduced(b), landing(b), low(b, 844, 390, False), low(b, 360, 360, True))
        await b.close()
    srv.shutdown()
    fails.extend(e for e in shots.errs if 'net::ERR_' not in e)   # the machine's network, not the page
    print('\n'.join(fails) or 'ui_test: all checks passed'); sys.exit(bool(fails))
asyncio.run(main())
