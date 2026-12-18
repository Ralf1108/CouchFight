// Baut das GitHub-Wiki aus dem Lexikon: Übersicht und acht Seiten, zu jedem Eintrag ein GIF der Spielszene.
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

const REPO = 'https://github.com/Ralf1108/CouchFight';
const lex = id => PAGES.find(p => p.id === id);
const section = (id, ...titles) => lex(id).sections.filter(s => titles.includes(s.title)).map(s => ({ title: s.title, intro: s.intro, entries: s.entries }));
const plain = id => lex(id).sections.map(s => ({ title: s.title, intro: s.intro, entries: s.entries }));

// Waffen nach den Knöpfen des Lexikons gliedern (ohne „Fernkampf“, das nur die drei Gruppen danach zusammenfasst)
function weaponGroups() {
  const page = lex('waffen'), all = entriesOf(page), used = new Set();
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

// Die Seiten des Wikis. Die Lexikon-Seite „Level“ ist auf drei verteilt, sonst lädt sie über 50 GIFs auf einmal.
// lex: Ordner der Bilder (Kennung der Lexikon-Seite), cover: Eintrag fürs Vorschaubild auf der Übersicht
const WIKI = [
  { title: 'Charaktere', lex: 'charaktere', sub: lex('charaktere').sub, cover: lex('charaktere').cover, groups: plain('charaktere') },
  { title: 'Waffen', lex: 'waffen', sub: lex('waffen').sub, cover: lex('waffen').cover, groups: weaponGroups() },
  { title: 'Fähigkeiten', lex: 'faehigkeiten', sub: lex('faehigkeiten').sub, cover: lex('faehigkeiten').cover, groups: plain('faehigkeiten') },
  { title: 'Monster', lex: 'monster', sub: lex('monster').sub, cover: lex('monster').cover, groups: plain('monster') },
  { title: 'Endgegner', lex: 'bosse', sub: lex('bosse').sub, cover: lex('bosse').cover, groups: plain('bosse') },
  { title: 'Ebenen', lex: 'level', sub: 'Neun Welten vom Wohnzimmer bis unter Wasser', cover: 'sea', groups: section('level', 'Ebenen').map(g => ({ ...g, title: null })) },
  { title: 'Räume', lex: 'level', sub: 'Kampfraum, Laden und alle Spezialräume', cover: 'lava', groups: section('level', 'Räume', 'Spezialräume').map(g => g.title === 'Räume' ? { ...g, title: 'Kampfraum und Laden' } : g) },
  { title: 'Möbel', lex: 'level', sub: 'Was leuchtet, kannst du benutzen', cover: 'stove', groups: section('level', 'Möbel zum Benutzen').map(g => ({ ...g, title: null })) },
];
const count = w => w.groups.reduce((n, g) => n + g.entries.length, 0);

const html = t => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const img = (page, id, alt, w = GIF_OF(page).w) => `<img src="bilder/${page}/${id}.gif" width="${w}" alt="${html(alt)}">`;
// Sprungmarke, wie GitHub sie aus einer Überschrift macht; gleiche Namen auf einer Seite bekommen -1, -2 …
const slug = t => t.toLowerCase().replaceAll(' ', '-').replace(/[^\p{L}\p{N}_-]/gu, '');
function anchors() {
  const seen = new Map();
  return t => { const s = slug(t), n = seen.get(s) || 0; seen.set(s, n + 1); return n ? `${s}-${n}` : s; };
}

// Ein Eintrag: Überschrift (für Sprungmarken), darunter das GIF, dann Text, Werte und Merkmale.
// Untereinander statt in einer Tabelle nebeneinander: Am Handy quetscht GitHub sonst den Text aus dem Bild.
function entryMd(w, e) {
  const facts = e.facts.length ? `\n\n${e.facts.map(([k, v]) => `**${k}:** ${v}`).join(' · ')}` : '';
  const tags = e.tags.length ? `\n\n${e.tags.map(t => '`' + t.text + '`').join(' ')}` : '';
  return `### ${e.name}\n\n${img(w.lex, e.id, e.name)}\n\n${e.text}${facts}${tags}\n`;
}

function pageMd(w, i) {
  const mark = anchors(), toc = w.groups.filter(g => g.title && g.entries.length);
  // erst alle Sprungmarken in der Reihenfolge der Seite vergeben, damit doppelte Namen stimmen
  const marks = w.groups.map(g => ({ g, at: g.title ? mark(g.title) : null, entries: g.entries.map(e => [e, mark(e.name)]) }));
  let md = `*${w.sub}.* ${count(w)} Einträge, so wie im Lexikon im Hauptmenü des Spiels. Jedes Bild ist eine echte Spielszene.\n\n`;
  if (toc.length > 1) md += '**Abschnitte:** ' + marks.filter(m => m.at && m.g.entries.length).map(m => `[${m.g.title}](#${m.at}) (${m.g.entries.length})`).join(' · ') + '\n\n';
  for (const m of marks) {
    if (m.g.title) md += `## ${m.g.title}\n\n`;
    if (m.g.intro) md += `${m.g.intro}\n\n`;
    if (m.entries.length > 3) md += `> ${m.entries.map(([e, at]) => `[${e.name.split(':')[0]}](#${at})`).join(' · ')}\n\n`;   // Schnellwahl
    md += m.entries.map(([e]) => entryMd(w, e)).join('\n') + (m.entries.length ? '\n' : '');
  }
  const prev = WIKI[i - 1], next = WIKI[i + 1];
  return md + `---\n${[prev && `[← ${prev.title}](${prev.title})`, '[Übersicht](Home)', next && `[${next.title} →](${next.title})`].filter(Boolean).join(' · ')} · [▶ Jetzt spielen](${PLAY})\n`;
}

function homeMd() {
  const n = id => entriesOf(lex(id)).length;
  const rows = WIKI.map(w => `### [${w.title}](${w.title})\n\n[${img(w.lex, w.cover, w.title)}](${w.title})\n\n${w.sub} · [${count(w)} Einträge ansehen](${w.title})\n`).join('\n');
  return `**CouchFight** ist ein Browserspiel für die Couch: Bis zu vier Sofakissen-Helden räumen Zimmer für Zimmer eine Wohnung auf, an einem Gerät oder online.
Du kämpfst dich durch ${FLOORS} Ebenen vom Wohnzimmer bis zur Unterwasserwelt. Gegner lassen Verschlechterungen fallen: Wer sie trägt, kämpft schwächer, bekommt im Laden aber gutes Geld dafür.

**[▶ Jetzt spielen](${PLAY})** – läuft sofort im Browser, am Rechner und am Handy, ohne Anmeldung.

Dieses Wiki ist das Lexikon aus dem Spiel zum Nachschlagen: ${n('charaktere')} Charaktere, ${n('waffen')} Waffen, ${n('monster')} Monster, ${n('bosse')} Endgegner und alles, was du unterwegs findest.

**Schnell zu:** ${WIKI.map(w => `[${w.title}](${w.title})`).join(' · ')}

## So spielst du

1. Spiel öffnen, Charakter und Schwierigkeit wählen, starten.
2. Alle Gegner im Raum besiegen, dann durch die Tür. Zu mehreren geht es weiter, sobald alle an der Tür stehen.
3. Das Schild über der Tür zeigt, was kommt: Schwerter = Kampfraum, Stern = Spezialraum, Münze = Laden, Totenkopf = Endgegner.
4. Im Laden Verschlechterungen verkaufen und Waffen, Verbesserungen und Herzen kaufen.
5. Nach dem Endgegner kommt die nächste Ebene. Nach allen ${FLOORS} hast du gewonnen.

Steuerung, Mehrspieler und Tipps stehen in der [Anleitung auf der Startseite](${REPO}#so-gehts-los).

## Nachschlagen

${rows}
`;
}

const sidebar = () => `**[CouchFight-Wiki](Home)**\n\n${WIKI.map(w => `- [${w.title}](${w.title})` + w.groups.filter(g => g.title && w.groups.length > 1 && g.entries.length).map(g => `\n  - [${g.title}](${w.title}#${slug(g.title)})`).join('')).join('\n')}\n\n**[▶ Jetzt spielen](${PLAY})**\n\n[Anleitung](${REPO}#readme)\n`;
const footer = () => `Erzeugt aus dem Lexikon des Spiels (\`node tools/wiki/build.mjs\`). Änderungen bitte im Spiel, nicht hier. · [Spiel](${PLAY}) · [Quellcode](${REPO})\n`;

mkdirSync(dir, { recursive: true });
rmSync(join(dir, 'Level.md'), { force: true });           // frühere Fassung: alles auf einer Seite
writeFileSync(join(dir, 'Home.md'), homeMd());
writeFileSync(join(dir, '_Sidebar.md'), sidebar());
writeFileSync(join(dir, '_Footer.md'), footer());
WIKI.forEach((w, i) => writeFileSync(join(dir, w.title + '.md'), pageMd(w, i)));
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
