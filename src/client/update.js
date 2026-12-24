// Neue Version auf dem Server: Die Startseite kann bis zu 10 Minuten aus dem Browser-Cache kommen und zeigt dann den alten Stand.
// Beim Veröffentlichen legt die Action version.txt mit der Kennung des Ordners daneben (v-<Commit>). Weicht sie vom eigenen Ordner ab,
// lädt die Seite neu, sobald idle() ja sagt (Hauptmenü, kein Dialog offen) – eine laufende Runde wird nie unterbrochen.
// Lokal (Dev-Server, kein v-Ordner) passiert nichts.
const mine = (/\/(v-[0-9a-f]+)\/src\//.exec(import.meta.url) || [])[1];
const EVERY = 5 * 60000;

export function watchUpdates(idle) {
  if (!mine) return;
  let next = '';
  const check = () => fetch('./version.txt', { cache: 'no-store' })
    .then(r => (r.ok ? r.text() : ''))
    .then(t => { t = t.trim(); if (/^v-[0-9a-f]+$/.test(t) && t !== mine) next = t; }, () => {});
  check();
  setInterval(check, EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(() => {
    if (!next || !idle()) return;
    try {                                                  // höchstens ein Versuch je neuer Version, falls der Cache trotzdem den alten Stand liefert
      if (sessionStorage.getItem('cf-update') === next) return;
      sessionStorage.setItem('cf-update', next);
    } catch { return; }
    fetch(location.href, { cache: 'reload' }).then(r => { if (r.ok) location.reload(); }, () => {});   // Startseite am Cache vorbei holen
  }, 1000);
}
