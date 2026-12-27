// Las reglas de la conversación, sin gráficos ni sonido: fichas de marta.md, confianza, criterios y qué puede decidir Marta.
import { preguntarAMarta } from './ia.js';
import { TRABAJOS } from './contenido.js';

export const INICIO = 40, MINUTOS = 4, CRITERIOS = ['entiende', 'cree', 'le_importa', 'puede_pagar'];
const NOMBRE = { acepta_todo: 'acepta_todo', solo_neumaticos: 'solo_neumaticos', se_lo_piensa: 'se_lo_piensa', se_va: 'se_va' };

let guion = null;
export const cargarGuion = () => (guion ??= fetch('marta.md', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(`marta.md: ${r.status}`); return r.text(); }).then(leerGuion).catch((e) => { guion = null; throw e; }));
export function leerGuion(t) {
  const partes = t.replace(/\r/g, '').split(/^## /m).slice(1), comun = partes.find((p) => p.startsWith('Instrucciones')).replace(/^.*\n/, '').trim(), fichas = {};
  for (const p of partes) {
    const [, n, nombre] = /^Ficha (\d+) · (.+)/.exec(p) || []; if (!n) continue;
    const f = (fichas[n] = { n: +n, nombre: nombre.trim(), secretos: {} });
    for (const [, k, v] of p.matchAll(/^- ([^:]+): (.+)$/gm)) { const s = /^Secreto (\w+)$/.exec(k); if (s) f.secretos[s[1]] = v; else f[{ 'Frase inicial': 'hola', 'Situación': 'situacion', 'Máximo': 'maximo', 'Cómo decide': 'decide', 'Buen resultado': 'bueno' }[k]] = v; }
    f.maximo = +f.maximo;
  }
  return { comun, fichas };
}

const suma = (ids) => TRABAJOS.filter((t) => ids.includes(t.id)).reduce((s, t) => s + t.precio, 0);
export class Charla {
  constructor(G, n, trabajos) {
    this.f = G.fichas[n]; this.trabajos = trabajos; this.confianza = INICIO; this.criterios = Object.fromEntries(CRITERIOS.map((k) => [k, false])); this.visto = new Set(); this.secretos = new Set();
    this.mensajes = []; this.lineas = [{ quien: 'Marta', t: this.f.hola }]; this.curva = [INICIO]; this.turnos = 0; this.decision = null; this.motivo = ''; this.saltos = 0;
    this.sistema = `${G.comun}\n\nTU SITUACIÓN HOY\n${this.f.situacion}\nTus secretos (nombre corto: contenido):\n${Object.entries(this.f.secretos).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\nDinero máximo que puedes gastar hoy: ${this.f.maximo} euros.\nCómo decides: ${this.f.decide}\n\nYa has saludado diciendo: "${this.f.hola}"`;
    const nec = TRABAJOS.filter((t) => t.necesario && trabajos.includes(t.id)).map((t) => t.id); this.completo = nec.length === 2; this.cabeTodo = this.completo && suma(nec) <= this.f.maximo; this.cabenNeumaticos = trabajos.includes('neumaticos') && suma(['neumaticos']) <= this.f.maximo;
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
    const p = this.posibles(cierre), falta = CRITERIOS.filter((k) => !this.criterios[k]), si = CRITERIOS.filter((k) => this.criterios[k]);
    if (tablet?.ve && tablet.prueba) this.visto.add(tablet.id);
    const m = `[ESTADO, solo para ti. Confianza: ${this.confianza} de 100. Criterios conseguidos: ${si.join(', ') || 'ninguno'}. Te faltan: ${falta.join(', ') || 'ninguno'}. Secretos ya contados: ${[...this.secretos].join(', ') || 'ninguno'}. Decisiones posibles en este turno: ${p.join(', ')}${cierre ? '. SE ACABA EL TIEMPO: decide ahora una de ellas y despídete' : ', o null para seguir hablando'}.${p.includes('acepta_todo') ? '' : ' En este turno NO puedes aceptar las pastillas de freno: no digas que te lo llevas todo.'} Llevas ${Math.floor(segundos / 60)} min y ${Math.round(segundos % 60)} s de charla.]\n[TABLET: ${tablet?.ve ? `te enseña ahora mismo esto: ${tablet.que}` : 'el mecánico la tiene para él; tú no ves la pantalla'}.]\n${texto ? `El mecánico dice: «${texto}»` : cierre ? 'El mecánico se queda callado.' : 'El mecánico no dice nada: te acaba de girar la tablet para que la mires.'}`;
    const { datos, json } = await preguntarAMarta(this.sistema, [...this.mensajes, { role: 'user', content: m }], alDecir, p, cierre);
    this.mensajes.push({ role: 'user', content: m }, { role: 'assistant', content: json }); if (texto) { this.turnos++; this.lineas.push({ quien: 'Mecánico', t: texto }); }
    this.lineas.push({ quien: 'Marta', t: datos.respuesta, ve: tablet?.ve ? tablet.id : null });
    this.confianza = Math.max(0, Math.min(100, this.confianza + datos.cambio_confianza)); this.curva.push(this.confianza);
    for (const k of CRITERIOS) if (datos.criterios[k] && (k !== 'cree' || this.visto.size) && (k !== 'puede_pagar' || this.cabeTodo)) this.criterios[k] = true;
    const s = Object.keys(this.f.secretos).find((k) => (datos.secreto_revelado || '').toLowerCase().includes(k)); datos.secreto_revelado = s || null; if (s) this.secretos.add(s);
    if (datos.decision && !p.includes(datos.decision)) { this.saltos++; datos.decision = null; }
    if (datos.decision) { this.decision = NOMBRE[datos.decision]; this.motivo = datos.motivo_decision || datos.respuesta; }
    return datos;
  }
}
