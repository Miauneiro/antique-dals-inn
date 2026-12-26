"""End-to-end test of the engine inside the real app, with the AI mocked.
Usage: python e2e.py [story|realistic]"""
import os, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]  # the game folder
OUT = pathlib.Path(__file__).resolve().parent / 'out'; OUT.mkdir(exist_ok=True)
import sys, json, threading, http.server, functools, socketserver
from playwright.sync_api import sync_playwright

root, port, mode = str(ROOT), 8261, (sys.argv[1] if len(sys.argv) > 1 else 'story')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Quiet, directory=root)
socketserver.TCPServer.allow_reuse_address = True
class Srv(http.server.ThreadingHTTPServer): request_queue_size = 128  # the page asks for many files at once
srv = Srv(('127.0.0.1', port), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()

MOCK = r"""
window.__prompts = [];
window.__next = null;
const choice = (text, combatAction, front = 'Brute', skill = 'One Handed', dc = 12) => ({ front, skill, dc, text, combatAction });
window.__turn = (over) => Object.assign({
  location: 'ROAD', title: 'T', discoveredPlaceName: '', discoveredPlaceNote: '', dayNumber: 1, timeOfDay: 'Morning', weather: 'Clear',
  narrative: ['Narrated.'], hpDelta: -10, xpDelta: 1, currencyDelta: 0, companionXpDelta: 0,
  powerGain: { power: 'none', sourceTier: 'none', callout: '' }, conditions: [], combatActive: false, enemyName: '', enemyType: 'bandit',
  threatDistance: '', turnSummaryBullet: 'x', factionUpdate: { name: '', delta: 0, note: '' }, questUpdateTitle: '', questUpdateStatus: 'none',
  questUpdateDesc: '', newItemName: '', newItemDesc: '', newItemHealPct: 0, newItemEquipStat: '', newItemAcBonus: 0, newItemBonusSkill: '',
  newItemBonusVal: 0, codexDelta: [], merchantShopName: '', merchantItems: [],
  choices: [choice('Talk', 'none', 'No Roll', 'No Roll'), choice('Strike', 'attack'), choice('Dodge back', 'none', 'Thief', 'Acrobatics')]
}, over);
window.fetchTurnStream = async (model, sys, user) => {
  window.__prompts.push({ sys, user });
  const body = 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(window.__next) }] } }] }) + '\n\n';
  return { response: new Response(body), format: 'gemini' };
};
window.callUnifiedJsonLlm = async () => ({
  worldName: 'Testland', worldLore: 'Lore', startingLocation: 'Inn', startingWeather: 'Clear', memoryLedger: 'Start',
  heroName: 'Kaelen', archetype: 'Sellsword', bio: 'Bio', maxHp: 22, currencyName: 'Crowns', currency: 10, ambitionTitle: 'A',
  tracks: [], bruteSkills: { 'One Handed': 2 }, thiefSkills: { 'Acrobatics': 1 }, magicianSkills: {}, silverSkills: {}, sacredSkills: {},
  equipped: [], spells: [], inventory: [], companionName: '', companionRole: '', companionDesc: '', questTitle: 'Q', questDesc: 'D',
  npcName: '', npcDesc: '', openingLocation: 'INN', openingTitle: 'Open', openingNarrative: ['Hello.'],
  choices: [{ front: 'No Roll', skill: 'No Roll', dc: 0, text: 'Walk', combatAction: 'none' }]
});
"""

errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text))
    pg.goto(f'http://127.0.0.1:{port}/index.html')
    pg.wait_for_function('window.DalsNet && window.DalsMenu')  # every script loaded, also on a busy machine
    pg.wait_for_timeout(800)
    pg.evaluate(MOCK)
    pg.evaluate("appState.apiKey = 'test'; saveAppState();")
    pg.evaluate(f"document.getElementById('new-campaign-mode').value = '{mode}'")
    pg.evaluate("generateNewCampaign()")
    pg.wait_for_timeout(500)
    camp = pg.evaluate("({ mode: getActiveCampaign().mode, hero: getActiveCampaign().hero.name })")
    print('created:', camp)

    # Turn 1: the AI starts a fight with a knight (and tries to set hpDelta -10)
    pg.evaluate("window.__next = __turn({ combatActive: true, enemyType: 'knight', enemyName: 'Ser Aldric', threatDistance: 'In melee reach!' })")
    pg.evaluate("selectChoice(0)")
    pg.wait_for_timeout(800)
    s = pg.evaluate("({ c: getActiveCampaign().combat, hp: getActiveCampaign().hero.hp, tags: [...document.querySelectorAll('.choice-tag')].map(e => e.textContent) })")
    print('after turn 1: active', s['c']['active'], '| enemy', s['c']['enemyName'], s['c']['enemyType'], f"{s['c']['enemyHp']}/{s['c']['enemyMaxHp']}", '| hero hp', s['hp'])
    print('choice tags:', s['tags'])
    assert s['c']['active'] and s['c']['enemyMaxHp'] == 30, 'engine did not build the knight'
    assert s['hp'] == 22, 'AI hpDelta must be ignored on the turn a fight starts'

    # Fight until it ends
    for i in range(40):
        active = pg.evaluate("DalsEngine.bridge.inCombat(getActiveCampaign())")
        if not active:
            break
        pg.evaluate("window.__next = __turn({ combatActive: true, enemyType: 'knight', enemyName: 'Ser Aldric' })")
        idx = pg.evaluate("getActiveCampaign().choices.findIndex(c => c.combatAction === 'attack')")
        pg.evaluate(f"selectChoice({idx})")
        pg.wait_for_timeout(2300)
        if pg.evaluate("document.getElementById('death-modal').classList.contains('open')"):
            break
    last = pg.evaluate("window.__prompts[window.__prompts.length - 1].user")
    print('\nlast prompt to the AI:\n' + last.split('ACTION:')[1])
    st = pg.evaluate("""({ hero: getActiveCampaign().hero.hp, health: getActiveCampaign().hero.health,
      combat: getActiveCampaign().combat.active, modal: document.getElementById('death-modal').classList.contains('open'),
      desc: document.getElementById('death-desc').textContent.trim(), strip: document.getElementById('status-strip').textContent,
      sysHasRule8: window.__prompts[1].sys.includes('RULES ENGINE'), sysMode: window.__prompts[1].sys.split('\\n').find(l => l.includes('MODE:')) })""")
    print('\nhero hp', st['hero'], '| status', st['health']['status'], '| injuries', [(i['location'], i['severity']) for i in st['health']['injuries']])
    print('combat active', st['combat'], '| death modal', st['modal'])
    print('death text:', st['desc'][:140])
    print('status strip:', st['strip'])
    print('system prompt has engine rule:', st['sysHasRule8'], '|', st['sysMode'])
    b.close()
srv.shutdown()
print('\n' + ('\n'.join(errs) or 'no browser errors'))
