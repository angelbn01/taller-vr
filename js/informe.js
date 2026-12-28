// Lo que queda de cada partida: la puntuación y el informe que se lee en central.html. Nunca lleva audio.
import { TRABAJOS, BUZON, PASOS, PRUEBAS, DECISIONES } from './contenido.js';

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
  return { v: 1, id: p.id, fecha: p.fecha, quien: localStorage.getItem(QUIEN) || '', examen: p.examen, minutos: +minutos.toFixed(1), puntos: puntuar(p), revision: { ...caso, fotos: p.fotos, fallosUrgencia: p.fallosUrgencia, fallosHerramienta: p.fallosHerramienta, trabajos: p.trabajos }, charla: c, quiz: p.quiz || [], firmado: !!p.firmado, repite: !!p.repite, pasos: p.pasos || [], errores: p.errores || [] };
}
// El informe repartido en las pestañas de la hoja de Google. Cada clave es el título de una columna; si falta alguna, la hoja la crea.
const ENSENA = { neumatico: 'Foto del neumático', pastilla: 'Foto de las pastillas', precio: 'Presupuesto' }, siNo = (x) => (x ? 'Sí' : 'No'), reloj = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export function enPestanas(i) {
  if (i.de) { const s = i.segundo, f = { Partida: i.id, Fecha: i.fecha, Persona: i.quien || 'Sin código', Personaje: i.personaje, Minuto: 'Segundo intento' }; return { 'Conversación': [{ ...f, Orden: 1, 'Quién': 'Marta', 'Qué dice': s.ella }, { ...f, Orden: 2, 'Quién': 'Mecánico', 'Qué dice': s.ahora }, { ...f, Orden: 3, 'Quién': 'Marta', 'Qué dice': s.responde, Cambio: s.cambio, 'Por qué cambia': s.por }] }; }
  const c = i.charla, v = c?.valora, b = { Partida: i.id, Fecha: i.fecha, Persona: i.quien || 'Sin código', Personaje: c?.nombre || 'Sin charla' }, L = c?.lineas || [];
  const pasos = new Map(); for (const p of i.pasos || []) if (PASOS[p.n]) { const o = pasos.get(p.n) || { s: 0, mal: [] }; o.s += p.s || 0; pasos.set(p.n, o); } for (const e of i.errores || []) pasos.get(e.n)?.mal.push(e.t);
  return {
    Partidas: [{ ...b, Nota: i.puntos.total, 'Nota máxima': i.puntos.sobre, 'Revisión (de 40)': i.puntos.revision, 'Charla (de 40)': i.puntos.charla ?? '', 'Cuestionario (de 20)': i.puntos.cuestionario, 'Decisión': c ? DECISIONES[c.decision] || '' : '', 'Motivo de Marta': c?.motivo || '', 'Mejor final conseguido': c ? siNo(c.decision === c.bueno) : '',
      'Confianza al empezar': c?.confianza?.[0] ?? '', 'Confianza al terminar': c?.confianza?.at(-1) ?? '', 'Enseñó': (c?.ensenado || []).map((k) => ENSENA[k]).join(', '), 'Lo que descubrió': (c?.descubierto || []).join(' / '), 'Lo que no descubrió': (c?.oculto || []).join(' / '),
      'Lo mejor': v?.bien || '', 'A mejorar': v?.mejorar || '', 'Dijo': v?.mejor ? v.dijiste : '', 'Mejor así': v?.dijiste ? v.mejor : '', 'Presupuesto que preparó': i.revision.trabajos.map((k) => TRABAJOS.find((t) => t.id === k)?.nombre).filter(Boolean).join(', '), 'Aceptado (€)': i.puntos.aceptado, 'Necesario (€)': i.puntos.necesario,
      Minutos: i.minutos, 'Minutos de charla': c ? +(c.segundos / 60).toFixed(1) : '', 'Con consejos': siNo(c?.consejos), 'Modo examen': siNo(i.examen), Firmado: siNo(i.firmado), 'Repite solo la charla': siNo(i.repite) }],
    'Evaluación': (c?.puntos || []).map((p) => ({ ...b, Punto: p.texto, Resultado: { si: 'Sí', no: 'No', no_aplica: 'No se dio' }[p.resultado] || 'Sin valorar', Vale: p.peso, 'Por qué': p.prueba || '' })),
    'Conversación': L.map((l, n) => { const antes = L.slice(0, n).findLast((x) => x.c !== undefined)?.c; return { ...b, Orden: n + 1, Minuto: reloj(l.s), 'Quién': l.quien, 'Qué dice': l.t || '(sin hablar)', 'Enseña en la tablet': ENSENA[l.ve] || '', Confianza: l.c ?? '', Cambio: l.c === undefined || antes === undefined ? '' : l.c - antes, 'Por qué cambia': l.por || '' }; }),
    Cuestionario: i.repite ? [] : i.quiz.map((q) => ({ ...b, Prueba: PRUEBAS.find((p) => p.id === q.id)?.titulo || q.id, Puntos: q.puntos, 'Puntos máximos': 5, Fallos: q.fallos, 'Respuestas equivocadas': (q.mal || []).join(' / '), 'Respuesta correcta': q.buena || '', 'La acertó': siNo(q.puntos > 0) })),
    'Revisión': [...pasos].filter(([n]) => n < 8).map(([n, o]) => ({ ...b, Paso: PASOS[n], Segundos: Math.round(o.s), Fallos: o.mal.length, 'Qué falló': [...new Set(o.mal)].join(' / ') })),
  };
}
// Se guarda al llegar al final y otra vez cuando llega la valoración; solo entonces se envía a la hoja de Google.
const vivos = new Map(), oyentes = new Set(); // vivos: también en memoria, por si el navegador se queda sin sitio
const mete = (k, i, max) => { let l = [...leer(k).filter((x) => x.id !== i.id), i].slice(-max); for (;;) try { localStorage.setItem(k, JSON.stringify(l)); return; } catch { if (l.length < 2) return; l = l.slice(1); } }; // sin sitio: se van los más antiguos
const cola = () => (BUZON.url ? [...leer(PENDIENTES).filter((x) => !vivos.has(x.id)), ...vivos.values()] : []);
export const porGuardar = () => cola().length, guardado = (id) => !cola().some((x) => x.id === id);
export const alGuardar = (f) => { oyentes.add(f); }; // avisa al empezar a guardar y al acabar, bien o mal
export function archivar(i, completo) {
  mete(INFORMES, i, 80); if (!BUZON.url) return;
  const j = { ...i, espera: completo ? 0 : Date.now() }; vivos.set(j.id, j); mete(PENDIENTES, j, 80); if (completo) enviar(); // sin valoración espera un poco: si se cierra la web antes, se envía así la próxima vez
}
// El segundo intento llega con la partida ya guardada: va aparte, unido a ella por «de», y no cambia la nota
export function archivarSegundo(id, segundo) {
  const i = leer(INFORMES).find((x) => x.id === id); if (!i) return; mete(INFORMES, { ...i, segundo }, 80); if (!BUZON.url) return;
  const j = { v: 1, id: `${id}-2`, de: id, fecha: new Date().toISOString(), quien: i.quien, personaje: i.charla?.nombre || '', puntos: {}, segundo }; vivos.set(j.id, j); mete(PENDIENTES, j, 80); enviar();
}
async function mandar({ espera, ...i }) {
  const r = await fetch(BUZON.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ que: 'resultado', informe: i, pestanas: enPestanas(i) }), signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`error ${r.status}`); const d = await r.json(); if (!d.bien) console.warn('buzón:', d.error); return !!d.bien;
}
let enviando = null, otra = 0;
const avisa = () => { for (const f of oyentes) f({ enviando: !!enviando, faltan: porGuardar() }); };
// Un resultado solo sale de la cola cuando Google contesta que lo ha guardado. Si algo falla, se repite solo cada 15 segundos; la hoja descarta los repetidos.
export const enviar = () => {
  if (enviando) return enviando; clearTimeout(otra); const vistos = new Set(); let n = 0;
  const toca = () => cola().find((x) => !vistos.has(x.id) && !(x.espera && Date.now() - x.espera < 120000)); if (!toca()) { if (porGuardar()) otra = setTimeout(enviar, 15000); return Promise.resolve(0); }
  enviando = (async () => {
    for (let i; (i = toca()); ) { vistos.add(i.id); if (await mandar(i)) { n++; vivos.delete(i.id); localStorage.setItem(PENDIENTES, JSON.stringify(leer(PENDIENTES).filter((x) => x.id !== i.id))); } }
  })().catch((e) => { console.warn('buzón:', e.message); }).then(() => { enviando = null; if (porGuardar()) otra = setTimeout(enviar, 15000); avisa(); return n; });
  avisa(); return enviando;
};
