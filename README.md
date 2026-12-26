<div align="center">

<a href="https://miauneiro.github.io/antique-dals-inn/"><img src="docs/readme/menu.webp" alt="The main menu of Dal's Inn: a hooded swordsman surrounded by four coloured powers" width="100%"></a>

# The Antique Dal's Inn

**A solo fantasy RPG with an AI narrator and real rules.**<br>
The AI tells the story. The game rolls the dice, and in a fight the AI cannot change a hit, a wound or your health.

### [▶ Play in your browser](https://miauneiro.github.io/antique-dals-inn/)

Free game · no account · phone and desktop · bring your own AI key ([how to, in the section below](#get-a-key))

</div>

---

## One turn

<img src="docs/readme/fight.webp" alt="Animation: choosing Attack, the d20 rolls, the hit lands for 7 and the story continues" width="300" align="right">

1. **You read** what is happening.
2. **You choose** one of 3 or 4 actions. Every card that needs a roll shows its real odds.
3. **The dice decide.** A d20 for skills, the combat engine for blows.
4. **The narrator writes** what that result looks like, and the world remembers it.

A new tale starts with a tone and a name. Leave the name empty and the AI invents your hero, the world and the first trouble.

<img src="docs/readme/places.webp" alt="Animation: a forest, a harbour, a castle, a mountain pass, ruins and a tavern, each with its own painting and colours" width="500">
<br><sub>Every kind of place has its own light.</sub>

<br clear="both">

## Look closer

<details>
<summary><b>Screens</b>: story, hero, map, camp, level-up</summary>
<br>
<table>
<tr>
<td align="center" width="33%"><img src="docs/readme/story.webp" alt="Story screen"><br>Story</td>
<td align="center" width="33%"><img src="docs/readme/hero.webp" alt="Hero screen"><br>Hero</td>
<td align="center" width="33%"><img src="docs/readme/map.webp" alt="Map screen"><br>Map</td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/readme/camp.webp" alt="Camp screen"><br>Camp</td>
<td align="center" width="33%"><img src="docs/readme/levelup.webp" alt="Level up screen"><br>Level up</td>
<td></td>
</tr>
</table>
</details>

<details>
<summary><b>Combat</b>: armour, wounds and enemies that do not level with you</summary>
<br>

- Blows land on the head, torso, arms or legs. Armour stops part of the damage, depending on the weapon.
- Seven kinds of enemy (bandit, soldier, knight, assassin, wolf, bear, brute), each in three ranks. A common bandit stays a common bandit.
- Before a fight the engine simulates it many times and labels it **trivial, fair, dangerous or deadly**.
- Weapon skill and attributes grow by fighting. Trivial fights teach nothing, and are settled in one line unless you choose otherwise in Settings.

| | Story mode | Realistic mode |
|---|---|---|
| Odds to hit | the same rules | the same rules |
| Wounds | described only | weaken you and bleed |
| Losing a fight | one last roll: get up hurt, or wake somewhere safe with fewer coins | you can die |

You pick the mode when the tale begins, and it stays.
</details>

<details>
<summary><b>World and time</b>: a map with distances, and a clock that does not wait</summary>
<br>

- Places you discover go on a drawn map. Travel takes in-game hours, depending on the ground you cross.
- Quests can have deadlines. The game warns you before a trip or a night's sleep that would miss one.
- **Sleep at an inn:** full health, wounds ease, 2 coins, or free if you cannot pay.
- **Camp in the wild:** half your health back, with a 25% chance of waking up to an ambush.
</details>

<details>
<summary><b>The four powers</b>: Aura, Magic, Spirits and Holy</summary>
<br>

Each one grows on its own, slowly, by looking for the right places and people: masters and ruins for Aura, libraries for Magic, haunted rivers and graveyards for Spirits, churches and acts of mercy for Holy.

They do not yet have their own rules in the combat engine. That is on the [list below](#status).
</details>

<details>
<summary><b>How it works inside</b>: who decides what</summary>
<br>

```mermaid
flowchart LR
    You([You choose]) --> Q{In a fight?}
    Q -- yes --> E[Combat engine<br/>hit, armour, wounds]
    Q -- no --> D[d20 + skill<br/>against a difficulty]
    E --> R[Result, already final]
    D --> R
    R --> A[AI narrator<br/>writes the scene]
    A --> C[Reply checked<br/>and cleaned]
    C --> S[(Saved on<br/>your device)]
    S --> You
```

In a fight the AI receives the finished blows and cannot change them. It still runs the story: it picks who you meet from the engine's list, sets how hard a skill check is, and can have an enemy flee or surrender. It also hands out coins, XP and quests and, outside fights, can hurt or heal you.

It is plain HTML, CSS and JavaScript: no framework, no build step, no server of its own.

```mermaid
flowchart TB
    subgraph Rules
        engine["engine/<br/>combat, health, growth"]
    end
    subgraph Story
        ai["ai.js<br/>prompts and turns"] --> net["net.js<br/>every AI request"]
    end
    subgraph Screen
        ui["ui.js<br/>core screens"]
        addons["world, dice3d, visuals, menu,<br/>feel, rest, screens"]
    end
    ai --> engine
    ui --> ai
    addons -- "hooks.js" --> ui
    ai --> state[("state.js<br/>saves")]
```

More in [how the code fits together](https://miauneiro.github.io/antique-dals-inn/docs/architecture.html) and the [game design documents](docs/game-design/README.md).
</details>

<a id="get-a-key"></a>
<details>
<summary><b>Get a key and start</b>: about two minutes</summary>
<br>

1. Create a key with one provider. [Google AI Studio](https://aistudio.google.com/apikey) and [Groq](https://console.groq.com/keys) have free tiers. [OpenRouter](https://openrouter.ai/keys), OpenAI and any OpenAI-compatible address also work.
2. [Open the game](https://miauneiro.github.io/antique-dals-inn/), go to **Settings** and paste it.
3. On a phone, choose **Add to home screen** in the browser menu to play it like an app.

The game is free. Your provider sets its own limits, and may charge if you use a paid model.

**Your data:** saves and key stay in your browser. Your key and your turns go straight to the provider you chose. If you tap the button to paint a picture, a short description goes to [AI Horde](https://aihorde.net), or to the image service you pick instead. Fonts come from Google, and the optional neural voice downloads from jsDelivr and Hugging Face. Saves do not sync between devices: use export and import in Settings.
</details>

<details>
<summary><b>Run it yourself</b></summary>
<br>

```bash
git clone https://github.com/Miauneiro/antique-dals-inn.git
cd antique-dals-inn
python -m http.server 8025
```

Open `http://localhost:8025`. There is nothing to install.

Rule tests need Node, for example `node sims/combat.test.js`. Browser tests need Python with Playwright, for example `python tools/tests/e2e.py story`. The AI is simulated, so no key is used. The pictures on this page come from `python tools/readme/capture.py`.
</details>

## Status

Playable, and still growing. One person's project, so expect rough edges.

**Next:** group fights, the four powers in the combat engine, attributes at character creation, more painted places.

Found a bug or have an idea? [Open an issue](https://github.com/Miauneiro/antique-dals-inn/issues).
