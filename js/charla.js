// Las reglas de la conversación, sin gráficos ni sonido: personajes de marta.md, confianza, criterios, qué puede decidir Marta y qué se evalúa.
import { preguntarAMarta } from './ia.js';
import { TRABAJOS, OBJETOS, BUZON } from './contenido.js';

export const MINUTOS = 4, CRITERIOS = ['entiende', 'cree', 'le_importa', 'puede_pagar'];
export const CARAS = { neutra: 'Normal', desconfiada: 'Seria, desconfiada', duda: 'Con dudas, incómoda', convencida: 'Sonriente' };
export const FINALES = { acepta_todo: 'Acepta los neumáticos y los frenos', solo_neumaticos: 'Solo los neumáticos', se_lo_piensa: 'Se lo piensa, bien informada' };
// Quién comprueba cada punto de la evaluación: la IA leyendo la charla o el propio juego, que sabe qué se enseñó y cuándo.
export const COMPRUEBA = {
  ia: 'La IA, leyendo la conversación', foto: 'El juego: enseñó alguna foto', foto_antes_precio: 'El juego: enseñó una foto antes de decir el precio',
  presupuesto: 'El juego: enseñó el presupuesto', secreto: 'El juego: descubrió algo que Marta no contaba', sin_sobrantes: 'El juego: no ofreció trabajos innecesarios', buen_final: 'El juego: consiguió el mejor final posible',
};

// ---------- Personajes: se leen y se escriben en el mismo formato, marta.md ----------
const CAMPOS = { 'Frase inicial': 'hola', 'Cara al llegar': 'cara', 'Confianza inicial': 'inicial', 'Situación': 'situacion', 'Máximo': 'maximo', 'Cómo decide': 'decide', 'Buen resultado': 'bueno',
  // Los mismos campos con el nombre que tienen en la hoja de Google
  'Lo primero que dices': 'hola', 'Confianza al llegar': 'inicial', 'Cómo eres y cómo actúas': 'situacion', 'Dinero máximo': 'maximo', 'Qué te convence': 'decide', 'El mejor final posible': 'bueno', 'Qué te preocupa': 'preocupa', 'Sale en las partidas': 'activa', 'Le preocupa': 'preocupa', 'Activa': 'activa' };
export const CUANTAS = 4; // preguntas y secretos por personaje: los que caben en la hoja
const igual = (t) => String(t).normalize('NFD').replace(/[^\w ]/g, '').toLowerCase().trim(), clave = (o, v) => (v in o ? v : Object.keys(o).find((k) => igual(o[k]) === igual(v))); // admite el nombre corto o el texto que se lee en la hoja
const VACIAS = 'cuando desde hasta porque tienes puedes quieres sobre entre tambien ahora mismo estas vuestro vuestra nunca siempre'.split(' ');
export function nombreSecreto(f, t) { const b = igual(t).split(/\s+/).filter((x) => x.length > 3 && !VACIAS.includes(x)).slice(0, 2).join('_') || 'secreto'; let n = b, i = 2; while (f.secretos[n] !== undefined) n = `${b}_${i++}`; return n; }
export function leerGuion(t) {
  const partes = t.replace(/\r/g, '').split(/^## /m).slice(1), cuerpo = (n) => (partes.find((p) => p.startsWith(n)) || '').replace(/^.*\n?/, '').trim(), fichas = {}, puntos = [];
  for (const p of partes) {
    const [, n, nombre] = /^Ficha (\d+) · (.+)/.exec(p) || []; if (!n) continue;
    const f = (fichas[n] = { n: +n, nombre: nombre.trim(), hola: 'Hola.', situacion: '', decide: '', secretos: {}, preguntas: [], preocupa: [], activa: true, cara: 'neutra', inicial: 40, maximo: 300, bueno: 'acepta_todo' });
    for (const [, k, v] of p.matchAll(/^- ([^:]+): (.*)$/gm)) {
      const s = /^Secreto (\w+)$/.exec(k), r = /^Respuesta ideal \d+$/.test(k); if (!v.trim()) continue;
      if (s) f.secretos[s[1]] = v; else if (/^Solo lo cuentas si te preguntan \d+$/.test(k)) f.secretos[nombreSecreto(f, v)] = v.trim(); else if (/^Pregunta \d+$/.test(k)) f.preguntas.push({ q: v.trim(), r: '' }); else if (r) { if (f.preguntas.length) f.preguntas.at(-1).r = v.trim(); } else if (k === 'Pregunta') { const [q, r = ''] = v.split('=>'); f.preguntas.push({ q: q.trim(), r: r.trim() }); }
      else if (CAMPOS[k] === 'preocupa') f.preocupa = v.split(',').map((x) => clave(OBJETOS, x.trim())).filter(Boolean).slice(0, 3); else if (CAMPOS[k] === 'activa') f.activa = !/^(no|false)/i.test(v); else if (CAMPOS[k]) f[CAMPOS[k]] = v.trim();
    }
    f.maximo = parseFloat(f.maximo) || 0; f.inicial = Math.max(0, Math.min(100, parseFloat(f.inicial) || 0)); f.cara = clave(CARAS, f.cara) || 'neutra'; f.bueno = clave(FINALES, f.bueno) || 'acepta_todo';
  }
  for (const [, peso, quien, texto] of cuerpo('Evaluación').matchAll(/^- Punto \((\d+), ([^)]+)\): (.+)$/gm)) puntos.push({ texto: texto.trim(), peso: +peso, quien: clave(COMPRUEBA, quien) || 'ia' });
  return { comun: cuerpo('Instrucciones'), extra: cuerpo('Para todas las Martas'), fichas, puntos };
}
const linea = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
export function escribirGuion(G) {
  const f = Object.values(G.fichas).map((f) => [`## Ficha ${f.n} · ${linea(f.nombre)}\n`, `- Frase inicial: ${linea(f.hola)}`, `- Cara al llegar: ${f.cara}`, `- Confianza inicial: ${f.inicial}`, `- Situación: ${linea(f.situacion)}`,
    ...f.preguntas.filter((p) => linea(p.q)).map((p) => `- Pregunta: ${linea(p.q).replaceAll('=>', '')}${linea(p.r) ? ' => ' + linea(p.r) : ''}`), ...Object.entries(f.secretos).filter(([, v]) => linea(v)).map(([k, v]) => `- Secreto ${k}: ${linea(v)}`),
    `- Máximo: ${f.maximo}`, `- Cómo decide: ${linea(f.decide)}`, `- Buen resultado: ${f.bueno}`, `- Le preocupa: ${f.preocupa.join(', ')}`, `- Activa: ${f.activa ? 'sí' : 'no'}`].join('\n'));
  return ['# Marta\n\nPersonajes y evaluación, escritos desde central.html.', `## Instrucciones\n\n${G.comun}`, ...(linea(G.extra) ? [`## Para todas las Martas\n\n${G.extra.trim().replace(/^#+/gm, '')}`] : []), ...f, `## Evaluación\n\n${G.puntos.filter((p) => linea(p.texto)).map((p) => `- Punto (${p.peso}, ${p.quien}): ${linea(p.texto)}`).join('\n')}`].join('\n\n') + '\n';
}
// Lo mismo, en filas para la hoja de Google: cada clave es el título de una columna
export function enFilas(G) {
  const personajes = Object.values(G.fichas).map((f) => { const S = Object.values(f.secretos).filter(linea), P = f.preguntas.filter((p) => linea(p.q)), o = { 'Nº': f.n, Nombre: linea(f.nombre), 'Sale en las partidas': f.activa ? 'Sí' : 'No', 'Cómo eres y cómo actúas': linea(f.situacion), 'Lo primero que dices': linea(f.hola), 'Cara al llegar': CARAS[f.cara], 'Confianza al llegar': f.inicial };
    for (let i = 0; i < CUANTAS; i++) { o[`Pregunta ${i + 1}`] = linea(P[i]?.q); o[`Respuesta ideal ${i + 1}`] = linea(P[i]?.r); } for (let i = 0; i < CUANTAS; i++) o[`Solo lo cuentas si te preguntan ${i + 1}`] = linea(S[i]);
    return Object.assign(o, { 'Dinero máximo': f.maximo, 'Qué te convence': linea(f.decide), 'El mejor final posible': FINALES[f.bueno], 'Qué te preocupa': f.preocupa.map((k) => OBJETOS[k]).filter(Boolean).join(', ') }); });
  return { personajes, puntos: G.puntos.filter((p) => linea(p.texto)).map((p) => ({ Punto: linea(p.texto), Vale: p.peso, 'Quién lo comprueba': COMPRUEBA[p.quien] })), extra: (G.extra || '').trim() };
}
// Señales de que un texto no está escrito hablándole a Marta de tú
export const noEsDeTu = (t) => /(^|[^\p{L}«"])(soy|estoy|tengo|vengo|llego|quiero|necesito|marta (es|está|tiene|llega|viene|quiere)|ella|es una (persona|clienta|mujer|chica)|se va|le (preocupa|molesta) |llega (con|fría|tarde|enfadada)|cobra |confía|está (enfadada|nerviosa|cansada|incómoda))(?=[^\p{L}]|$)/iu.test(String(t).replace(/["«“][^"»”]*["»”]/g, '').replace(/^/, ' '));

// De dónde salen los personajes: siempre de la hoja de Google, si está puesta. Sin hoja, los elegidos en este aparato o los publicados con el juego.
// Las reglas comunes son siempre las publicadas: así ningún personaje puede quitar los límites de Marta.
export const AQUI = 'rodi.personajes';
const vale = (G) => Object.values(G.fichas).some((f) => f.activa);
let guion = null, nuevo = null;
export const publicados = () => fetch('marta.md', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(`marta.md: ${r.status}`); return r.text(); }).then(leerGuion);
// Se espera a Google lo que haga falta: tres intentos antes de decir que no se puede
export async function leerHoja() {
  for (let k = 1; ; k++) try {
    const r = await fetch(`${BUZON.url}?que=personajes&t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(25000) }), t = await r.text();
    if (!r.ok || !t.includes('## Ficha ')) throw new Error('la hoja de Google no contesta o no tiene personajes'); return t;
  } catch (e) { if (k === 3) throw e; await new Promise((ok) => setTimeout(ok, 1500 * k)); }
}
async function buscarGuion() {
  const [base, texto] = await Promise.all([publicados(), BUZON.url ? leerHoja() : localStorage.getItem(AQUI)]), G = texto && leerGuion(texto);
  if (G && vale(G)) return { ...G, comun: base.comun, puntos: G.puntos.length ? G.puntos : base.puntos, origen: BUZON.url ? 'central' : 'aqui' };
  if (BUZON.url) throw new Error('en la hoja de Google no hay ningún personaje con «Sale en las partidas» en Sí');
  return { ...base, origen: 'publicados' };
}
export const cargarGuion = () => (guion ??= buscarGuion().catch((e) => { guion = null; throw e; }));
// Al empezar otra partida se vuelve a mirar la hoja, por si central ha cambiado algo. Si falla, sigue lo último que se leyó de ella.
export const refrescarGuion = () => (nuevo ??= buscarGuion().then((G) => { guion = Promise.resolve(G); return G; }, () => cargarGuion()).finally(() => { nuevo = null; }));
export const activas = (G) => Object.values(G.fichas).filter((f) => f.activa);

// ---------- La conversación ----------
const suma = (ids) => TRABAJOS.filter((t) => ids.includes(t.id)).reduce((s, t) => s + t.precio, 0);
const PRECIO = /\b(180|110|290|315)\b|ciento ochenta|ciento diez|doscient[oa]s noventa|trescient[oa]s quince/i; // nuestros precios, no los de otro taller
export class Charla {
  constructor(G, n, trabajos) {
    const f = (this.f = G.fichas[n]); this.puntos = G.puntos; this.trabajos = trabajos; this.confianza = f.inicial; this.criterios = Object.fromEntries(CRITERIOS.map((k) => [k, false])); this.visto = new Set(); this.secretos = new Set();
    this.mensajes = []; this.lineas = [{ quien: 'Marta', t: f.hola, s: 0, c: f.inicial }]; this.curva = [f.inicial]; this.turnos = 0; this.pasos = 0; this.decision = null; this.motivo = ''; this.saltos = 0; this.foto = this.precio = null; this.momentos = [];
    const preguntas = f.preguntas.length ? `\nPreguntas tuyas de hoy. Hazlas con tus palabras cuando vengan a cuento, de una en una; si ya te lo han aclarado o ya has decidido, no las hagas:\n${f.preguntas.map((p) => `- ${p.q}`).join('\n')}` : '';
    this.sistema = `${G.comun}\n\nTU SITUACIÓN HOY (te describe a ti: eres tú, aunque alguna frase esté escrita en primera o en tercera persona)\n${f.situacion}${G.extra ? `\n\nADEMÁS, SIEMPRE\n${G.extra}` : ''}${preguntas}\nTus secretos (nombre corto: contenido):\n${Object.entries(f.secretos).map(([k, v]) => `- ${k}: ${v}`).join('\n') || '- ninguno'}\nDinero máximo que puedes gastar hoy: ${f.maximo} euros.\nCómo decides: ${f.decide}\nLos LÍMITES y las reglas de DECISIÓN de arriba mandan siempre sobre tu situación.\n\nYa has saludado diciendo: "${f.hola}"`;
    const nec = TRABAJOS.filter((t) => t.necesario && trabajos.includes(t.id)).map((t) => t.id); this.completo = nec.length === 2; this.cabeTodo = this.completo && suma(nec) <= f.maximo; this.cabenNeumaticos = trabajos.includes('neumaticos') && suma(['neumaticos']) <= f.maximo;
  }
  // El código manda: Marta solo puede elegir entre lo que cuadra con los criterios, el precio y la confianza.
  posibles(cierre = false) {
    const p = ['se_va']; if (this.repaso || (this.turnos < 2 && !cierre)) return p;
    p.push('se_lo_piensa'); if (this.cabenNeumaticos && this.confianza >= 25) p.push('solo_neumaticos');
    if (this.cabeTodo && this.confianza >= 60 && CRITERIOS.every((k) => this.criterios[k])) p.push('acepta_todo');
    return p;
  }
  // tablet: { que, ve } → descripción de la pantalla y si Marta la está viendo
  async turno({ texto, tablet = null, segundos = 0, cierre = false }, alDecir) {
    const antes = { texto, tablet, segundos, cierre, confianza: this.confianza, criterios: { ...this.criterios }, visto: [...this.visto], secretos: [...this.secretos], turnos: this.turnos, pasos: this.pasos, foto: this.foto, precio: this.precio, m: this.mensajes.length, l: this.lineas.length };
    // El precio cuenta desde que lo ve o lo oye: si no, no podría aceptar en el mismo turno en que se lo dices
    if (this.cabeTodo && ((tablet?.ve && tablet.id === 'precio') || /\b290\b|doscient[oa]s noventa/i.test(texto || ''))) this.criterios.puede_pagar = true;
    const p = this.posibles(cierre), falta = CRITERIOS.filter((k) => !this.criterios[k]), si = CRITERIOS.filter((k) => this.criterios[k]), paso = ++this.pasos;
    if (tablet?.ve && tablet.prueba) { this.visto.add(tablet.id); this.foto ??= paso; } if ((tablet?.ve && tablet.id === 'precio') || PRECIO.test(texto || '')) this.precio ??= paso;
    const m = `[ESTADO, solo para ti. Confianza: ${this.confianza} de 100. Criterios conseguidos: ${si.join(', ') || 'ninguno'}. Te faltan: ${falta.join(', ') || 'ninguno'}. Secretos ya contados: ${[...this.secretos].join(', ') || 'ninguno'}. Decisiones posibles en este turno: ${p.join(', ')}${cierre ? '. SE ACABA EL TIEMPO: decide ahora una de ellas y despídete' : ', o null para seguir hablando'}.${p.includes('acepta_todo') ? '' : ' En este turno NO puedes aceptar las pastillas de freno: no digas que te lo llevas todo.'}${this.criterios.puede_pagar ? ' El total te lo puedes permitir: si dices que no a algo, que sea por otro motivo.' : ''} Llevas ${Math.floor(segundos / 60)} min y ${Math.round(segundos % 60)} s de charla.]\n[TABLET: ${tablet?.ve ? `te enseña ahora mismo esto: ${tablet.que}` : 'el mecánico la tiene para él; tú no ves la pantalla'}.]\n${texto ? `El mecánico dice: «${texto}»` : cierre ? 'El mecánico se queda callado.' : 'El mecánico no dice nada: te acaba de girar la tablet para que la mires.'}`;
    const { datos, json } = await preguntarAMarta(this.sistema, [...this.mensajes, { role: 'user', content: m }], alDecir, p, cierre), s0 = Math.round(segundos), ve = tablet?.ve ? tablet.id : null;
    this.mensajes.push({ role: 'user', content: m }, { role: 'assistant', content: json }); if (texto) this.turnos++; if (texto || ve) this.lineas.push({ quien: 'Mecánico', t: texto || '', s: s0, ve });
    // Si en este turno ha conseguido algo de verdad (un criterio o un secreto), la confianza sube al menos 7: la IA a veces es tacaña
    const nuevo = CRITERIOS.some((k) => datos.criterios[k] && !this.criterios[k] && (k !== 'cree' || this.visto.size)) || Object.keys(this.f.secretos).some((k) => !this.secretos.has(k) && (datos.secreto_revelado || '').toLowerCase().includes(k.toLowerCase())); if (nuevo && datos.cambio_confianza >= 0) datos.cambio_confianza = Math.max(7, datos.cambio_confianza);
    this.confianza = Math.max(0, Math.min(100, this.confianza + datos.cambio_confianza)); this.curva.push(this.confianza); this.momentos.push({ ...antes, cambio: this.confianza - antes.confianza, por: datos.motivo });
    this.lineas.push({ quien: 'Marta', t: datos.respuesta, s: s0, c: this.confianza, por: datos.motivo });
    for (const k of CRITERIOS) if (datos.criterios[k] && (k !== 'cree' || this.visto.size) && (k !== 'puede_pagar' || this.cabeTodo)) this.criterios[k] = true;
    const s = Object.keys(this.f.secretos).sort((a, b) => b.length - a.length).find((k) => (datos.secreto_revelado || '').toLowerCase().includes(k.toLowerCase())); datos.secreto_revelado = s || null; if (s) this.secretos.add(s);
    if (datos.decision && !p.includes(datos.decision)) { this.saltos++; datos.decision = null; }
    if (datos.decision) { this.decision = datos.decision; this.motivo = datos.motivo_decision || datos.respuesta; }
    return datos;
  }
  // Para repetir al final el momento que más costó: donde más bajó la confianza o, si no bajó, la frase que el jefe habría dicho de otra manera
  clave(dijiste) {
    const L = this.momentos.filter((m) => m.texto && !m.cierre); if (!L.length) return null; const peor = L.reduce((a, m) => (m.cambio < a.cambio ? m : a)), llano = (t) => igual(t).replace(/[^a-z0-9 ]/g, '');
    return peor.cambio <= -3 ? peor : (dijiste && L.find((m) => llano(m.texto).includes(llano(dijiste)))) || (peor.cambio < 8 ? peor : null);
  }
  volver(m) { // la misma Marta, con la confianza y los recuerdos que tenía en ese momento
    return Object.assign(Object.create(Charla.prototype), this, { repaso: true, momentos: [], decision: null, confianza: m.confianza, criterios: { ...m.criterios }, visto: new Set(m.visto), secretos: new Set(m.secretos), turnos: m.turnos, pasos: m.pasos, foto: m.foto, precio: m.precio, mensajes: this.mensajes.slice(0, m.m), lineas: this.lineas.slice(0, m.l), curva: [m.confianza],
      sistema: `${this.sistema}\n\nEN ESTE TURNO: contesta a lo que te diga con una o dos frases. No te despidas ni decidas todavía.` });
  }
  comprobar(quien) { // lo que el juego sabe seguro
    const sobra = TRABAJOS.some((t) => !t.necesario && this.trabajos.includes(t.id));
    return { foto: !!this.foto, foto_antes_precio: !!this.foto && (!this.precio || this.foto <= this.precio), presupuesto: this.lineas.some((l) => l.ve === 'precio'), secreto: this.secretos.size > 0, sin_sobrantes: !sobra, buen_final: this.decision === this.f.bueno }[quien];
  }
  relato() { // la charla en orden, con lo que se enseñó: para valorarla
    const que = { neumatico: 'la foto del neumático junto a uno nuevo', pastilla: 'la foto de la pastilla de freno junto a una nueva', precio: 'el presupuesto' };
    return this.lineas.map((l, i) => `${i + 1}. [${Math.floor(l.s / 60)}:${String(l.s % 60).padStart(2, '0')}] ${l.quien}${l.ve ? ` (enseñando en la tablet ${que[l.ve]})` : ''}: ${l.t || '(sin hablar)'}`).join('\n');
  }
}
