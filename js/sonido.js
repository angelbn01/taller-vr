// Efectos generados al vuelo y voz del jefe de taller (audios de voz/, funcionan sin clave).
import { VOZ } from './contenido.js';

let ctx, voces = {}, sonando;
export const audio = () => (ctx ??= new AudioContext());
// Los audios se descargan y descodifican una sola vez
const cargas = {};
export const cargarVoz = (id) => (cargas[id] ??= fetch(`voz/${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`voz ${id}: ${r.status}`)))).then((b) => audio().decodeAudioData(b)).then((b) => (voces[id] = b)).catch(() => { delete cargas[id]; return null; }));
export function prepararSonido() {
  for (const id of Object.keys(VOZ)) cargarVoz(id);
  return audio().resume();
}
// La frase nueva corta la anterior; con "despues" espera a que termine.
let pedida, cola = [];
function decir(id, intentos = 15) {
  pedida = id;
  if (!voces[id]) { if (intentos) setTimeout(() => { if (pedida === id && !sonando) decir(id, intentos - 1); }, 200); else pedida = null; return; }
  const f = ctx.createBufferSource(); f.buffer = voces[id]; f.connect(ctx.destination); sonando = f;
  f.onended = () => { if (sonando !== f) return; sonando = null; pedida = null; if (cola.length) decir(cola.shift()); };
  f.start();
}
export function hablar(id, despues = false) {
  if (!ctx) return;
  if (despues && (sonando || pedida)) { cola.push(id); return; }
  cola = [];
  if (sonando) { const f = sonando; sonando = null; f.stop(); }
  decir(id);
}
export function callar() { cola = []; pedida = null; if (sonando) { const f = sonando; sonando = null; f.stop(); } }

function tono(f, dur, { tipo = 'sine', v = 0.15, a = 0, hasta = f } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + a;
  o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
export const sonido = {
  bien() { tono(660, 0.12); tono(990, 0.22, { a: 0.1 }); },
  mal() { tono(200, 0.22, { tipo: 'square', v: 0.06, hasta: 140 }); },
  clic() { tono(1200, 0.04, { tipo: 'triangle' }); },
  coger() { tono(320, 0.05, { tipo: 'triangle', hasta: 480 }); },
  foto() { tono(2400, 0.03, { tipo: 'square', v: 0.07 }); tono(1500, 0.05, { tipo: 'square', v: 0.07, a: 0.07 }); },
  golpe() { tono(140, 0.06, { tipo: 'sawtooth', v: 0.16, hasta: 70 }); tono(1900, 0.02, { tipo: 'square', v: 0.04 }); },
  posar() { tono(110, 0.18, { tipo: 'triangle', v: 0.35, hasta: 55 }); },
};
