import os, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]  # the game folder
OUT = pathlib.Path(__file__).resolve().parent / 'out'; OUT.mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    pg.goto((ROOT / 'index.html').as_uri()); pg.wait_for_timeout(800)
    r=pg.evaluate("""async()=>{appState.apiKey='k'; window.__u=[]; window.fetchTurnStream=async(m,s,u)=>{__u.push(u); return {response:new Response(''),format:'gemini'}};
      const c=getActiveCampaign(); const before=[c.worldClock.day,c.worldClock.hour]; const to=c.locations.find(l=>l.name!==c.currentLocation);
      quickTravelTo(to.name); await new Promise(r=>setTimeout(r,2500));
      return {to:to.name, before, after:[c.worldClock.day,c.worldClock.hour], engine:(__u[0]||'').includes('[ENGINE: the journey'), retry:document.getElementById('retry-msg')?.textContent}}""")
    print(r, errs[:3])
