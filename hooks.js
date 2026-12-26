// ============================================================================
// hooks.js — how the add-on files (world, visuals, menu) plug into the core
// (ui.js, ai.js) without replacing its functions.
//
//   DalsHooks.on(name, fn)            listen: fn runs every time the core fires `name`
//   DalsHooks.filter(name, value, …)  listeners may return a changed value
//   DalsHooks.provide(name, fn)       one file supplies a feature (map renderer, dice, menu)
//
// Hooks fired by the core:
//   afterRender(camp)                 after every full redraw            (visuals.js)
//   entryHtml(html, entry, idx, camp) filter for one story entry's HTML  (visuals.js)
//   worldsClosed()                    the campaign sheet was closed      (menu.js)
//   tabShown(name)                     a bottom tab was opened             (world.js)
//   providerChanged()                 AI provider changed in Settings    (menu.js)
//   scrollLatest(core)                provided: where the story scrolls to (screens.js)
//   toastDelay(0)                     filter: ms to hold a toast back    (feel.js)
// Features provided to the core (each receives the core version as last argument):
//   worldMap(camp, core)              draws the atlas                    (world.js)
//   atlasReset(core)                  centres the atlas                  (world.js)
//   travel(locName, core)             quick travel to a known place      (world.js)
//   worldsOpen(core)                  opening the campaigns screen       (menu.js)
//   rollDice(skill, mod, dc, nat)     the dice animation, returns result (visuals.js)
// Errors inside hooks are logged to the console with the hook name, never swallowed.
// ============================================================================
(function () {
  'use strict';
  const listeners = {}, providers = {};
  const report = (name, e) => console.error(`[hook ${name}]`, e);
  window.DalsHooks = {
    on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
    run(name, ...args) { (listeners[name] || []).forEach((fn) => { try { fn(...args); } catch (e) { report(name, e); } }); },
    filter(name, value, ...args) {
      for (const fn of listeners[name] || []) { try { const r = fn(value, ...args); if (r !== undefined) value = r; } catch (e) { report(name, e); } }
      return value;
    },
    provide(name, fn) { providers[name] = fn; },
    has(name) { return !!providers[name]; },
    // calls the provided feature, or the core fallback if none (or if the provider fails)
    use(name, core, ...args) {
      if (!providers[name]) return core ? core(...args) : undefined;
      try { return providers[name](...args, core); } catch (e) { report(name, e); return core ? core(...args) : undefined; }
    },
  };
})();
