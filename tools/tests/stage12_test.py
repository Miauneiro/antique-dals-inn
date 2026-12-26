import os, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]  # the game folder
OUT = pathlib.Path(__file__).resolve().parent / 'out'; OUT.mkdir(exist_ok=True)
import json, threading, http.server, functools, socketserver
from playwright.sync_api import sync_playwright
root=str(ROOT)
H=functools.partial(http.server.SimpleHTTPRequestHandler, directory=root); H.log_message=lambda *a: None
socketserver.TCPServer.allow_reuse_address = True
srv=socketserver.TCPServer(('127.0.0.1',8141),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
calls=[]
def gem(route):
    b=json.loads(route.request.post_data); g=b['generationConfig']; calls.append(('schema' in str(g.keys()), g.get('thinkingConfig')))
    if 'responseSchema' in g: return route.fulfill(status=400,content_type='application/json',body=json.dumps({'error':{'message':'Request contains an invalid argument.'}}))
    reply='{"location":"Fen","title":"T","narrative":"Para one.\n\nPara two with a raw\nbreak","hpDelta":"-2","choices":[{"front":"brute","skill":"Athletics","dc":"12","text":"Go"}],"combatActive":true,"enemyType":"weird"'
    route.fulfill(status=200,content_type='text/event-stream',body='data: '+json.dumps({'candidates':[{'content':{'parts':[{'text':reply}]}}]})+'\n\n')
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(); pg=ctx.new_page(); pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.route('**/generativelanguage.googleapis.com/**',gem)
    # 1) stale v1-era DB copy, newer localStorage copy
    pg.goto('http://127.0.0.1:8141/index.html'); pg.wait_for_timeout(800)
    pg.evaluate("""async()=>{const s=JSON.parse(JSON.stringify(appState)); s.campaigns[0].hero.name='STALE'; delete s.savedAt;
      await new Promise(r=>{const q=indexedDB.open(IDB_NAME,2);q.onupgradeneeded=()=>{const d=q.result;for(const n of[IDB_STORE,'imageStore'])if(!d.objectStoreNames.contains(n))d.createObjectStore(n)};q.onsuccess=()=>{const t=q.result.transaction(IDB_STORE,'readwrite');t.objectStore(IDB_STORE).put(s,APP_STORAGE_KEY);t.oncomplete=()=>{q.result.close();r()}}});
      const l=JSON.parse(JSON.stringify(appState)); l.campaigns[0].hero.name='CURRENT'; l.savedAt=0; localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(l));}""")
    pg.reload(); pg.wait_for_timeout(1200)
    print('after boot hero =', pg.evaluate("getActiveCampaign().hero.name"))
    pg.evaluate("saveAppState()"); pg.wait_for_timeout(400)
    print('db now =', pg.evaluate("idbLoad().then(s=>s&&[s.campaigns[0].hero.name,!!s.savedAt])"))
    pg.reload(); pg.wait_for_timeout(1200); print('after 2nd boot =', pg.evaluate("getActiveCampaign().hero.name"))
    # 2) request chain + parse + normalize
    r=pg.evaluate("""async()=>{appState.apiKey='k';appState.provider='gemini';appState.model='gemini-3.8-flash';
      const {response,format}=await fetchTurnStream('gemini-3.8-flash','sys','u'); const t=await DalsNet.readStream(response,format);
      const raw=DalsSchema.parse(t); const n=DalsSchema.normalize(TURN_RESPONSE_SCHEMA,raw);
      return {narr:n.narrative, hp:n.hpDelta, ch:n.choices[0], en:n.enemyType, pg:n.powerGain, keys:Object.keys(n).length, req:TURN_RESPONSE_SCHEMA.required.length, fac:'factionUpdate' in TURN_RESPONSE_SCHEMA.properties}}""")
    print(json.dumps(r)); print(calls)
    print('guide:', pg.evaluate("DalsSchema.guide(TURN_RESPONSE_SCHEMA,TURN_HINTS).slice(0,400)"))
    print('friendly:', pg.evaluate("['API key not valid. Please pass a valid API key.','Failed to fetch','Resource has been exhausted (e.g. check quota).','Unterminated string in JSON at position 84'].map(m=>DalsNet.friendly(new Error(m)))"))
    print('errors', errs)
srv.shutdown()
