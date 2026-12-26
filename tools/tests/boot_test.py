import os, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]  # the game folder
OUT = pathlib.Path(__file__).resolve().parent / 'out'; OUT.mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1366,'height':820}); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto((ROOT / 'index.html').as_uri()); pg.wait_for_timeout(300)
    print('fresh:', pg.evaluate("({menu:!!document.querySelector('#main-menu.open'), onboarding:document.getElementById('onboarding-modal').classList.contains('open'), sheet:document.getElementById('worlds-modal').classList.contains('open')})"))
    pg.evaluate("appState.onboardingSeen=true; appState.apiKey='k'; saveAppState()"); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_timeout(150)
    print('reopen:', pg.evaluate("({menu:!!document.querySelector('#main-menu.open'), sheet:document.getElementById('worlds-modal').classList.contains('open'), onboarding:document.getElementById('onboarding-modal').classList.contains('open')})"))
    pg.screenshot(path=str(OUT / 'boot_menu.png'))
    pg.keyboard.press('Enter'); pg.wait_for_timeout(1200)
    print('after continue:', pg.evaluate("({menu:!!document.querySelector('#main-menu.open'), entries:document.querySelectorAll('#story-feed > *, .story-entry').length, tab:document.querySelector('.nav-btn.active')?.dataset.tab})"))
    print('errors', errs[:4])
