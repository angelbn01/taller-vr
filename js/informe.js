// Lo que queda de cada partida: la puntuación y el informe que se lee en central.html. Nunca lleva audio.
import { TRABAJOS, BUZON } from './contenido.js';

export const INFORMES = 'rodi.informes', PENDIENTES = 'rodi.pendientes', QUIEN = 'rodi.quien';
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
export const informes = () => leer(INFORMES);
const suma = (ids) => TRABAJOS.filter((t) => ids.includes(t.id)).reduce((s, t) => s + t.precio, 0), NECESARIOS = TRABAJOS.filter((t) => t.necesario).map((t) => t.id);

// Revisión 40 · charla 40 · cuestionario 20. Sin charla, solo cuentan las otras dos partes.
export function puntuar(p) {
  const c = p.charla, menos = (max, fallos, cada) => Math.max(0, max - fallos * cada), sobra = p.trabajos.some((t) => !NECESARIOS.includes(t));
  const revision = Math.max(0, menos(15, p.fallosHerramienta, 3) + menos(15, Math.max(0, p.fotos.neumatico + p.fotos.pastilla - 2), 3) + menos(10, p.fallosUrgencia.neumatico + p.fallosUrgencia.pastilla, 4) - (sobra ? 5 : 0)); // vender algo innecesario resta
  let charla = null; if (c) { const cuentan = (c.puntos || []).filter((x) => x.resultado === 'si' || x.resultado === 'no'), todo = cuentan.reduce((s, x) => s + x.peso, 0), falla = (c.puntos || []).some((x) => !x.resultado);
    charla = todo && !falla ? Math.round((40 * cuentan.filter((x) => x.resultado === 'si').reduce((s, x) => s + x.peso, 0)) / todo) : 10 * Object.values(c.criterios).filter(Boolean).length; } // si no llega la valoración, valen las cuatro preguntas de Marta
  const q = p.quiz || [], cuestionario = q.length ? Math.round((20 * q.reduce((s, x) => s + x.puntos, 0)) / (5 * q.length)) : 0;
  return { revision, charla, cuestionario, total: revision + (charla ?? 0) + cuestionario, sobre: c ? 100 : 60, aceptado: c ? suma({ acepta_todo: NECESARIOS, solo_neumaticos: ['neumaticos'] }[c.decision] || []) : 0, ofrecido: suma(p.trabajos), necesario: suma(NECESARIOS) };
}
export function hacerInforme(p, caso, minutos) {
  const c = p.charla && { ...p.charla, valora: p.valorado || null };
  return { v: 1, id: p.id, fecha: p.fecha, quien: localStorage.getItem(QUIEN) || '', examen: p.examen, minutos: +minutos.toFixed(1), puntos: puntuar(p), revision: { ...caso, fotos: p.fotos, fallosUrgencia: p.fallosUrgencia, fallosHerramienta: p.fallosHerramienta, trabajos: p.trabajos }, charla: c, quiz: p.quiz || [], firmado: !!p.firmado };
}
// Se guarda al llegar al final y otra vez cuando llega la valoración; solo entonces se envía.
export function archivar(i, completo) {
  const mete = (k, max) => { let l = [...leer(k).filter((x) => x.id !== i.id), i].slice(-max); for (;;) try { localStorage.setItem(k, JSON.stringify(l)); return; } catch { if (l.length < 2) return; l = l.slice(1); } }; // sin sitio: se van los más antiguos
  mete(INFORMES, 80); if (completo && BUZON.url) { mete(PENDIENTES, 80); enviar(); }
}
let enviando = null;
export const enviar = () => (enviando ??= (async () => { // si no hay red, se intenta otra vez al abrir la web
  if (!BUZON.url) return 0; let n = 0;
  for (const i of leer(PENDIENTES)) {
    const r = await fetch(BUZON.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ que: 'resultado', informe: i }), signal: AbortSignal.timeout(20000) });
    if (!r.ok || !(await r.json()).bien) break; n++; localStorage.setItem(PENDIENTES, JSON.stringify(leer(PENDIENTES).filter((x) => x.id !== i.id)));
  }
  return n;
})().catch((e) => { console.warn('buzón:', e.message); return 0; }).finally(() => { enviando = null; }));
