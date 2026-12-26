"""Builds the HTML report from ui_audit.json. Usage: python3 ui_report.py <json> <out.html>"""
import sys, json, io, base64, re, html
from PIL import Image

R = json.load(open(sys.argv[1]))
B = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else None
VER = sys.argv[4] if len(sys.argv) > 4 else 'v23'
E = html.escape
def b64(path, w=560):
    im = Image.open(path).convert('RGB'); im.thumbnail((w, 2000))
    bio = io.BytesIO(); im.save(bio, 'JPEG', quality=72); return 'data:image/jpeg;base64,' + base64.b64encode(bio.getvalue()).decode()
def mmss(t): t = int(round(t)); return f'{t // 60}:{t % 60:02d}'
def table(head, rows, cls=''):
    return f'<table class="{cls}"><thead><tr>' + ''.join(f'<th>{h}</th>' for h in head) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows) + '</tbody></table>'

TL = {t['vp']: t for t in R['timeline']}
end = {k: v['end'] for k, v in TL.items()}

# 1. buttons per minute
def per_minute(vp):
    steps = TL[vp]['steps']; rows = []
    mins = int(end[vp] // 60) + 1
    for m in range(mins):
        lo, hi = 60 * m, 60 * (m + 1)
        vis = [s for s in steps if lo <= s['t'] < hi]
        before = [s for s in steps if s['t'] < lo]
        if before: vis = [before[-1]] + vis
        top = max(vis, key=lambda s: s['n'])
        rows.append((m, top, [s['state'] for s in vis]))
    return rows
sec1 = ''
for vp in ['desktop', 'mobile']:
    rows = []
    for m, top, states in per_minute(vp):
        rows.append([f'{m}:00–{m + 1}:00', f'<b>{top["n"]}</b>', E(top['state']), E(', '.join(dict.fromkeys(states))),
                     '<details><summary>list</summary><ol>' + ''.join(f'<li>{E(b)}</li>' for b in top['buttons']) + '</ol></details>'])
    sec1 += f'<h3>{vp.capitalize()} ({"1366×820" if vp == "desktop" else "390×844"})</h3>' + table(['Minute', 'Max buttons', 'Screen with the max', 'Screens seen in that minute', 'Buttons on that screen'], rows)

# 2. reading load
def reading(vp, upto):
    rs = [r for r in R['reading'] if r['vp'] == vp and r['t'] < upto]
    words = sum(r['block'] for r in rs); sents = [s for r in rs for s in r['sentences']]
    paras = [p for r in rs for p in r['paragraphs']]
    return dict(n=len(rs), words=words, story=sum(r['story_words'] for r in rs), choices=sum(r['choice_words'] for r in rs),
                avg=round(sum(sents) / len(sents), 1) if sents else 0, longest=max((r['block'] for r in rs), default=0),
                longest_at=max(rs, key=lambda r: r['block'])['state'] if rs else '', para=max(paras, default=0))
sec2 = ''
for vp in ['desktop', 'mobile']:
    rows = []
    for lab, upto in [('First 1 minute', 60), ('First 5 minutes', 300), ('First 10 minutes', 600)]:
        d = reading(vp, upto)
        rows.append([lab, d['n'], f'<b>{d["words"]}</b>', d['story'], d['choices'], d['avg'], f'<b>{d["longest"]}</b> ({E(d["longest_at"])})', d['para']])
    sec2 += f'<h3>{vp.capitalize()}</h3>' + table(['Window', 'Scenes read', 'Words read', 'Story words', 'Choice words', 'Avg sentence (words)', 'Longest block before an action (words)', 'Longest single paragraph (words)'], rows)
rows = [[mmss(r['t']), E(r['state']), r['story_words'], r['choice_words'], f'<b>{r["block"]}</b>', round(r['block'] / 230 * 60), max(r['sentences']) if r['sentences'] else 0] for r in R['reading'] if r['vp'] == 'desktop']
sec2 += '<h3>Per scene (desktop)</h3>' + table(['At', 'Scene', 'Story words', 'Choice words', 'Block before action', 'Reading time at 230 wpm (s)', 'Longest sentence (words)'], rows)

# 3. consistency
S = R['styles']
btn_rows = sorted(S['buttons'].items(), key=lambda kv: -kv[1]['n'])
rows = [[i + 1, E(sig.split(' | ')[0]), E(sig.split(' | ')[1][:40]), E(sig.split(' | ')[2][:40]), E(sig.split(' | ')[3]), E(sig.split(' | ')[4]), E(sig.split(' | ')[5]), v['n'], E(' · '.join(v['ex']))] for i, (sig, v) in enumerate(btn_rows)]
sec3 = f'''<div class="kpis"><div><b>{len(S["buttons"])}</b><span>distinct button styles</span></div><div><b>{len(S["radii"])}</b><span>distinct corner radii</span></div>
<div><b>{len(S["sizes"])}</b><span>distinct font sizes</span></div><div><b>{len(S["weights"])}</b><span>distinct font weights</span></div><div><b>{len(S["families"])}</b><span>font families</span></div><div><b>{len(S["fonts"])}</b><span>family + size + weight combos</span></div></div>'''
sec3 += '<h3>Corner radii (elements on screen, all screens)</h3>' + table(['Radius', 'Elements'], [[E(k), v] for k, v in sorted(S['radii'].items(), key=lambda kv: -kv[1])])
sec3 += '<h3>Font sizes</h3>' + table(['Size', 'Text elements'], [[E(k), v] for k, v in sorted(S['sizes'].items(), key=lambda kv: float(kv[0][:-2]))])
sec3 += '<h3>Font weights and families</h3>' + table(['Weight', 'Text elements'], [[E(k), v] for k, v in sorted(S['weights'].items())]) + table(['Family', 'Text elements'], [[E(k), v] for k, v in sorted(S['families'].items(), key=lambda kv: -kv[1])])
sec3 += '<h3>Button styles (radius, fill, border, size, weight, case)</h3>' + table(['#', 'Radius', 'Fill', 'Border', 'Size', 'Weight', 'Case', 'Count', 'Examples'], rows, 'small')

# 4. density
rows = []
states = [s['state'] for s in R['shots'] if s['vp'] == 'desktop']
for st in dict.fromkeys(states):
    d = next(s['density'] for s in R['shots'] if s['vp'] == 'desktop' and s['state'] == st)
    m = next((s['density'] for s in R['shots'] if s['vp'] == 'mobile' and s['state'] == st), None)
    rows.append([E(st), f'<b>{d["textAreaPct"]}%</b>', d['words'], d['numbers'], d['textNodes'], f'<b>{m["textAreaPct"]}%</b>' if m else '–', m['words'] if m else '–', m['numbers'] if m else '–'])
story = [s['density'] for s in R['shots'] if s['vp'] == 'desktop' and s['state'].startswith(('Story', 'Fight', 'Back'))]
storym = [s['density'] for s in R['shots'] if s['vp'] == 'mobile' and s['state'].startswith(('Story', 'Fight', 'Back'))]
avg = lambda xs, k: round(sum(x[k] for x in xs) / len(xs), 1)
sec4 = f'''<div class="kpis"><div><b>{avg(story, "textAreaPct")}%</b><span>screen area covered by text, main gameplay, desktop (avg)</span></div><div><b>{avg(storym, "textAreaPct")}%</b><span>same, mobile (avg)</span></div>
<div><b>{round(avg(story, "words"))}</b><span>words visible at once, desktop (avg)</span></div><div><b>{round(avg(storym, "words"))}</b><span>words visible at once, mobile (avg)</span></div></div>'''
sec4 += table(['Screen', 'Desktop text area', 'Desktop words', 'Desktop numbers', 'Desktop text elements', 'Mobile text area', 'Mobile words', 'Mobile numbers'], rows)

# 5. popups
rows = []
for p in R['popups']:
    ent = [a for a in p['anims'] if not a['loop']]; loops = [a for a in p['anims'] if a['loop']]
    rows.append([E(p['name']), E(', '.join(f"{a['name']} {a['ms']} ms" for a in ent) or (p['animation'] if 'scripted' in p['animation'] else 'none')),
                 f"<b>{p['settleMs']} ms</b>", 'yes' if p['coversScreen'] else 'no', E(', '.join(dict.fromkeys(f"{a['name']} {a['ms'] / 1000:g}s" for a in loops))) or '–'])
ents = {}
for p in R['popups']:
    for a in p['anims']:
        if not a['loop']: ents.setdefault(f"{a['name']} ({a['ms']} ms)", []).append(p['name'])
sec5 = table(['Popup / transition', 'Entrance animation', 'Time until settled', 'Covers the screen (blocks clicks behind it)', 'Looping animations inside'], rows)
sec5 += '<h3>Entrance animations in use</h3>' + table(['Animation', 'Used by'], [[E(k), E(', '.join(v))] for k, v in ents.items()] + [['Scripted canvas (3D d20)', 'Dice roll'], ['none', 'Toast message']])

# 6. colour
C = R['colors']
sw = ''.join(f'<div class="sw"><i style="background:{k}"></i><b>{k}</b><span>{v}% of screen · L {l}</span></div>' for k, v, l in C['palette'][:14])
sec6 = f'<h3>Dominant colours (average share of the screen over {len([s for s in R["shots"] if s["vp"] == "desktop"])} desktop screens; L = relative luminance 0–1)</h3><div class="swatches">{sw}</div>'
rows = [[E(t['state']), E(t['text']), f'<i class="dot" style="background:{t["fg"]}"></i>{t["fg"]}', f'<i class="dot" style="background:{t["bg"]}"></i>{t["bg"]}', f'<b>{t["ratio"]}</b>', t['need'], t['size']] for t in C['low_text']]
sec6 += '<h3>Text below the WCAG AA contrast minimum</h3>' + (table(['Screen', 'Text', 'Text colour', 'Behind it', 'Contrast', 'Minimum', 'Size (px)'], rows) if rows else '<p>None.</p>')
agg = {}
for c in C['low_controls']: agg.setdefault(c['control'], []).append(c)
rows = [[E(k), len(v), f'<b>{min(x["ratio"] for x in v)}–{max(x["ratio"] for x in v)}</b>', f'<i class="dot" style="background:{v[0]["ink"]}"></i>{v[0]["ink"]}', f'<i class="dot" style="background:{v[0]["bg"]}"></i>{v[0]["bg"]}'] for k, v in agg.items()]
sec6 += '<h3>Icon-only buttons whose icon is below 3:1 against its own background (WCAG non-text minimum)</h3>' + (table(['Button', 'Screens', 'Contrast', 'Icon colour', 'Background'], rows) if rows else '<p>None.</p>')

# 7. dead air
rows = [[mmss(w['t']), E(w['what']), f'<b>{w["seconds"]}</b>', 'yes' if w['seconds'] > 10 else 'no'] for w in R['waits'] if w['vp'] == 'desktop']
sec7 = table(['At', 'Wait', 'Seconds', 'Over 10 s'], rows)
sec7 += '''<h3>Not measured here</h3><table><tbody>
<tr><td>Model reply time (each turn)</td><td>Mocked as instant in this run. The real wait depends on the model and must be timed with a real key.</td></tr>
<tr><td>Game thresholds that apply to that wait</td><td>"Still waiting for the model…" message at 15 s · give up if the reply stalls for 45 s · give up if no answer within 60 s (90 s for new campaigns).</td></tr>
</tbody></table>'''

shots = ''.join(f'<figure><img src="{b64(s["path"])}" alt=""><figcaption>{E(s["state"])}</figcaption></figure>' for s in R['shots'] if s['vp'] == 'desktop')
shots_m = ''.join(f'<figure class="m"><img src="{b64(s["path"], 220)}" alt=""><figcaption>{E(s["state"])}</figcaption></figure>' for s in R['shots'] if s['vp'] == 'mobile' and s['state'] in ('Main menu', 'Story (opening)', 'Fight: duel board', 'Journal / Atlas', 'Story after turn 6'))

errs = sum(len(t['errors']) for t in R['timeline'])
def kp(X):
    S = X['styles']; ic = {c['control'] for c in X['colors']['low_controls']}
    rd = [r for r in X['reading'] if r['vp'] == 'desktop']
    return [len(S['buttons']), len(S['radii']), len(S['sizes']), len(S['weights']), len(S['families']), len(X['colors']['low_text']), len(ic),
            max(p['settleMs'] for p in X['popups'] if 'Dice' in p['name'])]
CMP = ''
if B:
    names = ['Button styles', 'Corner radii', 'Font sizes', 'Font weights', 'Font families', 'Texts below contrast minimum', 'Icon buttons below 3:1', 'Dice roll measured after 6 turns (ms)']
    a, b2 = kp(B), kp(R)
    CMP = '<h2 style="margin-top:18px">Before → after (v23 → ' + VER + ')</h2>' + table(['Measure', 'v23', VER], [[n, x, f'<b>{y}</b>'] for n, x, y in zip(names, a, b2)]) + '<p class="q">First 3 rolls of a session: 3.0 s; from the 4th: 1.6 s; any roll can be skipped with a tap or key (0.3 s). Icon contrast is measured on rendered pixels, so thin line icons score lower than their colour alone (header icon colour vs background: about 10:1).</p>'
HTML = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DAL's Inn — UI audit {VER}</title>
<style>
:root{{--ink:#1d1a16;--mut:#6b645a;--line:#e4ded4;--bg:#faf8f4;--acc:#8a5a1c}}
*{{box-sizing:border-box}} body{{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}}
main{{max-width:1180px;margin:0 auto;padding:28px 22px 80px}}
h1{{font-size:26px;margin:0 0 4px}} h2{{font-size:20px;margin:40px 0 6px;padding-top:14px;border-top:2px solid var(--ink)}} h3{{font-size:15px;margin:22px 0 8px;color:var(--acc)}}
.sub{{color:var(--mut);margin:0 0 18px}} .q{{color:var(--mut);font-style:italic;margin:0 0 10px;font-size:14px}}
nav{{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}} nav a{{padding:4px 10px;border:1px solid var(--line);border-radius:6px;color:var(--ink);text-decoration:none;font-size:13px;background:#fff}}
table{{border-collapse:collapse;width:100%;background:#fff;border:1px solid var(--line);margin:6px 0 10px;font-size:13.5px}}
th,td{{text-align:left;padding:6px 9px;border-bottom:1px solid var(--line);vertical-align:top}} th{{background:#f1ede6;font-weight:600;font-size:12.5px}}
table.small td{{font-size:12.5px}} td b{{font-size:14px}}
details summary{{cursor:pointer;color:var(--acc)}} details ol{{margin:6px 0 0;padding-left:20px;font-size:12.5px}}
.kpis{{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}} .kpis div{{background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 14px;min-width:150px;flex:1}}
.kpis b{{display:block;font-size:24px}} .kpis span{{color:var(--mut);font-size:12.5px}}
.swatches{{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}} .sw{{background:#fff;border:1px solid var(--line);border-radius:8px;padding:8px;display:grid;grid-template-columns:34px 1fr;column-gap:8px}}
.sw i{{grid-row:span 2;width:34px;height:34px;border-radius:6px;border:1px solid #0002}} .sw span{{color:var(--mut);font-size:12px}}
.dot{{display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid #0003;margin-right:6px;vertical-align:-1px}}
.method{{background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px 16px;font-size:14px}} .method li{{margin:3px 0}}
.gal{{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}} .gal.m{{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}}
figure{{margin:0;background:#fff;border:1px solid var(--line);border-radius:8px;overflow:hidden}} figure img{{width:100%;display:block}} figcaption{{padding:5px 8px;font-size:12.5px;color:var(--mut)}}
</style></head><body><main>
<h1>DAL's Inn — UI audit ({VER})</h1>{CMP}
<p class="sub">Measured 14 Dec 2026 · numbers only, no recommendations · desktop 1366×820 and mobile 390×844</p>
<nav><a href="#s1">1 Buttons</a><a href="#s2">2 Reading load</a><a href="#s3">3 Consistency</a><a href="#s4">4 Text density</a><a href="#s5">5 Popups &amp; motion</a><a href="#s6">6 Colour</a><a href="#s7">7 Dead air</a><a href="#s8">Screens</a></nav>
<div class="method"><b>How this was measured</b><ul>
<li>A script played the game in Chrome: main menu → Continue → 6 story turns (one fight) → Hero, Journal/Atlas, Pack and Settings tabs → main menu → Chronicles → back to the story. Session length: {mmss(end["desktop"])} (desktop), {mmss(end["mobile"])} (mobile).</li>
<li>The model's replies were your real turns from this morning's session (North Fen Road, the bog-crawlers), so story length matches real play.</li>
<li>Play time = real waits measured in the browser + reading time at 230 words per minute + 6 s to pick an option + fixed browsing time per tab.</li>
<li>"Button" = anything clickable or typeable that is on screen and not covered by something else. Nested buttons count once.</li>
<li>Model reply time was not measured (mocked as instant). Browser errors during the run: {errs}.</li></ul></div>

<h2 id="s1">1. Button count per minute</h2><p class="q">Maximum number of interactive elements visible at the same time in each minute, and what they are.</p>{sec1}
<h2 id="s2">2. Reading load</h2><p class="q">Text the player reads before acting, at 1, 5 and 10 minutes. A "block" is the new story text plus the choice texts shown before the next action.</p>{sec2}
<h2 id="s3">3. Visual consistency inventory</h2><p class="q">Every distinct style rendered on the screens visited.</p>{sec3}
<h2 id="s4">4. Simultaneous text density</h2><p class="q">Share of the screen covered by text (6 px grid over every visible text line, including HUD numbers and labels).</p>{sec4}
<h2 id="s5">5. Popup and motion log</h2><p class="q">Every popup and transition opened, its animation, how long until it settles, and whether it blocks the screen.</p>{sec5}
<h2 id="s6">6. Colour and value separation</h2><p class="q">Palette from the screenshots, and places where foreground and background are too close in brightness.</p>{sec6}
<h2 id="s7">7. Dead air</h2><p class="q">Every wait in the session where the player is not acting or reading new text.</p>{sec7}
<h2 id="s8">Screens measured</h2><h3>Desktop</h3><div class="gal">{shots}</div><h3>Mobile</h3><div class="gal m">{shots_m}</div>
</main></body></html>'''
open(sys.argv[2], 'w', encoding='utf-8').write(HTML)
print('written', len(HTML) // 1024, 'KB')
