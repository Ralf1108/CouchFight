// Vollbild-Knopf oben rechts. Ein echtes HTML-Element und kein gezeichneter Knopf: Browser erlauben Vollbild
// nur direkt aus einem Klick oder Tipp heraus, die Canvas-Eingaben werden aber erst im nächsten Bild ausgewertet.
const root = document.documentElement;
const request = root.requestFullscreen || root.webkitRequestFullscreen;
const exit = document.exitFullscreen || document.webkitExitFullscreen;
const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

// Platz, den die Anzeige oben rechts für den Knopf frei lässt (0, wenn der Browser kein Vollbild kann, z. B. iPhone)
export const FS_PAD = request && exit ? 40 : 0;

const ICON_ENTER = 'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5';
const ICON_EXIT = 'M8 3v5H3M21 8h-5V3M16 21v-5h5M3 16h5v5';

export function initFullscreen(btn) {
  if (!FS_PAD) return;
  const path = btn.querySelector('path');
  const update = () => {
    path.setAttribute('d', active() ? ICON_EXIT : ICON_ENTER);
    btn.title = active() ? 'Vollbild verlassen' : 'Vollbild';
    btn.setAttribute('aria-label', btn.title);
  };
  btn.addEventListener('click', () => {
    try {
      const r = active() ? exit.call(document) : request.call(root);
      if (r && r.catch) r.catch(() => {});
    } catch { /* vom Browser abgelehnt */ }
    btn.blur();                                   // sonst löst die Leertaste (Sprint) den Knopf erneut aus
  });
  document.addEventListener('fullscreenchange', update);
  document.addEventListener('webkitfullscreenchange', update);
  update();
  btn.hidden = false;
}
