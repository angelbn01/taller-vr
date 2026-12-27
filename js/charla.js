// Las reglas de la conversación, sin gráficos ni sonido: personajes de marta.md, confianza, criterios, qué puede decidir Marta y qué se evalúa.
import { preguntarAMarta } from './ia.js';
import { TRABAJOS, BUZON } from './contenido.js';

export const MINUTOS = 4, CRITERIOS = ['entiende', 'cree', 'le_importa', 'puede_pagar'];
export const CARAS = { neutra: 'Normal', desconfiada: 'Seria, desconfiada', duda: 'Con dudas, incómoda', convencida: 'Sonriente' };
// Quién comprueba cada punto de la evaluación: la IA leyendo la charla o el propio juego, que sabe qué se enseñó y cuándo.
export const COMPRUEBA = {
  ia: 'La IA, leyendo la conversación', foto: 'El juego: enseñó alguna foto', foto_antes_precio: 'El juego: enseñó una foto antes de decir el precio',
  presupuesto: 'El juego: enseñó el presupuesto', secreto: 'El juego: descubrió algo que Marta no contaba', sin_sobrantes: 'El juego: no ofreció trabajos innecesarios', buen_final: 'El juego: consiguió el mejor final posible',
};

// ---------- Personajes: se leen y se escriben en el mismo formato, marta.md ----------
const CAMPOS = { 'Frase inicial': 'hola', 'Cara al llegar': 'cara', 'Confianza inicial': 'inicial', 'Situación': 'situacion', 'Máximo': 'maximo', 'Cómo decide': 'decide', 'Buen resultado': 'bueno' };
export function leerGuion(t) {
  const partes = t.replace(/\r/g, '').split(/^## /m).slice(1), cuerpo = (n) => (partes.find((p) => p.startsWith(n)) || '').replace(/^.*\n?/, '').trim(), fichas = {}, puntos = [];
  for (const p of partes) {
    const [, n, nombre] = /^Ficha (\d+) · (.+)/.exec(p) || []; if (!n) continue;
    const f = (fichas[n] = { n: +n, nombre: nombre.trim(), hola: 'Hola.', situacion: '', decide: '', secretos: {}, preguntas: [], preocupa: [], activa: true, cara: 'neutra', inicial: 40, maximo: 300, bueno: 'acepta_todo' });
    for (const [, k, v] of p.matchAll(/^- ([^:]+): (.*)$/gm)) {
      const s = /^Secreto (\w+)$/.exec(k);
      if (s) f.secretos[s[1]] = v; else if (k === 'Pregunta') { const [q, r = ''] = v.split('=>'); f.preguntas.push({ q: q.trim(), r: r.trim() }); }
      else if (k === 'Le preocupa') f.preocupa = v.split(',').map((x) => x.trim()).filter(Boolean); else if (k === 'Activa') f.activa = !/^no/i.test(v); else if (CAMPOS[k]) f[CAMPOS[k]] = v.trim();
    }
    f.maximo = +f.maximo || 0; f.inicial = Math.max(0, Math.min(100, +f.inicial || 0)); if (!CARAS[f.cara]) f.cara = 'neutra';
  }
  for (const [, peso, quien, texto] of cuerpo('Evaluación').matchAll(/^- Punto \((\d+), (\w+)\): (.+)$/gm)) puntos.push({ texto: texto.trim(), peso: +peso, quien: COMPRUEBA[quien] ? quien : 'ia' });
  return { comun: cuerpo('Instrucciones'), extra: cuerpo('Para todas las Martas'), fichas, puntos };
}
const linea = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
export function escribirGuion(G) {
  const f = Object.values(G.fichas).map((f) => [`## Ficha ${f.n} · ${linea(f.nombre)}\n`, `- Frase inicial: ${linea(f.hola)}`, `- Cara al llegar: ${f.cara}`, `- Confianza inicial: ${f.inicial}`, `- Situación: ${linea(f.situacion)}`,
    ...f.preguntas.filter((p) => linea(p.q)).map((p) => `- Pregunta: ${linea(p.q).replaceAll('=>', '')}${linea(p.r) ? ' => ' + linea(p.r) : ''}`), ...Object.entries(f.secretos).filter(([, v]) => linea(v)).map(([k, v]) => `- Secreto ${k}: ${linea(v)}`),
    `- Máximo: ${f.maximo}`, `- Cómo decide: ${linea(f.decide)}`, `- Buen resultado: ${f.bueno}`, `- Le preocupa: ${f.preocupa.join(', ')}`, `- Activa: ${f.activa ? 'sí' : 'no'}`].join('\n'));
  return ['# Marta\n\nPersonajes y evaluación, escritos desde central.html.', `## Instrucciones\n\n${G.comun}`, ...(linea(G.extra) ? [`## Para todas las Martas\n\n${G.extra.trim().replace(/^#+/gm, '')}`] : []), ...f, `## Evaluación\n\n${G.puntos.filter((p) => linea(p.texto)).map((p) => `- Punto (${p.peso}, ${p.quien}): ${linea(p.texto)}`).join('\n')}`].join('\n\n') + '\n';
}

// De dónde salen los personajes: los elegidos en este aparato, los del buzón de central (si está puesto) o los publicados con el juego.
// Las reglas comunes son siempre las publicadas: así ningún personaje puede quitar los límites de Marta.
export const AQUI = 'rodi.personajes', COPIA = 'rodi.personajes.central';
const vale = (G) => Object.values(G.fichas).some((f) => f.activa);
let guion = null; export const olvidarGuion = () => { guion = null; };
export const publicados = () => fetch('marta.md', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(`marta.md: ${r.status}`); return r.text(); }).then(leerGuion);
async function deCentral() {
  if (!BUZON.url) return null;
  try { const t = await (await fetch(`${BUZON.url}?que=personajes`, { signal: AbortSignal.timeout(6000) })).text(); if (t.includes('## Ficha ')) { localStorage.setItem(COPIA, t); return t; } if (!t.trim()) return null; } catch { /* sin red: vale la última copia */ }
  return localStorage.getItem(COPIA);
}
async function buscarGuion() {
  const base = await publicados(); base.origen = 'publicados';
  for (const [origen, t] of [['aqui', localStorage.getItem(AQUI)], ['central', null]]) {
    const texto = t || (origen === 'central' && (await deCentral())); if (!texto) continue;
    const G = leerGuion(texto); if (vale(G)) return { ...G, comun: base.comun, puntos: G.puntos.length ? G.puntos : base.puntos, origen };
  }
  return base;
}
export const cargarGuion = () => (guion ??= buscarGuion().catch((e) => { guion = null; throw e; }));
export const activas = (G) => Object.values(G.fichas).filter((f) => f.activa);

// ---------- La conversación ----------
const suma = (ids) => TRABAJOS.filter((t) => ids.includes(t.id)).reduce((s, t) => s + t.precio, 0);
const PRECIO = /\b(180|110|290|315)\b|ciento ochenta|ciento diez|doscient[oa]s noventa|trescient[oa]s quince/i; // nuestros precios, no los de otro taller
export class Charla {
  constructor(G, n, trabajos) {
    const f = (this.f = G.fichas[n]); this.puntos = G.puntos; this.trabajos = trabajos; this.confianza = f.inicial; this.criterios = Object.fromEntries(CRITERIOS.map((k) => [k, false])); this.visto = new Set(); this.secretos = new Set();
    this.mensajes = []; this.lineas = [{ quien: 'Marta', t: f.hola, s: 0, c: f.inicial }]; this.curva = [f.inicial]; this.turnos = 0; this.pasos = 0; this.decision = null; this.motivo = ''; this.saltos = 0; this.foto = this.precio = null;
    const preguntas = f.preguntas.length ? `\nPreguntas tuyas de hoy. Hazlas con tus palabras cuando vengan a cuento, de una en una; si ya te lo han aclarado o ya has decidido, no las hagas:\n${f.preguntas.map((p) => `- ${p.q}`).join('\n')}` : '';
    this.sistema = `${G.comun}\n\nTU SITUACIÓN HOY\n${f.situacion}${G.extra ? `\n\nADEMÁS, SIEMPRE\n${G.extra}` : ''}${preguntas}\nTus secretos (nombre corto: contenido):\n${Object.entries(f.secretos).map(([k, v]) => `- ${k}: ${v}`).join('\n') || '- ninguno'}\nDinero máximo que puedes gastar hoy: ${f.maximo} euros.\nCómo decides: ${f.decide}\nLos LÍMITES y las reglas de DECISIÓN de arriba mandan siempre sobre tu situación.\n\nYa has saludado diciendo: "${f.hola}"`;
    const nec = TRABAJOS.filter((t) => t.necesario && trabajos.includes(t.id)).map((t) => t.id); this.completo = nec.length === 2; this.cabeTodo = this.completo && suma(nec) <= f.maximo; this.cabenNeumaticos = trabajos.includes('neumaticos') && suma(['neumaticos']) <= f.maximo;
  }
  // El código manda: Marta solo puede elegir entre lo que cuadra con los criterios, el precio y la confianza.
  posibles(cierre = false) {
    const p = ['se_va']; if (this.turnos < 2 && !cierre) return p;
    p.push('se_lo_piensa'); if (this.cabenNeumaticos && this.confianza >= 25) p.push('solo_neumaticos');
    if (this.cabeTodo && this.confianza >= 60 && CRITERIOS.every((k) => this.criterios[k])) p.push('acepta_todo');
    return p;
  }
  // tablet: { que, ve } → descripción de la pantalla y si Marta la está viendo
  async turno({ texto, tablet = null, segundos = 0, cierre = false }, alDecir) {
    // El precio cuenta desde que lo ve o lo oye: si no, no podría aceptar en el mismo turno en que se lo dices
    if (this.cabeTodo && ((tablet?.ve && tablet.id === 'precio') || /\b290\b|doscient[oa]s noventa/i.test(texto || ''))) this.criterios.puede_pagar = true;
    const p = this.posibles(cierre), falta = CRITERIOS.filter((k) => !this.criterios[k]), si = CRITERIOS.filter((k) => this.criterios[k]), paso = ++this.pasos;
    if (tablet?.ve && tablet.prueba) { this.visto.add(tablet.id); this.foto ??= paso; } if ((tablet?.ve && tablet.id === 'precio') || PRECIO.test(texto || '')) this.precio ??= paso;
    const m = `[ESTADO, solo para ti. Confianza: ${this.confianza} de 100. Criterios conseguidos: ${si.join(', ') || 'ninguno'}. Te faltan: ${falta.join(', ') || 'ninguno'}. Secretos ya contados: ${[...this.secretos].join(', ') || 'ninguno'}. Decisiones posibles en este turno: ${p.join(', ')}${cierre ? '. SE ACABA EL TIEMPO: decide ahora una de ellas y despídete' : ', o null para seguir hablando'}.${p.includes('acepta_todo') ? '' : ' En este turno NO puedes aceptar las pastillas de freno: no digas que te lo llevas todo.'}${this.criterios.puede_pagar ? ' El total te lo puedes permitir: si dices que no a algo, que sea por otro motivo.' : ''} Llevas ${Math.floor(segundos / 60)} min y ${Math.round(segundos % 60)} s de charla.]\n[TABLET: ${tablet?.ve ? `te enseña ahora mismo esto: ${tablet.que}` : 'el mecánico la tiene para él; tú no ves la pantalla'}.]\n${texto ? `El mecánico dice: «${texto}»` : cierre ? 'El mecánico se queda callado.' : 'El mecánico no dice nada: te acaba de girar la tablet para que la mires.'}`;
    const { datos, json } = await preguntarAMarta(this.sistema, [...this.mensajes, { role: 'user', content: m }], alDecir, p, cierre), s0 = Math.round(segundos), ve = tablet?.ve ? tablet.id : null;
    this.mensajes.push({ role: 'user', content: m }, { role: 'assistant', content: json }); if (texto) this.turnos++; if (texto || ve) this.lineas.push({ quien: 'Mecánico', t: texto || '', s: s0, ve });
    // Si en este turno ha conseguido algo de verdad (un criterio o un secreto), la confianza sube al menos 7: la IA a veces es tacaña
    const nuevo = CRITERIOS.some((k) => datos.criterios[k] && !this.criterios[k] && (k !== 'cree' || this.visto.size)) || Object.keys(this.f.secretos).some((k) => !this.secretos.has(k) && (datos.secreto_revelado || '').toLowerCase().includes(k.toLowerCase())); if (nuevo && datos.cambio_confianza >= 0) datos.cambio_confianza = Math.max(7, datos.cambio_confianza);
    this.confianza = Math.max(0, Math.min(100, this.confianza + datos.cambio_confianza)); this.curva.push(this.confianza);
    this.lineas.push({ quien: 'Marta', t: datos.respuesta, s: s0, c: this.confianza, por: datos.motivo });
    for (const k of CRITERIOS) if (datos.criterios[k] && (k !== 'cree' || this.visto.size) && (k !== 'puede_pagar' || this.cabeTodo)) this.criterios[k] = true;
    const s = Object.keys(this.f.secretos).find((k) => (datos.secreto_revelado || '').toLowerCase().includes(k.toLowerCase())); datos.secreto_revelado = s || null; if (s) this.secretos.add(s);
    if (datos.decision && !p.includes(datos.decision)) { this.saltos++; datos.decision = null; }
    if (datos.decision) { this.decision = datos.decision; this.motivo = datos.motivo_decision || datos.respuesta; }
    return datos;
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
