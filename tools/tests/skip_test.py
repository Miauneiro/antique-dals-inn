import os, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]  # the game folder
OUT = pathlib.Path(__file__).resolve().parent / 'out'; OUT.mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto((ROOT / 'index.html').as_uri()); pg.wait_for_timeout(900)
    r=pg.evaluate("""async()=>{const out=[];
      for(let i=0;i<5;i++){const t0=performance.now(); const pr=runDiceAnimation('Sneak',3,12); 
        if(i===4){ await new Promise(r=>setTimeout(r,200)); document.dispatchEvent(new KeyboardEvent('keydown',{key:' '})); await new Promise(r=>setTimeout(r,100)); document.dispatchEvent(new KeyboardEvent('keydown',{key:' '})); }
        const res=await pr; out.push([i+1, Math.round(performance.now()-t0), res.total]);}
      return out}""")
    print(r, errs)
