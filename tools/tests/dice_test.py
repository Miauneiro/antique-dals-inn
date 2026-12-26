import os, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]  # the game folder
OUT = pathlib.Path(__file__).resolve().parent / 'out'; OUT.mkdir(exist_ok=True)
import sys
from playwright.sync_api import sync_playwright
root=str(ROOT)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':900,'height':700}); errs=[]
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+root+'/index.html'); pg.wait_for_timeout(600)
    pg.evaluate("appState.onboardingSeen=true; document.getElementById('onboarding-modal').classList.remove('open'); DalsMenu.close()")
    print(pg.evaluate("(()=>{const n=DalsDice.faces.map(f=>f.num).sort((a,b)=>a-b);return n.join(',')})()"))
    for nat in (20,7):
        pg.evaluate(f"void (window.__r=runDiceAnimation('Acrobatics',3,12,{nat}))")
        for i,t in enumerate((250,600,1700)):
            pg.wait_for_timeout(t if i==0 else t-(250 if i==1 else 600))
            pg.screenshot(path=str(OUT / f'dice_{nat}_{i}.png'), clip={'x':300,'y':170,'width':300,'height':360})
        pg.wait_for_timeout(1500)
    print(errs[:4])
