// Baut das GitHub-Wiki aus dem Lexikon: eine Seite je Lexikon-Seite, zu jedem Eintrag ein GIF der Spielszene.
//   node tools/wiki/build.mjs [Zielordner] [--gifs] [--only=waffen/rocket,…]
// Zielordner (Vorgabe: wiki) ist ein Klon von https://github.com/Ralf1108/CouchFight.wiki.git.
// --gifs nimmt die Szenen neu auf: braucht den Dev-Server (npm start), Edge und ffmpeg.
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { PAGES, entriesOf } from '../../src/client/lexikon.js';
import { FLOORS } from '../../src/sim/data.js';

const args = process.argv.slice(2);
const dir = resolve(args.find(a => !a.startsWith('--')) || 'wiki');
const gifs = args.includes('--gifs');
const only = (args.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const PLAY = 'https://ralf1108.github.io/CouchFight/';
const GIF = { w: 300, h: 180, frames: 60, every: 4, fps: 15 };   // 4 s, 15 Bilder je Sekunde
// Räume und Ebenen sind bewegte Ansichten mit viel Boden: kleiner und mit 10 Bildern je Sekunde, sonst wird die Seite Level zu schwer
const GIF_OF = page => page === 'level' ? { ...GIF, w: 260, h: 156, frames: 40, every: 6, fps: 10 } : GIF;

// ---------------------------------------------------------------- Texte

const TITLE = { charaktere: 'Charaktere', waffen: 'Waffen', faehigkeiten: 'Fähigkeiten', monster: 'Monster', bosse: 'Endgegner', level: 'Level' };
const html = t => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\u00a0', '&nbsp;');
const img = (page, id, alt, w = GIF_OF(page).w) => `<img src="bilder/${page}/${id}.gif" width="${w}" alt="${html(alt)}">`;

// Ein Eintrag: Überschrift (für Sprungmarken), links das GIF, rechts Text, Werte und Merkmale
function entryMd(page, e) {
  const facts = e.facts.length ? `<br><br>${e.facts.map(([k, v]) => `<b>${html(k)}:</b>&nbsp;${html(v)}`).join(' · ')}` : '';
  const tags = e.tags.length ? `<br><br>${e.tags.map(t => `<code>${html(t.text)}</code>`).join(' ')}` : '';
  return `### ${e.name}\n\n<table><tr><td width="${GIF_OF(page.id).w + 10}">${img(page.id, e.id, e.name)}</td><td>${html(e.text)}${facts}${tags}</td></tr></table>\n`;
}

// Waffen nach den Knöpfen des Lexikons gliedern (ohne „Fernkampf“, das nur die drei Gruppen danach zusammenfasst)
function groups(page) {
  if (!page.filters || page.id !== 'waffen') return page.sections.map(s => ({ title: s.title, intro: s.intro, entries: s.entries }));
  const all = entriesOf(page), used = new Set();
  const out = [{ title: null, intro: page.sections[0].intro, entries: [] }];
  for (const f of page.filters.filter(f => f.id !== 'fernkampf')) {
    const entries = f.ids.map(id => all.find(e => e.id === id)).filter(Boolean);
    entries.forEach(e => used.add(e.id));
    out.push({ title: f.name, intro: f.hint, entries });
  }
  const rest = all.filter(e => !used.has(e.id));
  if (rest.length) out.push({ title: 'Weitere', entries: rest });
  return out;
}

function pageMd(page) {
  const parts = groups(page), toc = parts.filter(p => p.title && p.entries.length);
  let md = `*${page.sub}.* So steht es auch im Lexikon im Hauptmenü des Spiels. Alle Bilder sind echte Spielszenen.\n\n`;
  if (toc.length > 1) md += toc.map(p => `[${p.title}](#${slug(p.title)})`).join(' · ') + '\n\n';
  for (const p of parts) {
    if (p.title) md += `## ${p.title}\n\n`;
    if (p.intro) md += `${p.intro}\n\n`;
    md += p.entries.map(e => entryMd(page, e)).join('\n') + '\n';
  }
  return md + `---\n[Zurück zur Übersicht](Home) · [Jetzt spielen](${PLAY})\n`;
}
const slug = t => t.toLowerCase().replaceAll(' ', '-').replace(/[^\p{L}\p{N}-]/gu, '');

function homeMd() {
  const n = id => entriesOf(PAGES.find(p => p.id === id)).length;
  const rows = PAGES.map(p => `<tr><td>${img(p.id, p.cover, TITLE[p.id], 200)}</td><td><b><a href="${TITLE[p.id]}">${TITLE[p.id]}</a></b><br>${html(p.sub)} (${entriesOf(p).length} Einträge)</td></tr>`).join('\n');
  return `**CouchFight** ist ein Browserspiel: ein Twin-Stick-Roguelite für bis zu vier Spieler auf dem Sofa oder online, quer durch eine Wohnung.
Du kämpfst dich durch ${FLOORS} Ebenen vom Wohnzimmer bis zur Unterwasserwelt und entscheidest bei jeder Beute, ob sich die Verschlechterung lohnt.

**[Jetzt spielen](${PLAY})** · [Quellcode und Anleitung](https://github.com/Ralf1108/CouchFight)

Dieses Wiki ist das Lexikon aus dem Spiel: ${n('charaktere')} Charaktere, ${n('waffen')} Waffen, ${n('monster')} Monster, ${n('bosse')} Endgegner und alles, was du unterwegs findest.
Jedes Bild ist eine kurze Szene, die die echte Spiellogik rechnet.

<table>
${rows}
</table>

*Erzeugt aus dem Spiel mit \`node tools/wiki/build.mjs\`. Änderungen bitte im Spiel (\`src/client/lexikon.js\`), nicht hier.*
`;
}

const sidebar = () => `**[Übersicht](Home)**\n\n${PAGES.map(p => `- [${TITLE[p.id]}](${TITLE[p.id]})`).join('\n')}\n\n[Jetzt spielen](${PLAY})\n`;

mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'Home.md'), homeMd());
writeFileSync(join(dir, '_Sidebar.md'), sidebar());
for (const p of PAGES) writeFileSync(join(dir, TITLE[p.id] + '.md'), pageMd(p));
console.log('Seiten geschrieben:', dir);

// ---------------------------------------------------------------- GIFs

if (gifs) await record();

async function record() {
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', port = 9334;
  const profile = join(tmpdir(), 'couchfight-wiki-edge');
  const browser = spawn(edge, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=400,300', 'about:blank'], { stdio: 'ignore' });
  try {
    let target;
    for (let i = 0; i < 50 && !target; i++) {
      await new Promise(r => setTimeout(r, 200));
      target = await fetch(`http://127.0.0.1:${port}/json/new?http://localhost:5173/tools/wiki/frames.html`, { method: 'PUT' }).then(r => r.json()).catch(() => null);
    }
    if (!target) throw new Error('Edge antwortet nicht');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
    let id = 0; const waiting = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
    const evaluate = async expression => {
      const d = await new Promise(r => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
      if (d.result?.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description || d.result.exceptionDetails.text);
      return d.result.result.value;
    };
    for (let i = 0; i < 100 && !(await evaluate('!!window.ready')); i++) await new Promise(r => setTimeout(r, 100));
    const tmp = join(tmpdir(), 'couchfight-wiki-frames');
    for (const p of PAGES) for (const e of entriesOf(p)) {
      const key = `${p.id}/${e.id}`;
      if (only.length && !only.includes(key)) continue;
      const frames = await evaluate(`window.capture(${JSON.stringify(p.id)}, ${JSON.stringify(e.id)}, ${JSON.stringify(GIF_OF(p.id))})`);
      rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
      frames.forEach((b, i) => writeFileSync(join(tmp, `f${String(i).padStart(3, '0')}.png`), Buffer.from(b, 'base64')));
      mkdirSync(join(dir, 'bilder', p.id), { recursive: true });
      const gif = join(dir, 'bilder', p.id, e.id + '.gif');
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(GIF_OF(p.id).fps), '-i', join(tmp, 'f%03d.png'),
        '-vf', 'split[a][b];[a]palettegen=stats_mode=diff:max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', gif]);
      console.log(key, Math.round(readFileSync(gif).length / 1024) + ' KB');
    }
    ws.close();
  } finally { browser.kill(); }
}
