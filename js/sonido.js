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
// Una instrucción nueva corta a la anterior, que ya no sirve. Las explicaciones y las felicitaciones se oyen siempre enteras: lo siguiente espera su turno.
const ENTERA = /^(o_|c_|f_|r_|z_entra|final|q_solucion|.*_bien$|.*_fin($|_))/;
let pedida, cola = [];
function decir(id, intentos = 15) {
  pedida = id;
  if (!voces[id]) { if (intentos) setTimeout(() => { if (pedida === id && !sonando) decir(id, intentos - 1); }, 200); else { pedida = null; if (cola.length) decir(cola.shift()); } return; }
  const f = ctx.createBufferSource(); f.buffer = voces[id]; f.connect(ctx.destination); sonando = f;
  f.onended = () => { if (sonando !== f) return; sonando = null; pedida = null; if (cola.length) decir(cola.shift()); };
  f.start();
}
export function hablar(id, despues = false) {
  if (!ctx) return;
  if ((sonando || pedida) && (despues || ENTERA.test(pedida))) { cola = cola.filter((k) => k !== id && ENTERA.test(k)); cola.push(id); return; }
  cola = [];
  if (sonando) { const f = sonando; sonando = null; f.stop(); }
  decir(id);
}
export const hablando = () => !!(sonando || pedida || cola.length);
export function callar() { cola = []; pedida = null; if (sonando) { const f = sonando; sonando = null; f.stop(); } }

function tono(f, dur, { tipo = 'sine', v = 0.15, a = 0, hasta = f } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + a;
  o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
let aire; function soplo(dur, desde, hasta, v, a = 0) { // ruido filtrado: persiana y entrada en el taller
  if (!ctx) return; if (!aire) { aire = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const x = aire.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const f = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + a; f.buffer = aire; f.loop = true; q.type = 'bandpass'; q.Q.value = 0.8; q.frequency.setValueAtTime(desde, t); q.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + dur); f.connect(q).connect(g).connect(ctx.destination); f.start(t); f.stop(t + dur);
}
export const sonido = {
  enciende() { tono(220, 0.35, { v: 0.08, hasta: 880 }); tono(1320, 0.3, { v: 0.05, a: 0.3 }); },
  persiana() { soplo(1.7, 160, 420, 0.22); for (let i = 0; i < 15; i++) tono(95 + (i % 3) * 14, 0.05, { tipo: 'square', v: 0.035, a: i * 0.11 }); tono(70, 0.25, { tipo: 'triangle', v: 0.3, a: 1.65, hasta: 45 }); },
  entrar() { soplo(2.6, 120, 1500, 0.3); for (const [f, a] of [[196, 0], [294, 0.35], [392, 0.7], [588, 1.1], [784, 1.6]]) tono(f, 2.2 - a * 0.5, { v: 0.07, a }); },
  bien() { tono(660, 0.12); tono(990, 0.22, { a: 0.1 }); },
  mal() { tono(200, 0.22, { tipo: 'square', v: 0.06, hasta: 140 }); },
  rebobina() { soplo(0.9, 1800, 200, 0.16); for (let i = 0; i < 7; i++) tono(1100 - i * 120, 0.06, { tipo: 'triangle', v: 0.06, a: i * 0.09 }); },
  clic() { tono(1200, 0.04, { tipo: 'triangle' }); },
  coger() { tono(320, 0.05, { tipo: 'triangle', hasta: 480 }); },
  foto() { tono(2400, 0.03, { tipo: 'square', v: 0.07 }); tono(1500, 0.05, { tipo: 'square', v: 0.07, a: 0.07 }); },
  golpe() { tono(140, 0.06, { tipo: 'sawtooth', v: 0.16, hasta: 70 }); tono(1900, 0.02, { tipo: 'square', v: 0.04 }); },
  posar() { tono(110, 0.18, { tipo: 'triangle', v: 0.35, hasta: 55 }); },
};
