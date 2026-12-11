// Taktgeber in einem Worker. Browser halten requestAnimationFrame an und bremsen Timer auf einen Takt je
// Sekunde, sobald ein Fenster im Hintergrund liegt. Timer in einem Worker laufen weiter. Im Netzspiel treibt
// dieser Takt deshalb das Spiel an, solange das Fenster nicht sichtbar ist.
setInterval(() => postMessage(0), 1000 / 60);
