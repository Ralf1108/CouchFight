// Ansicht des Lexikons: HTML über dem Spielfeld, damit Scrollen, Tippen und Vorlesen vom Browser kommen.
// Links in jeder Zeile eine Spielszene. Gerechnet und gezeichnet werden nur die gerade sichtbaren.
import { PAGES, entriesOf } from './lexikon.js';
import { createRenderer } from './render.js';
import { TICK_RATE } from '../sim/data.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function createLexikon(root, onClose, gamepads) {
  const painter = createRenderer(document.createElement('canvas'), { offscreen: true });
  let page = null, shows = [], last = 0, acc = 0, turn = 0, padY = 0, warm = 75, filter = null;   // shows: { canvas, entry, scene, fx }

  const show = entry => {
    const canvas = el('canvas', 'scene');
    canvas.setAttribute('aria-hidden', 'true');
    shows.push({ canvas, entry, scene: null, fx: [], ready: false });
    return canvas;
  };
  // Sinnbild, wie es im Spiel am Boden liegt
  function icon(e) {
    const c = el('canvas', 'icon'), size = c.width = c.height = 30 * Math.ceil(Math.min(devicePixelRatio || 1, 3));
    c.setAttribute('aria-hidden', 'true');
    c.getContext('2d').drawImage(painter.drawIcon(e.icon, e.iconId || e.id, size), 0, 0);
    return c;
  }
  function head(title, backLabel) {
    const bar = el('header'), back = el('button', 'back', '‹ ' + backLabel);
    back.type = 'button'; back.addEventListener('click', goBack);
    bar.append(back, el('h1', '', title));
    return bar;
  }

  function openHome(focus) {
    page = null; shows = [];
    const list = el('div', 'tiles');
    for (const p of PAGES) {
      const entries = entriesOf(p), b = el('button', 'tile');
      b.type = 'button'; b.dataset.id = p.id;
      const words = el('span', 'words');
      words.append(el('b', '', p.name), el('span', '', p.sub), el('small', '', `${entries.length} Einträge`));
      b.append(show(entries.find(e => e.id === p.cover)), words);
      b.addEventListener('click', () => openPage(p.id));
      list.append(b);
    }
    const body = el('main'); body.append(list);
    root.replaceChildren(head('Lexikon', 'Menü'), body);
    (list.querySelector(`[data-id="${focus}"]`) || list.firstChild).focus({ preventScroll: true });
  }

  function openPage(id, at, cat) {
    page = PAGES.find(p => p.id === id);
    if (!page) return openHome();
    filter = null;
    shows = [];
    const body = el('main');
    body.tabIndex = -1;
    for (const s of page.sections) {
      const part = el('section');
      if (s.title) part.append(el('h2', '', s.title));
      if (s.intro) part.append(el('p', 'intro', s.intro));
      const list = el('div', 'rows');
      for (const e of s.entries) {
        const row = el('article'), words = el('div', 'words'), tags = el('div', 'tags');
        row.dataset.id = e.id;
        for (const t of e.tags) tags.append(el('span', 'tag ' + t.tone, t.text));
        const name = el('h3', '', e.name);
        if (e.icon && e.iconId) { const m = icon(e); m.classList.add('mark'); row.append(m); }   // Merkzeichen (Möbel: heilt, Münzen) oben rechts in der Ecke
        else if (e.icon) name.prepend(icon(e));
        words.append(name, el('p', '', e.text));
        if (e.facts.length) {
          const dl = el('dl');
          if (e.facts.length === 4) dl.className = 'four';        // zwei mal zwei statt drei und eins
          for (const [k, v] of e.facts) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.append(d); }
          words.append(dl);
        }
        if (e.tags.length) words.append(tags);
        row.append(show(e), words);
        list.append(row);
      }
      part.append(list);
      body.append(part);
    }
    root.replaceChildren(head(page.name, 'Lexikon'), ...(page.filters ? [filterBar()] : []), body);
    if (cat) setFilter(page.filters?.find(f => f.id === cat));
    body.focus({ preventScroll: true });                     // Bild auf/ab, Pos1 und Ende wirken sofort
    if (at) body.querySelector(`article[data-id="${at}"]`)?.scrollIntoView();
  }

  // Kategorien über der Liste: bleiben beim Scrollen stehen
  function filterBar() {
    const bar = el('nav', 'filters');
    bar.setAttribute('aria-label', 'Kategorien');
    for (const f of [null, ...page.filters]) {
      const b = el('button', f?.sub ? 'sub' : '', f ? f.name : 'Alle');
      b.type = 'button'; b.dataset.id = f ? f.id : ''; b.setAttribute('aria-pressed', String(!f));
      b.append(el('small', '', f ? f.ids.length : entriesOf(page).length));
      b.addEventListener('click', () => setFilter(f));
      bar.append(b);
    }
    return bar;
  }
  function setFilter(f) {
    filter = f || null;
    for (const b of root.querySelectorAll('.filters button')) b.setAttribute('aria-pressed', String(b.dataset.id === (filter ? filter.id : '')));
    for (const a of root.querySelectorAll('article')) a.hidden = !!filter && !filter.ids.includes(a.dataset.id);
    for (const p of root.querySelectorAll('section')) p.hidden = !p.querySelector('article:not([hidden])');   // Abschnitt ohne Treffer samt Überschrift weg
    if (page.filters[0].hint) root.querySelector('.intro').textContent = filter ? filter.hint : page.sections[0].intro;
    root.querySelector('main').scrollTop = 0;
  }

  function goBack() { if (page) openHome(page.id); else close(); }
  function open(id, at, ff, cat) { root.hidden = false; last = 0; warm = ff || 75; if (id) openPage(id, at, cat); else openHome(); }
  function close() { root.hidden = true; root.replaceChildren(); shows = []; page = null; onClose(); }
  // Die gemerkten Böden bleiben über das Schließen hinaus (wer gleich wieder hineinschaut, sieht die Szenen sofort) und gehen erst beim Spielstart
  const forget = () => painter.forgetGrounds();

  const tiles = () => [...root.querySelectorAll('.tile')];
  function move(dir) {                                      // Auswahl auf der Startseite
    const t = tiles(), i = t.indexOf(document.activeElement);
    t[(i + dir + t.length) % t.length].focus();
  }
  const turnPage = dir => openPage(PAGES[(PAGES.indexOf(page) + dir + PAGES.length) % PAGES.length].id);

  // Menü-Aktionen aus input.js. Enter drückt den markierten Knopf schon über den Browser, Gamepads klicken mit ihrem Zeiger.
  function act(a) {
    if (a.act === 'back') return goBack();
    if (a.act === 'left' || a.act === 'right') { const d = a.act === 'left' ? -1 : 1; return page ? turnPage(d) : move(d); }
  }
  // Pfeile hoch/runter: input.js hält sie vom Browser fern, deshalb hier selbst
  addEventListener('keydown', e => {
    if (root.hidden) return;
    const d = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0;
    if (!d) return;
    if (page) root.querySelector('main').scrollBy({ top: d * 90 }); else move(d);
  });
  function pads(dt) {
    let y = 0;
    for (const i of gamepads.all()) {                       // Steuerkreuz, auf den Seiten auch der Ziel-Stick (der andere bewegt den Zeiger)
      const s = gamepads.sticks(i), v = s.cy || (page ? s.ay : 0);
      if (Math.abs(v) > 0.3) y = v;
    }
    if (page && y) root.querySelector('main').scrollTop += y * dt * 0.9;
    const step = Math.abs(y) > 0.6 ? Math.sign(y) : 0;
    if (!page && step && step !== padY) move(step);
    padY = step;
  }

  function update(now) {
    const dt = last ? Math.min(100, now - last) : 16;
    last = now; acc += dt; turn++;
    const ticks = Math.floor(acc * TICK_RATE / 1000);
    acc -= ticks * 1000 / TICK_RATE;
    pads(dt);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    shows.forEach((v, i) => {
      const r = v.canvas.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || !r.width) return;
      const n = v.scene ? ticks : warm;                     // neue Szene ein Stück vorspulen, damit gleich etwas los ist
      v.scene ||= v.entry.scene();
      for (let k = 0; k < n; k++) {
        v.scene.tick();
        if (v.scene.s) painter.sceneEvents(v, v.scene.s.events);
      }
      if (v.ready && (i + turn) % 2) return;                // jede Szene in jedem zweiten Bild, das genügt und spart Strom
      const pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
      if (v.canvas.width !== pw || v.canvas.height !== ph) { v.canvas.width = pw; v.canvas.height = ph; }
      v.canvas.getContext('2d').drawImage(painter.drawScene(v, pw, ph, now), 0, 0);
      v.ready = true;
    });
  }

  return { open, act, update, forget, get reading() { return !!page; } };   // reading: eine Seite ist offen, nicht die Übersicht
}
