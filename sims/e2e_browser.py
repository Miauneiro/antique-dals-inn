"""End-to-end test of the engine inside the real app, with the AI mocked.
Needs: pip install playwright && playwright install chromium
Usage (from the repo root): python sims/e2e_browser.py . 8800 <story|realistic> <enemy template>"""
import sys, json, threading, http.server, functools, socketserver
from playwright.sync_api import sync_playwright

root, port, mode, enemy = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Quiet, directory=root)
srv = socketserver.TCPServer(('127.0.0.1', port), H)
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
    pg.wait_for_timeout(800)
    pg.evaluate(MOCK.replace("__X__",""))
    pg.evaluate(f"window.ENEMY = '{enemy}'")
    pg.evaluate("appState.apiKey = 'test'; saveAppState();")
    pg.evaluate(f"document.getElementById('new-campaign-mode').value = '{mode}'")
    pg.evaluate("generateNewCampaign()")
    pg.wait_for_timeout(500)
    camp = pg.evaluate("({ mode: getActiveCampaign().mode, hero: getActiveCampaign().hero.name })")
    print('created:', camp)

    # Turn 1: the AI starts a fight with a knight (and tries to set hpDelta -10)
    pg.evaluate("window.__next = __turn({ combatActive: true, enemyType: ENEMY, enemyName: 'Foe', threatDistance: 'In melee reach!' })")
    pg.evaluate("selectChoice(0)")
    pg.wait_for_timeout(800)
    s = pg.evaluate("({ c: getActiveCampaign().combat, hp: getActiveCampaign().hero.hp, tags: [...document.querySelectorAll('.choice-tag')].map(e => e.textContent) })")
    print('after turn 1: active', s['c']['active'], '| enemy', s['c']['enemyName'], s['c']['enemyType'], f"{s['c']['enemyHp']}/{s['c']['enemyMaxHp']}", '| hero hp', s['hp'])
    print('choice tags:', s['tags'])
    
    assert s['hp'] == 22, 'AI hpDelta must be ignored on the turn a fight starts'

    # Fight until it ends
    for i in range(40):
        active = pg.evaluate("DalsEngine.bridge.inCombat(getActiveCampaign())")
        if not active:
            break
        pg.evaluate("window.__next = __turn({ combatActive: true, enemyType: ENEMY, enemyName: 'Foe' })")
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
    if st['modal']:
        for k in range(5):
            if not pg.evaluate("document.getElementById('death-modal').classList.contains('open')"): break
            pg.evaluate("rollDeathSave()"); pg.wait_for_timeout(2200)
            print('death roll ->', pg.evaluate("document.getElementById('death-roll-result').textContent"))
        end = pg.evaluate("({ dead: !!getActiveCampaign().heroDead, hp: getActiveCampaign().hero.hp, last: getActiveCampaign().entries.at(-1).title, choices: getActiveCampaign().choices.length })")
        print('after death saves:', end)
        if end['dead']:
            pg.evaluate("rewindTurn()"); pg.wait_for_timeout(300)
            print('after rewind:', pg.evaluate("({ dead: !!getActiveCampaign().heroDead, hp: getActiveCampaign().hero.hp, combat: getActiveCampaign().combat.active })"))
    else:
        print('final entry:', pg.evaluate("getActiveCampaign().entries.at(-1).title"), '| combat', pg.evaluate("getActiveCampaign().combat"))
    b.close()
srv.shutdown()
print('\n' + ('\n'.join(errs) or 'no browser errors'))
