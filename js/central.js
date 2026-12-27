// Página de central: personajes de Marta, qué se evalúa y resultados. Escribe el mismo formato que lee el juego (marta.md).
import { leerGuion, escribirGuion, publicados, activas, Charla, CARAS, COMPRUEBA, AQUI, CRITERIOS } from './charla.js';
import { informes, INFORMES } from './informe.js';
import { hayClave, conectar, completarConexion } from './ia.js';
import { TRABAJOS, CASOS, PIEZA_NUEVA, OBJETOS, DECISIONES, NOMBRE_CRITERIO, BUZON } from './contenido.js';

const $ = (id) => document.getElementById(id), BORRADOR = 'rodi.borrador', cuerpo = $('cuerpo');
// Todo el texto entra como texto, nunca como HTML: los informes vienen de fuera
function h(tipo, x = {}, ...hijos) {
  const [t, ...cl] = tipo.split('.'), e = document.createElement(t); if (cl.length) e.className = cl.join(' ');
  for (const [k, v] of Object.entries(x)) { if (k.startsWith('on')) e[k] = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  e.append(...hijos.flat().filter((c) => c !== null && c !== undefined && c !== false)); return e;
}
let G, base, cual, vista = location.hash.slice(1) || 'personajes';
const euros = (n) => `${n} €`, total = TRABAJOS.filter((t) => t.necesario).reduce((s, t) => s + t.precio, 0);
const decir = (t) => { $('estado').textContent = t; };
let espera; const cambiado = () => { clearTimeout(espera); espera = setTimeout(() => { localStorage.setItem(BORRADOR, escribirGuion(G)); decir('Cambios guardados en este navegador. Aún no están en las gafas.'); }, 300); };

// ---------- Campos ----------
const campo = (titulo, ayuda, control) => h('section', {}, h('h3', {}, titulo), ayuda && h('p.gris', {}, ayuda), control);
const texto = (o, k, ph = '', alCambiar) => h('textarea', { value: o[k] || '', placeholder: ph, rows: 2, oninput: (e) => { o[k] = e.target.value; cambiado(); alCambiar?.(); } });
const corto = (o, k, ph = '', alCambiar) => h('input', { type: 'text', value: o[k] || '', placeholder: ph, oninput: (e) => { o[k] = e.target.value; cambiado(); alCambiar?.(); } });
const elegir = (o, k, op) => { const s = h('select', { onchange: (e) => { o[k] = e.target.value; cambiado(); } }, Object.entries(op).map(([v, t]) => h('option', { value: v }, t))); s.value = o[k]; return s; };
const nombreSecreto = (f, t) => { const b = (t || 'secreto').normalize('NFD').replace(/[^\w ]/g, '').toLowerCase().trim().split(/\s+/).slice(0, 2).join('_') || 'secreto'; let n = b, i = 2; while (f.secretos[n] !== undefined) n = `${b}_${i++}`; return n; };

// ---------- Personajes ----------
function verPersonajes() {
  const F = Object.values(G.fichas); if (!G.fichas[cual]) cual = F[0]?.n; const f = G.fichas[cual];
  const lista = h('div', {}, h('div.lista', {}, F.map((x) => h('button', { 'aria-current': x.n === cual, onclick: () => { cual = x.n; pintar(); } }, h('span', {}, x.nombre), !x.activa && h('small', {}, 'apagada')))),
    h('p', {}), h('button', { onclick: () => nueva({ nombre: 'Personaje nuevo', hola: 'Hola, vengo a por el coche.', cara: 'neutra', inicial: 40, situacion: '', preguntas: [], secretos: {}, maximo: 300, decide: 'si te enseña la foto, te lo explica claro y el total no pasa de tu máximo, aceptas las dos cosas.', bueno: 'acepta_todo', preocupa: [], activa: true }) }, 'Crear personaje'));
  if (!f) return cuerpo.replaceChildren(h('div.dos', {}, lista, h('p', {}, 'Crea un personaje para empezar.')));
  const maximo = h('p.gris', {}), ponMaximo = () => { maximo.textContent = f.maximo >= total ? `Los neumáticos y las pastillas suman ${euros(total)}: se lo puede permitir.` : f.maximo >= 180 ? `Solo le llega para los neumáticos (180 €). El total son ${euros(total)}.` : 'No le llega ni para los neumáticos.'; }; ponMaximo();
  const nivel = h('span', {}), ponNivel = () => { nivel.textContent = f.inicial < 25 ? 'Muy desconfiada' : f.inicial < 40 ? 'Desconfiada' : f.inicial < 55 ? 'Normal' : f.inicial < 70 ? 'Tranquila' : 'Muy confiada'; }; ponNivel();
  const preguntas = h('div', {}), verPreguntas = () => preguntas.replaceChildren(...f.preguntas.map((p, i) => h('div.fila', {}, h('div.crece', {}, corto(p, 'q', 'Lo que pregunta Marta')), h('div.crece', {}, corto(p, 'r', 'Cómo debería responder el mecánico')), h('button.nada', { title: 'Quitar esta pregunta', onclick: () => { f.preguntas.splice(i, 1); cambiado(); verPreguntas(); } }, 'Quitar'))), h('button', { onclick: () => { f.preguntas.push({ q: '', r: '' }); verPreguntas(); } }, 'Añadir pregunta')); verPreguntas();
  const secretos = h('div', {}), verSecretos = () => secretos.replaceChildren(...Object.keys(f.secretos).map((k) => h('div.fila', {}, h('div.crece', {}, texto(f.secretos, k, 'Por ejemplo: el viernes se va de viaje con sus hijos')), h('button.nada', { title: 'Quitar esto', onclick: () => { delete f.secretos[k]; cambiado(); verSecretos(); } }, 'Quitar'))), h('div.fila', {}, h('div.crece', {}, nuevoSecreto), h('button', { onclick: () => { const t = nuevoSecreto.value.trim(); if (!t) return nuevoSecreto.focus(); f.secretos[nombreSecreto(f, t)] = t; nuevoSecreto.value = ''; cambiado(); verSecretos(); } }, 'Añadir'))), nuevoSecreto = h('input', { type: 'text', placeholder: 'Añade algo que solo cuenta si le preguntan' }); verSecretos();
  const boton = () => { const b = lista.querySelector('[aria-current=true] span'); if (b) b.textContent = f.nombre; };
  const forma = h('div', {},
    h('div.fila', {}, h('div.crece', {}, h('h2', {}, 'Cómo es esta Marta'), h('p.gris', {}, 'Escribe como se lo contarías a una actriz. La voz y la cara son siempre las mismas.')), h('div.chips', {}, h('label', {}, h('input', { type: 'checkbox', checked: f.activa, onchange: (e) => { if (!e.target.checked && activas(G).length < 2) { e.target.checked = true; return decir('Tiene que quedar al menos un personaje encendido.'); } f.activa = e.target.checked; cambiado(); pintar(); } }), 'Sale en las partidas'))),
    campo('Nombre', 'Solo lo ves tú y el mecánico al terminar.', corto(f, 'nombre', '', boton)),
    campo('Lo primero que dice', null, corto(f, 'hola')),
    campo('Cómo llega y cómo actúa', 'Su situación, su humor, qué le molesta y qué agradece. Háblale de tú: «Llegas con prisa y cortas las frases».', texto(f, 'situacion')),
    h('div.par', {}, campo('Su cara al llegar', null, elegir(f, 'cara', CARAS)), campo('Confianza al llegar', null, h('div', {}, h('input', { type: 'range', min: 5, max: 90, step: 5, value: f.inicial, 'aria-label': 'Confianza al llegar', oninput: (e) => { f.inicial = +e.target.value; ponNivel(); cambiado(); } }), nivel))),
    campo('Preguntas que hará', 'A la izquierda, la pregunta. A la derecha, cómo debería responder el mecánico: Marta no lo ve, sirve para evaluarle.', preguntas),
    campo('Lo que solo cuenta si le preguntan', 'Es lo que el mecánico tiene que descubrir.', secretos),
    h('div.par', {}, campo('Dinero máximo', null, h('div', {}, h('input', { type: 'number', min: 0, step: 10, value: f.maximo, 'aria-label': 'Dinero máximo en euros', oninput: (e) => { f.maximo = Math.max(0, Math.round(+e.target.value || 0)); ponMaximo(); cambiado(); } }), maximo)), campo('El mejor final posible', null, elegir(f, 'bueno', { acepta_todo: 'Acepta los neumáticos y los frenos', solo_neumaticos: 'Solo los neumáticos', se_lo_piensa: 'Se lo piensa, bien informada' }))),
    campo('Qué la convence', 'Lo que tiene que pasar para que diga que sí.', texto(f, 'decide')),
    campo('Qué le preocupa', 'Sale en la última prueba del cuestionario: el mecánico elige los objetos que encajan con ella. Uno o dos, tres como mucho.', h('div.chips', {}, Object.entries(OBJETOS).map(([k, t]) => h('label', {}, h('input', { type: 'checkbox', checked: f.preocupa.includes(k), onchange: (e) => { if (e.target.checked && f.preocupa.length > 2) { e.target.checked = false; return decir('Tres objetos como mucho.'); } f.preocupa = e.target.checked ? [...f.preocupa, k] : f.preocupa.filter((q) => q !== k); cambiado(); } }), t)))),
    h('div.fila', {}, h('button', { onclick: () => nueva({ ...structuredClone(f), nombre: `${f.nombre} (copia)` }) }, 'Duplicar'), h('button', { onclick: () => { if (F.length < 2 || (f.activa && activas(G).length < 2)) return decir('Tiene que quedar al menos un personaje encendido.'); if (confirm(`¿Borrar «${f.nombre}»?`)) { delete G.fichas[cual]; cual = null; cambiado(); pintar(); } } }, 'Borrar')),
    h('details', {}, h('summary', {}, 'Para todas las Martas'), h('p.gris', {}, 'Algo que deba saber o hacer siempre, sea cual sea el personaje. Por ejemplo, una promoción del mes.'), texto(G, 'extra')),
    h('details', { ontoggle: (e) => { if (e.target.open) e.target.lastChild.textContent = new Charla(G, f.n, ['neumaticos', 'pastillas']).sistema; } }, h('summary', {}, 'Ver todo lo que lee la IA'), h('p.gris', {}, 'Las reglas comunes no se cambian aquí: evitan que Marta se salga del papel, invente averías o acepte pagar más de lo que puede.'), h('pre', {})));
  cuerpo.replaceChildren(h('div.dos', {}, lista, h('div.tres', {}, forma, probador(f))));
}
function nueva(f) { const n = Math.max(0, ...Object.keys(G.fichas).map(Number)) + 1; G.fichas[n] = { ...f, n }; cual = n; cambiado(); pintar(); scrollTo(0, 0); }

// Hablar con ella por escrito, sin gafas, con las mismas reglas que en el juego
function probador(f) {
  const hilo = h('div.hilo', {}), barra = h('i', {}), marcas = h('p.gris', {}), entrada = h('input', { type: 'text', placeholder: 'Escribe como si fueras el mecánico', 'aria-label': 'Tu frase' }), enviar = h('button.si', {}, 'Decir'), caja = h('aside.prueba', {}); let c, t0, ocupado = false, ensena = '';
  const di = (t, cl = '', extra) => { const p = h('p' + (cl && '.' + cl), {}, t, extra && h('small', {}, extra)); hilo.append(p); hilo.scrollTop = 1e6; return p; };
  const ver = () => { barra.style.width = c.confianza + '%'; marcas.textContent = CRITERIOS.map((k) => `${c.criterios[k] ? '✓' : '·'} ${NOMBRE_CRITERIO[k]}`).join('   '); };
  const m = CASOS[0], QUE = { neumatico: `dos fotos juntas: uno de tus neumáticos por la parte de dentro, muy liso, ${m.interior} milímetros, y uno nuevo, de ${PIEZA_NUEVA.neumatico}. El mínimo legal es 1,6`, pastilla: `dos fotos juntas: tu pastilla de freno, de ${m.pastilla} milímetros, y una nueva, de ${PIEZA_NUEVA.pastilla}. La tuya está casi acabada`, precio: `el presupuesto: Dos neumáticos 180 euros, Pastillas delanteras 110 euros. Total ${total} euros` };
  const tablet = h('div.chips', {}, [['', 'Nada'], ['neumatico', 'Neumático'], ['pastilla', 'Pastillas'], ['precio', 'Presupuesto']].map(([k, t]) => h('label', {}, h('input', { type: 'radio', name: 'tablet', checked: !k, onchange: () => { ensena = k; } }), t)));
  const empezar = () => { c = new Charla(structuredClone(G), f.n, ['neumaticos', 'pastillas']); t0 = Date.now(); hilo.replaceChildren(); di(f.hola); ver(); entrada.disabled = enviar.disabled = false; };
  const hablar = async () => {
    const t = entrada.value.trim(); if (ocupado || (!t && !ensena) || c.decision) return; ocupado = enviar.disabled = true; entrada.value = ''; di(t || '(le enseñas la tablet)', 'yo', ensena && `Enseñas: ${{ neumatico: 'neumático', pastilla: 'pastillas', precio: 'presupuesto' }[ensena]}`);
    const p = di('…'); try { const d = await c.turno({ texto: t, segundos: (Date.now() - t0) / 1000, tablet: ensena ? { id: ensena, que: QUE[ensena], prueba: ensena !== 'precio', ve: true } : null }); p.textContent = d.respuesta; di(`Confianza ${d.cambio_confianza >= 0 ? '+' : ''}${d.cambio_confianza}: ${d.motivo}`, 'nota'); if (c.decision) { di(`${DECISIONES[c.decision]}. ${c.motivo}`, 'nota'); entrada.disabled = true; } } catch (e) { p.textContent = 'No ha llegado la respuesta. Prueba otra vez.'; console.warn(e); }
    ocupado = false; enviar.disabled = !!c.decision; ver(); if (!c.decision) entrada.focus();
  };
  enviar.onclick = hablar; entrada.onkeydown = (e) => { if (e.key === 'Enter') hablar(); };
  caja.append(h('h2', {}, 'Pruébala'), ...(hayClave() ? [] : [h('p', {}, 'Para hablar con ella hay que conectar la IA en este navegador.')]), ...(hayClave() ? [h('p.gris', {}, 'Habla con ella por escrito. Usa lo que tengas puesto ahora mismo.'), h('div.barra', { title: 'Confianza' }, barra), marcas, hilo, h('p.gris', {}, 'Le enseñas en la tablet:'), tablet, h('div.fila', {}, h('div.crece', {}, entrada), enviar), h('button.nada', { onclick: empezar }, 'Empezar de nuevo')] : [h('button.si', { onclick: conectar }, 'Conectar con OpenRouter')]));
  empezar(); return caja;
}

// ---------- Qué se evalúa ----------
function verEvaluacion() {
  const lista = h('div', {}), ver = () => { const suma = G.puntos.reduce((s, p) => s + p.peso, 0); lista.replaceChildren(...G.puntos.map((p, i) => h('div.fila', {}, h('div.crece', {}, Object.assign(texto(p, 'texto', 'Por ejemplo: Le ofrece una cita para los frenos'), { rows: 1, style: 'min-height:46px' })), h('div', { style: 'width:300px' }, elegir(p, 'quien', COMPRUEBA)), h('div', { style: 'width:84px' }, h('input', { type: 'number', min: 1, max: 40, value: p.peso, 'aria-label': 'Puntos', onchange: (e) => { p.peso = Math.max(1, Math.round(+e.target.value || 1)); cambiado(); ver(); } })), h('button.nada', { onclick: () => { G.puntos.splice(i, 1); cambiado(); ver(); } }, 'Quitar'))), h('div.fila', {}, h('button', { disabled: G.puntos.length > 11, onclick: () => { G.puntos.push({ texto: '', peso: 5, quien: 'ia' }); ver(); lista.querySelectorAll('textarea')[G.puntos.length - 1].focus(); } }, 'Añadir punto'), h('p.gris', {}, `Suman ${suma}. En la nota final, la charla vale 40 de 100 y se reparte según estos puntos.`))); }; ver();
  cuerpo.replaceChildren(h('h2', {}, 'Qué se mira en cada conversación'), h('p.gris', {}, 'Escribe cada punto como una frase que se pueda contestar con sí o no. La IA lee la conversación entera, en orden, y dice si se hizo y por qué. Lo que el juego sabe seguro, como qué se enseñó antes, lo comprueba él. Doce puntos como máximo.'), lista);
}

// ---------- Resultados ----------
let traidos = [], filtro = { quien: '', marta: '' };
const fecha = (t) => new Date(t).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const sano = (i) => i && typeof i === 'object' && typeof i.id === 'string' && i.puntos && i.revision && !isNaN(new Date(i.fecha));
function todos() { const m = new Map(); for (const i of [...informes(), ...traidos]) if (sano(i)) m.set(i.id, i); return [...m.values()].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)); }
function verResultados() {
  const T = todos(), L = T.filter((i) => (!filtro.quien || i.quien === filtro.quien) && (!filtro.marta || i.charla?.nombre === filtro.marta)), con = L.filter((i) => i.charla), media = (l, f) => (l.length ? Math.round(l.reduce((s, x) => s + f(x), 0) / l.length) : 0);
  const logros = new Map(); for (const i of con) for (const p of i.charla.puntos || []) if (p.resultado === 'si' || p.resultado === 'no') { const o = logros.get(p.texto) || { si: 0, n: 0 }; o.n++; o.si += p.resultado === 'si'; logros.set(p.texto, o); }
  const cab = [h('h2', {}, 'Resultados'), h('p.gris', {}, BUZON.url ? 'Los de este aparato y los que han enviado las gafas.' : 'De momento cada aparato guarda los suyos. Abre esta página en las gafas para verlos, o descarga allí el archivo y ábrelo aquí.'),
    h('div.fila', {}, BUZON.url && h('button.si', { onclick: traer }, 'Traer los de todas las gafas'), h('button', { onclick: abrir }, 'Abrir archivo de resultados'), h('button', { disabled: !L.length, onclick: () => bajar('resultados_rodi.json', JSON.stringify(L), 'application/json') }, 'Descargar archivo'), h('button', { disabled: !L.length, onclick: excel }, 'Descargar para Excel'), informes().length > 0 && h('button.nada', { onclick: () => { if (confirm(`¿Borrar los ${informes().length} resultados guardados en este aparato? No se pueden recuperar.`)) { localStorage.removeItem(INFORMES); pintar(); } } }, 'Borrar los de este aparato'))];
  if (!T.length) return cuerpo.replaceChildren(...cab, h('p', {}, 'Todavía no hay partidas terminadas.'));
  const op = (k, vs, t) => { const s = h('select', { 'aria-label': t, onchange: (e) => { filtro[k] = e.target.value; pintar(); } }, h('option', { value: '' }, t), [...new Set(vs.filter(Boolean))].sort().map((v) => h('option', { value: v }, v))); s.value = filtro[k]; return s; };
  cuerpo.replaceChildren(...cab, h('div.fila', {}, h('div', {}, op('quien', T.map((i) => i.quien), 'Todas las personas')), h('div', {}, op('marta', T.map((i) => i.charla?.nombre), 'Todas las Martas'))),
    h('div.cifras', {}, [[L.length, L.length === 1 ? 'partida' : 'partidas'], [media(con, (i) => i.puntos.total), 'nota media, sobre 100'], [`${media(con, (i) => (i.charla.decision === i.charla.bueno ? 100 : 0))} %`, 'consigue el mejor final'], [`${media(con, (i) => (i.charla.totalSecretos ? (100 * i.charla.secretos.length) / i.charla.totalSecretos : 100))} %`, 'de lo que Marta no contaba, descubierto']].map(([n, t]) => h('div', {}, h('b', {}, String(n)), t))),
    ...(logros.size ? [h('section', {}, h('h3', {}, 'Lo que más cuesta'), [...logros].sort((a, b) => a[1].si / a[1].n - b[1].si / b[1].n).map(([t, o]) => { const k = Math.round((100 * o.si) / o.n); return h('div.logro', {}, h('span', {}, t), h('div.barra', {}, h('i', { style: `width:${k}%;background:${k >= 70 ? '#1f9d55' : k >= 40 ? '#e08a00' : '#d8342b'}` })), h('span', {}, `${k} %`)); }))] : []),
    h('h3', {}, 'Partidas'), h('div.tabla', {}, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Persona', 'Marta', 'Decisión', 'Nota', 'Puntos de la charla'].map((t) => h('th', {}, t)))), h('tbody', {}, L.map((i) => h('tr', { tabIndex: 0, onclick: () => detalle(i), onkeydown: (e) => { if (e.key === 'Enter') detalle(i); } }, h('td', {}, fecha(i.fecha)), h('td', {}, i.quien || '—'), h('td', {}, i.charla?.nombre || 'Sin charla'), h('td', {}, i.charla ? DECISIONES[i.charla.decision] || '' : '—'), h('td', {}, `${i.puntos.total} de ${i.puntos.sobre}`), h('td', {}, i.charla?.puntos?.length ? `${i.charla.puntos.filter((p) => p.resultado === 'si').length} de ${i.charla.puntos.filter((p) => p.resultado !== 'no_aplica').length}` : '—')))))));
}
function detalle(i) {
  const c = i.charla, d = $('ficha'), min = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, que = { neumatico: 'neumático', pastilla: 'pastillas', precio: 'presupuesto' };
  d.replaceChildren(h('div.fila', {}, h('div.crece', {}, h('h2', {}, c ? `${c.nombre} · ${i.puntos.total} de ${i.puntos.sobre}` : `Sin charla · ${i.puntos.total} de ${i.puntos.sobre}`), h('p.gris', {}, `${fecha(i.fecha)}${i.quien ? ` · ${i.quien}` : ''} · ${String(i.minutos).replace('.', ',')} min · revisión ${i.puntos.revision}/40${c ? ` · charla ${i.puntos.charla}/40` : ''} · cuestionario ${i.puntos.cuestionario}/20${i.examen ? ' · modo examen' : c?.consejos ? ' · con consejos' : ''}`)), h('button', { onclick: () => d.close() }, 'Cerrar')),
    ...(c ? [h('p', {}, h('b', {}, `${DECISIONES[c.decision]}. `), `«${c.motivo}»`), h('div.par', {}, h('section', {}, h('h3', {}, 'La evaluación'), (c.puntos || []).map((p) => h('div.punto', {}, h(`span.sig.${p.resultado === 'si' ? 'si' : p.resultado === 'no' ? 'no' : 'na'}`, {}, p.resultado === 'si' ? '✓' : p.resultado === 'no' ? '✕' : '–'), h('div', {}, p.texto, h('div.gris', {}, p.resultado === 'no_aplica' ? 'No se dio el caso. ' : '', p.prueba || (p.resultado ? '' : 'No llegó la valoración.'))))),
      c.valora && h('section', {}, h('h3', {}, 'El jefe de taller'), h('p', {}, c.valora.bien), h('p', {}, c.valora.mejorar), c.valora.dijiste && c.valora.mejor && h('p', {}, `En vez de «${c.valora.dijiste}»: «${c.valora.mejor}»`)), h('h3', {}, 'Descubrió'), h('p', {}, `${c.secretos.length} de ${c.totalSecretos} cosas que Marta no contaba.`)),
      h('section', {}, h('h3', {}, 'La conversación'), h('div.hilo', {}, (c.lineas || []).map((l, k, L) => { const antes = L.slice(0, k).findLast((x) => x.c !== undefined)?.c, dif = l.c === undefined || antes === undefined ? null : l.c - antes; return h(l.quien === 'Marta' ? 'p' : 'p.yo', {}, l.t || '(le enseña la tablet)', h('small', {}, [min(l.s), l.ve && `enseña: ${que[l.ve]}`, dif ? `confianza ${dif > 0 ? '+' : ''}${dif}${l.por ? ` · ${l.por}` : ''}` : null].filter(Boolean).join(' · '))); }))))] : []));
  d.showModal();
}
function bajar(nombre, contenido, tipo) { const a = h('a', { href: URL.createObjectURL(new Blob([contenido], { type: tipo })), download: nombre }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function excel() { // una fila por partida y una columna por punto evaluado; sirve también para Power BI
  const L = todos(), P = [...new Set(L.flatMap((i) => (i.charla?.puntos || []).map((p) => p.texto)))], filas = L.map((i) => { const c = i.charla; return [i.id, i.fecha, i.quien, c?.nombre, c ? DECISIONES[c.decision] : '', c?.motivo, i.puntos.total, i.puntos.revision, i.puntos.charla ?? '', i.puntos.cuestionario, i.puntos.aceptado, i.puntos.necesario, i.minutos, i.examen ? 'sí' : 'no', c?.consejos ? 'sí' : 'no', c?.confianza?.at(-1) ?? '', c ? `${c.secretos.length} de ${c.totalSecretos}` : '', ...P.map((t) => { const r = c?.puntos?.find((p) => p.texto === t)?.resultado; return { si: 'sí', no: 'no', no_aplica: 'no aplica' }[r] || ''; }), (c?.lineas || []).map((l) => `${l.quien}: ${l.t}`).join(' / ')]; });
  const celda = (x) => { let t = String(x ?? '').replace(/[\r\n]+/g, ' '); if (/^[=+\-@]/.test(t)) t = "'" + t; return `"${t.replaceAll('"', '""')}"`; }; bajar('resultados_rodi.csv', '\ufeff' + [['Partida', 'Fecha', 'Persona', 'Marta', 'Decisión', 'Motivo', 'Nota', 'Revisión', 'Charla', 'Cuestionario', 'Aceptado €', 'Necesario €', 'Minutos', 'Examen', 'Consejos', 'Confianza final', 'Descubierto', ...P, 'Conversación'], ...filas].map((l) => l.map(celda).join(';')).join('\r\n'), 'text/csv');
}

// ---------- Archivos y buzón ----------
let alAbrir; const pedirArchivo = (tipo, f) => { alAbrir = f; $('archivo').accept = tipo; $('archivo').value = ''; $('archivo').click(); };
$('archivo').onchange = async () => { const a = $('archivo').files[0]; if (a) try { await alAbrir(await a.text()); } catch (e) { alert(e.message); } };
const abrir = () => pedirArchivo('.json', (t) => { let l; try { l = JSON.parse(t); } catch { throw new Error('Ese archivo no es de resultados.'); } l = (Array.isArray(l) ? l : []).filter(sano); if (!l.length) throw new Error('Ese archivo no tiene resultados.'); traidos.push(...l); pintar(); });
async function buzon(que, extra = {}) {
  let clave = sessionStorage.getItem('rodi.central'); if (!clave) { clave = prompt('Contraseña de central'); if (!clave) return null; }
  const r = await (await fetch(BUZON.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ que, clave, ...extra }) })).json(); if (!r.bien) { sessionStorage.removeItem('rodi.central'); throw new Error(r.error || 'El buzón no lo ha aceptado.'); } sessionStorage.setItem('rodi.central', clave); return r;
}
async function traer() { try { const r = await buzon('resultados'); if (r) { traidos = r.informes; pintar(); } } catch (e) { alert(`No se han podido traer: ${e.message}`); } }
$('cargar').onclick = () => pedirArchivo('.md,.txt', (t) => { const N = leerGuion(t); if (!activas(N).length) throw new Error('Ese archivo no tiene personajes.'); G = { ...N, comun: base.comun, puntos: N.puntos.length ? N.puntos : base.puntos }; cual = null; cambiado(); pintar(); });
$('descargar').onclick = () => { bajar('marta.md', escribirGuion(G), 'text/markdown'); decir('Descargado: marta.md. Es el archivo que se publica con el juego.'); };
$('usar').onclick = () => { localStorage.setItem(AQUI, escribirGuion(G)); decir('Listo: el juego usa estos personajes en este aparato.'); };
$('original').onclick = () => { if (!confirm('¿Descartar tus cambios y volver a los personajes publicados?')) return; localStorage.removeItem(BORRADOR); localStorage.removeItem(AQUI); G = structuredClone(base); cual = null; pintar(); decir('Tienes los personajes publicados.'); };
$('publicar').hidden = !BUZON.url; $('publicar').onclick = async () => { try { if (await buzon('publicar', { personajes: escribirGuion(G) })) decir('Publicado. Las gafas lo usarán la próxima vez que abran el juego.'); } catch (e) { decir(`No se ha publicado: ${e.message}`); } };

function pintar() { const s = scrollY; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.ver === vista); $('pie').hidden = vista === 'resultados'; ({ personajes: verPersonajes, evaluacion: verEvaluacion, resultados: verResultados }[vista] || verPersonajes)(); scrollTo(0, s); }
for (const b of document.querySelectorAll('nav button')) b.onclick = () => { vista = b.dataset.ver; history.replaceState(null, '', '#' + vista); pintar(); scrollTo(0, 0); };
$('ficha').onclick = (e) => { if (e.target === $('ficha')) $('ficha').close(); };
try {
  await completarConexion().catch((e) => alert(e.message)); base = await publicados(); const b = localStorage.getItem(BORRADOR); G = b ? { ...leerGuion(b), comun: base.comun } : structuredClone(base); if (!Object.keys(G.fichas).length) G = structuredClone(base);
  decir(b ? 'Tienes cambios guardados en este navegador.' : 'Tienes los personajes publicados.'); pintar();
} catch (e) { cuerpo.replaceChildren(h('p', {}, `No se ha podido cargar: ${e.message}`)); }
