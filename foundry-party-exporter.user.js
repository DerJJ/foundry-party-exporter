// ==UserScript==
// @name         Foundry Party Exporter
// @namespace    local.foundry.party-exporter
// @version      0.1
// @author       DerJJ/Umek
// @description  Export your party's character sheets as JSON, in one zip
// @match        *://*/game
// @run-at       document-idle
// @grant        none
// @require      https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js
// @downloadURL  https://raw.githubusercontent.com/DerJJ/foundry-party-exporter/main/foundry-party-exporter.user.js
// @updateURL    https://raw.githubusercontent.com/DerJJ/foundry-party-exporter/main/foundry-party-exporter.user.js
// @supportURL   https://github.com/DerJJ/foundry-party-exporter/issues
// ==/UserScript==

(() => {
  'use strict';

  // --- 1. The party's characters ---
  // Foundry sends every actor of the world to every browser, also those whose sheet this player may not open.
  // All party members are exported; the report says which sheets were shared. What the sheet itself hides is
  // removed: biography, GM notes, secret text, and the true nature of unidentified items. No ownership.
  function partyData(user = game.user) {
    const members = game.actors.party?.members ?? game.actors.filter(a => a.type === 'character' && a.hasPlayerOwner);
    const ids = new Set(members.map(a => a.id));
    const team = [...members, ...game.actors.filter(a => a.type === 'familiar' && ids.has(a.system.master?.id))];
    const noSecrets = html => {
      if (!/secret/.test(html)) return html;
      const doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll('section.secret, [data-visibility="gm"]').forEach(e => e.remove());
      return doc.body.innerHTML;
    };
    const clean = value => {
      if (typeof value === 'string') return noSecrets(value);
      if (Array.isArray(value)) return value.map(clean);
      if (!value || typeof value !== 'object') return value;
      return Object.fromEntries(Object.entries(value).filter(([k]) => k !== 'lastModifiedBy' && k !== 'exportSource')
        .map(([k, v]) => [k, clean(v)]));
    };
    const cleanItem = item => {
      const out = clean(item), sys = out.system ?? {};
      if (sys.description?.gm) sys.description.gm = '';
      if (sys.identification?.status === 'unidentified') {
        const shown = sys.identification.unidentified ?? {};
        out.name = shown.name || 'Unidentified item';
        if (shown.img) out.img = shown.img;
        sys.description = { value: shown.data?.description?.value ?? '' };
        sys.rules = []; sys.slug = null;
        for (const k of ['runes', 'material', 'price', 'property1', 'specific', 'spell']) delete sys[k];
        delete out._stats; delete out.flags;
      }
      delete out.ownership;
      return out;
    };
    const files = {}, report = [];
    for (const actor of team) {
      const shared = actor.testUserPermission(user, 'OBSERVER');
      const src = actor.toObject();
      // Conditions and timed effects belong to the moment and are left out. Lasting effects stay (a kineticist's
      // gate, a stance taken for the day...), unless they are hidden from players.
      const lasting = i => i.type === 'effect' && i.system?.duration?.unit === 'unlimited' && !i.system?.unidentified;
      const items = src.items.filter(i => !['effect', 'condition'].includes(i.type) || lasting(i)).map(cleanItem);
      const data = { ...clean({ ...src, items: undefined, effects: [] }), items };
      for (const k of ['ownership', 'folder', 'sort']) delete data[k];
      // Module flags stay: some rules read them, e.g. the thaumaturge's chosen implements (pf2e-thaum-vuln).
      if (data.system?.details?.biography) delete data.system.details.biography;
      if (data.prototypeToken) data.prototypeToken.name = actor.name;   // tokens are sometimes named after the player
      files[`${actor.name.replace(/[^\p{L}\p{N} _-]/gu, '_')}-${actor.id}.json`] = data;
      report.push({ name: actor.name, type: actor.type, exported: true, shared, level: actor.level, items: items.length });
    }
    return { files, report };
  }

  async function exportParty(btn) {
    const { files, report } = partyData();
    console.table(report);
    const count = Object.keys(files).length;
    if (!count) { btn.disabled = false; btn.textContent = 'No party members found'; return; }
    const zip = new JSZip();
    for (const [name, data] of Object.entries(files)) zip.file(`party/${name}`, JSON.stringify(data, null, 2));
    zip.file('_party-report.json', JSON.stringify({
      world: game.world?.id, systemVersion: game.system?.version, foundry: game.version,
      created: new Date().toISOString(), characters: report,
    }, null, 2));
    const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
    btn.disabled = false;
    btn.textContent = `Save party zip (${count} of ${report.length} sheets)`;
    btn.onclick = () => {
      const a = document.createElement('a');
      a.href = url; a.download = `foundry-party-${game.world?.id ?? 'world'}-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.append(a); a.click(); a.remove();
      btn.textContent = 'Saved – click again to re-save';
    };
  }

  // --- 2. Buttons above Foundry's player list, once the game is ready ---
  // The dock is shared: Foundry Module Archiver and Foundry Party Exporter both look for the same element, so
  // their buttons line up in one column whichever loads first. Keep this function identical in both scripts.
  function buttonDock() {
    const ID = 'derjj-foundry-dock', GAP = 8, MIN_WIDTH = 180;
    let dock = document.getElementById(ID);
    if (dock) return dock;
    dock = document.createElement('div');
    dock.id = ID;
    Object.assign(dock.style, {
      position: 'fixed', zIndex: 99999, display: 'flex', flexDirection: 'column', gap: '4px',
    });
    document.body.append(dock);
    let watched = null;
    const place = () => {
      // Looked up every time: Foundry may replace the element when it renders the list again.
      const players = document.getElementById('players');
      if (players !== watched) {
        observer.disconnect();
        if (players) observer.observe(players);
        watched = players;
      }
      const r = players?.getBoundingClientRect();
      const visible = r && r.width > 0 && r.height > 0;   // otherwise: bottom left corner
      dock.style.left = `${visible ? r.left : GAP}px`;
      dock.style.bottom = `${visible ? window.innerHeight - r.top + GAP : GAP}px`;
      dock.style.width = `${Math.max(visible ? r.width : 0, MIN_WIDTH)}px`;
    };
    const observer = new ResizeObserver(place);   // the list grows, shrinks or is expanded
    window.addEventListener('resize', place);
    setInterval(place, 500);                      // it moved without changing size, or was replaced
    place();
    return dock;
  }

  function addButton(label, order, handler) {
    const b = document.createElement('button');
    b.textContent = label;
    Object.assign(b.style, {
      order, width: '100%', height: 'auto', margin: 0, padding: '6px 10px',
      whiteSpace: 'normal', overflowWrap: 'anywhere', cursor: 'pointer',
    });
    b.onclick = async () => {
      b.disabled = true;
      try { await handler(b); } catch (e) { console.error(e); b.textContent = 'Failed (see console)'; b.disabled = false; }
    };
    buttonDock().append(b);
  }

  const timer = setInterval(() => {
    if (!globalThis.game?.ready || !document.body) return;
    clearInterval(timer);
    addButton('Export party', 1, exportParty);
  }, 1000);
})();
