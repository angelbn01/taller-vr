// Página de central: personajes de Marta, qué se evalúa y resultados. Escribe el mismo formato que lee el juego (marta.md).
import { leerGuion, escribirGuion, enFilas, leerHoja, noEsDeTu, nombreSecreto, publicados, activas, Charla, CARAS, FINALES, CUANTAS, COMPRUEBA, AQUI, CRITERIOS } from './charla.js';
import { informes, INFORMES } from './informe.js';
import { hayClave, conectar, completarConexion, redactar } from './ia.js';
import { TRABAJOS, CASOS, PIEZA_NUEVA, OBJETOS, DECISIONES, NOMBRE_CRITERIO, BUZON, PASOS, PRUEBAS } from './contenido.js';

const $ = (id) => document.getElementById(id), BORRADOR = 'rodi.borrador', PARTIDA_DE = 'rodi.borrador.hoja', cuerpo = $('cuerpo');
// Todo el texto entra como texto, nunca como HTML: los informes vienen de fuera
function h(tipo, x = {}, ...hijos) {
  const [t, ...cl] = tipo.split('.'), e = document.createElement(t); if (cl.length) e.className = cl.join(' ');
  for (const [k, v] of Object.entries(x)) { if (k.startsWith('on')) e[k] = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  e.append(...hijos.flat().filter((c) => c !== null && c !== undefined && c !== false)); return e;
}
let G, base, hoja = null, avisa = null, cual, vista = location.hash.slice(1) || 'personajes';
const euros = (n) => `${n} €`, total = TRABAJOS.filter((t) => t.necesario).reduce((s, t) => s + t.precio, 0);
const decir = (t) => { $('estado').textContent = t; };
let espera; const cambiado = () => { clearTimeout(espera); espera = setTimeout(() => { localStorage.setItem(BORRADOR, escribirGuion(G)); if (hoja) localStorage.setItem(PARTIDA_DE, hoja); decir(BUZON.url ? 'Tienes lo que hay en la hoja de Google.' : 'Cambios guardados en este navegador. Aún no están en las gafas.'); verGuardar(); avisa?.(); }, 300); };
// Con la hoja de Google: ¿lo que hay en pantalla es lo mismo que hay en la hoja?
const igual = (A, B) => JSON.stringify(enFilas(A)) === JSON.stringify(enFilas(B)), sucio = () => !!BUZON.url && !!hoja && !igual(G, base); let guardando = false;
function verGuardar() { if (!BUZON.url) return; const s = sucio(); $('publicar').disabled = guardando || !s; $('original').disabled = guardando || !s; $('publicar').textContent = guardando ? 'Guardando…' : 'Guardar cambios'; if (s && !guardando) decir('Tienes cambios sin guardar. Pulsa «Guardar cambios».'); }
addEventListener('beforeunload', (e) => { if (guardando || (G && sucio())) e.preventDefault(); });

// ---------- Campos ----------
const campo = (titulo, ayuda, control) => { if (control.matches('input,textarea,select')) control.setAttribute('aria-label', titulo); return h('div', {}, h('h3', {}, titulo), ayuda && h('p.gris', {}, ayuda), control); };
const bloque = (titulo, ayuda, ...campos) => h('section.bloque', {}, h('div', {}, h('h2', {}, titulo), ayuda && h('p.gris', {}, ayuda)), h('div.campos', {}, ...campos)), quitar = (que, f) => h('button.x', { title: que, 'aria-label': que, onclick: f }, '×');
let probando = false; // el panel para hablar con ella por escrito
const texto = (o, k, ph = '', alCambiar) => h('textarea', { value: o[k] || '', placeholder: ph, rows: 2, oninput: (e) => { o[k] = e.target.value; cambiado(); alCambiar?.(); } });
const corto = (o, k, ph = '', alCambiar) => h('input', { type: 'text', value: o[k] || '', placeholder: ph, oninput: (e) => { o[k] = e.target.value; cambiado(); alCambiar?.(); } });
const elegir = (o, k, op) => { const s = h('select', { onchange: (e) => { o[k] = e.target.value; cambiado(); } }, Object.entries(op).map(([v, t]) => h('option', { value: v }, t))); s.value = o[k]; return s; };

// ---------- Personajes ----------
function verPersonajes(deshacer) {
  const F = Object.values(G.fichas); if (!G.fichas[cual]) cual = F[0]?.n; const f = G.fichas[cual];
  const lista = h('div.lateral', {}, h('div.lista', {}, F.map((x) => h('button', { 'aria-current': x.n === cual, onclick: () => { cual = x.n; pintar(); } }, h('span', {}, x.nombre), !x.activa && h('small', {}, 'apagada')))),
    h('button', { onclick: () => nueva({ nombre: 'Personaje nuevo', hola: 'Hola, vengo a por el coche.', cara: 'neutra', inicial: 40, situacion: '', preguntas: [], secretos: {}, maximo: 300, decide: 'si te enseña la foto, te lo explica claro y el total no pasa de tu máximo, aceptas las dos cosas.', bueno: 'acepta_todo', preocupa: [], activa: true }) }, 'Crear personaje'));
  if (!f) return cuerpo.replaceChildren(h('div.dos', {}, lista, h('p', {}, 'Crea un personaje para empezar.')));
  const maximo = h('p.gris', {}), ponMaximo = () => { maximo.textContent = f.maximo >= total ? `Los neumáticos y las pastillas suman ${euros(total)}: se lo puede permitir.` : f.maximo >= 180 ? `Solo le llega para los neumáticos (180 €). El total son ${euros(total)}.` : 'No le llega ni para los neumáticos.'; }; ponMaximo();
  const nivel = h('span', {}), ponNivel = () => { nivel.textContent = f.inicial < 25 ? 'Muy desconfiada' : f.inicial < 40 ? 'Desconfiada' : f.inicial < 55 ? 'Normal' : f.inicial < 70 ? 'Tranquila' : 'Muy confiada'; }; ponNivel();
  const una = (o, k, ph, que) => { const e = texto(o, k, ph); e.rows = 1; e.setAttribute('aria-label', que); return e; };
  const preguntas = h('div', {}), verPreguntas = () => preguntas.replaceChildren(...[f.preguntas.length > 0 && h('div.dialogo', {}, h('p.gris', {}, 'Tú preguntas'), h('p.gris', {}, 'Cómo debería responderte'), h('span', {}), ...f.preguntas.flatMap((p, i) => [una(p, 'q', 'Lo que preguntas, con tus palabras', 'Pregunta'), una(p, 'r', 'Por ejemplo: Te enseña la foto y te lo explica', 'Respuesta ideal'), quitar('Quitar esta pregunta', () => { f.preguntas.splice(i, 1); cambiado(); verPreguntas(); })])), f.preguntas.length < CUANTAS && h('button', { onclick: () => { f.preguntas.push({ q: '', r: '' }); verPreguntas(); } }, 'Añadir pregunta')].filter(Boolean)); verPreguntas();
  const secretos = h('div', {}), verSecretos = () => secretos.replaceChildren(...[...Object.keys(f.secretos).map((k) => h('div.fila.arriba', {}, h('div.crece', {}, una(f.secretos, k, 'Por ejemplo: el viernes te vas de viaje con tus hijos', 'Solo lo cuentas si te preguntan')), quitar('Quitar esto', () => { delete f.secretos[k]; cambiado(); verSecretos(); }))), Object.keys(f.secretos).length < CUANTAS && h('div.fila', {}, h('div.crece', {}, nuevoSecreto), h('button', { onclick: () => { const t = nuevoSecreto.value.trim(); if (!t) return nuevoSecreto.focus(); f.secretos[nombreSecreto(f, t)] = t; nuevoSecreto.value = ''; cambiado(); verSecretos(); } }, 'Añadir'))].filter(Boolean)), nuevoSecreto = h('input', { type: 'text', placeholder: 'Por ejemplo: el viernes te vas de viaje con tus hijos' }); verSecretos();
  const boton = () => { const b = lista.querySelector('[aria-current=true] span'); if (b) b.textContent = f.nombre; };
  // Todo se escribe hablándole a Marta de tú. Si algo no lo está, se avisa y la IA lo puede pasar
  const tono = h('div.tono', { hidden: true, role: 'status' }); let anterior = null; avisa = () => {
    const mal = [[f.situacion, 'cómo es'], [f.decide, 'qué la convence'], ...Object.values(f.secretos).map((t) => [t, 'lo que solo cuenta si le preguntan']), ...f.preguntas.map((p) => [p.r, 'una respuesta ideal'])].filter(([t]) => noEsDeTu(t)); tono.hidden = !mal.length && !anterior;
    tono.replaceChildren(h('span', {}, mal.length ? `Hay textos que no le hablan a Marta de tú (${[...new Set(mal.map(([, n]) => n))].join(', ')}). Escríbelos como «Eres…», «Llegas…», «Te molesta…».` : 'Textos pasados a «Eres…». Repásalos antes de guardar.'), ...[mal.length && hayClave() && h('button.si', { onclick: pasar }, 'Pasarlo a «Eres…»'), anterior && h('button', { onclick: () => { Object.assign(f, anterior); anterior = null; cambiado(); pintar(); } }, 'Deshacer')].filter(Boolean));
  };
  const pasar = async (e) => { e.target.disabled = true; e.target.textContent = 'Reescribiendo…'; const K = Object.keys(f.secretos), copia = structuredClone({ situacion: f.situacion, decide: f.decide, secretos: f.secretos, preguntas: f.preguntas });
    try { const d = await redactar({ situacion: f.situacion, decide: f.decide, secretos: Object.values(f.secretos), respuestas: f.preguntas.map((p) => p.r || '') }); f.situacion = d.situacion; f.decide = d.decide; K.forEach((k, i) => { f.secretos[k] = d.secretos[i]; }); f.preguntas.forEach((p, i) => { p.r = d.respuestas[i]; }); cambiado(); if (G.fichas[cual] !== f) return; pintar(copia); } catch (x) { console.warn(x); decir('No se ha podido reescribir. Prueba otra vez.'); avisa(); } };
  if (deshacer) anterior = deshacer; avisa();
  const nombre = corto(f, 'nombre', 'Nombre del personaje', boton); nombre.classList.add('titulo'); nombre.setAttribute('aria-label', 'Nombre del personaje'); nombre.title = 'El nombre solo lo ves tú y el mecánico al terminar';
  const forma = h('div', {},
    h('div.cab', {}, h('div.crece', {}, nombre, h('p.gris', {}, 'El nombre solo lo ves tú y el mecánico al terminar.')),
      h('label.interruptor', {}, h('input', { type: 'checkbox', checked: f.activa, onchange: (e) => { if (!e.target.checked && activas(G).length < 2) { e.target.checked = true; return decir('Tiene que quedar al menos un personaje encendido.'); } f.activa = e.target.checked; cambiado(); pintar(); } }), 'Sale en las partidas'),
      h('button', { 'aria-expanded': probando, onclick: () => { probando = !probando; pintar(); if (probando) document.querySelector('.prueba input[type=text]')?.focus(); } }, probando ? 'Cerrar la prueba' : 'Probar a Marta')),
    tono,
    bloque('Quién es', 'Escribe hablándole a ella, como a una actriz: «Eres…», «Llegas…», «Te molesta…».',
      campo('Cómo eres y cómo actúas', 'Tu situación, tu humor, qué te molesta y qué agradeces.', texto(f, 'situacion', 'Eres una persona…')),
      campo('Lo primero que dices', 'Con sus palabras, tal como lo va a decir.', una(f, 'hola', '', 'Lo primero que dices')),
      h('div.par', {}, campo('Tu cara al llegar', null, elegir(f, 'cara', CARAS)), campo('Tu confianza al llegar', null, h('div', {}, h('input', { type: 'range', min: 5, max: 90, step: 5, value: f.inicial, 'aria-label': 'Confianza al llegar', oninput: (e) => { f.inicial = +e.target.value; ponNivel(); cambiado(); } }), nivel)))),
    bloque('La conversación', 'Lo que pregunta y lo que se guarda. Marta no ve las respuestas ideales: sirven para evaluar al mecánico.',
      campo('Preguntas que haces', null, preguntas), campo('Lo que solo cuentas si te preguntan', 'Es lo que el mecánico tiene que descubrir.', secretos)),
    bloque('La decisión', 'Cuánto puede gastar y qué tiene que pasar para que diga que sí.',
      h('div.par', {}, campo('Dinero máximo', null, h('div', {}, h('div.euros', {}, h('input', { type: 'number', min: 0, step: 10, value: f.maximo, 'aria-label': 'Dinero máximo en euros', oninput: (e) => { f.maximo = Math.max(0, Math.round(+e.target.value || 0)); ponMaximo(); cambiado(); } })), maximo)), campo('El mejor final posible', null, elegir(f, 'bueno', FINALES))),
      campo('Qué te convence', 'Lo que tiene que pasar para que digas que sí.', texto(f, 'decide', 'Si te enseña la foto y te lo explica claro, aceptas…'))),
    bloque('El cuestionario', 'En la última prueba, el mecánico elige los objetos que encajan con ella.',
      campo('Qué te preocupa', 'Uno o dos objetos, tres como mucho.', h('div.chips', {}, Object.entries(OBJETOS).map(([k, t]) => h('label', {}, h('input', { type: 'checkbox', checked: f.preocupa.includes(k), onchange: (e) => { if (e.target.checked && f.preocupa.length > 2) { e.target.checked = false; return decir('Tres objetos como mucho.'); } f.preocupa = e.target.checked ? [...f.preocupa, k] : f.preocupa.filter((q) => q !== k); cambiado(); } }), t))))),
    bloque('Más opciones', null,
      h('details', {}, h('summary', {}, 'Para todas las Martas'), h('p.gris', {}, 'Algo que deba saber o hacer siempre, sea cual sea el personaje.'), texto(G, 'extra', 'Por ejemplo: Sabes que este mes hay una promoción en neumáticos.')),
      h('details', { ontoggle: (e) => { if (e.target.open) e.target.lastChild.textContent = new Charla(G, f.n, ['neumaticos', 'pastillas']).sistema; } }, h('summary', {}, 'Ver todo lo que lee la IA'), h('p.gris', {}, 'Las reglas comunes no se cambian aquí: evitan que Marta se salga del papel, invente averías o acepte pagar más de lo que puede.'), h('pre', {})),
      h('div.fila', {}, h('button', { onclick: () => nueva({ ...structuredClone(f), nombre: `${f.nombre} (copia)` }) }, 'Duplicar personaje'), h('button.nada', { onclick: () => { if (F.length < 2 || (f.activa && activas(G).length < 2)) return decir('Tiene que quedar al menos un personaje encendido.'); if (confirm(`¿Borrar «${f.nombre}»?`)) { delete G.fichas[cual]; cual = null; cambiado(); pintar(); } } }, 'Borrar personaje'))));
  cuerpo.replaceChildren(h('div.dos', {}, lista, forma), ...(probando ? [probador(f)] : []));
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
  caja.append(h('div.fila', {}, h('h2.crece', {}, 'Probar a Marta'), quitar('Cerrar la prueba', () => { probando = false; pintar(); })), ...(hayClave() ? [] : [h('p', {}, 'Para hablar con ella hay que conectar la IA en este navegador.')]), ...(hayClave() ? [h('p.gris', {}, 'Háblale por escrito, como si fueras el mecánico. Usa lo que tengas puesto ahora mismo.'), h('div.barra', { title: 'Confianza' }, barra), marcas, hilo, h('p.gris', {}, 'Le enseñas en la tablet:'), tablet, h('div.fila', {}, h('div.crece', {}, entrada), enviar), h('button.nada', { onclick: empezar }, 'Empezar de nuevo')] : [h('button.si', { onclick: conectar }, 'Conectar con OpenRouter')]));
  empezar(); return caja;
}

// ---------- Qué se evalúa ----------
function verEvaluacion() {
  const lista = h('div', {}), ver = () => { const suma = G.puntos.reduce((s, p) => s + p.peso, 0);
    lista.replaceChildren(h('div.eval.nombres', {}, ['Punto', 'Quién lo comprueba', 'Vale', ''].map((t) => h('span', {}, t))), ...G.puntos.map((p, i) => { const que = texto(p, 'texto', 'Por ejemplo: Le ofrece una cita para los frenos'), quien = elegir(p, 'quien', COMPRUEBA); que.rows = 1; que.setAttribute('aria-label', 'Punto'); quien.setAttribute('aria-label', 'Quién lo comprueba');
      return h('div.eval', {}, que, quien, h('input', { type: 'number', min: 1, max: 40, value: p.peso, 'aria-label': 'Cuánto vale', onchange: (e) => { p.peso = Math.max(1, Math.round(+e.target.value || 1)); cambiado(); ver(); } }), quitar('Quitar este punto', () => { G.puntos.splice(i, 1); cambiado(); ver(); })); }),
    h('div.fila.suma', {}, h('button', { disabled: G.puntos.length > 11, onclick: () => { G.puntos.push({ texto: '', peso: 5, quien: 'ia' }); ver(); lista.querySelectorAll('textarea')[G.puntos.length - 1].focus(); } }, 'Añadir punto'), h('p.gris', {}, `Suman ${suma}. En la nota final, la charla vale 40 de 100 y se reparte según estos puntos.`))); }; ver();
  cuerpo.replaceChildren(h('div.cab', {}, h('div', {}, h('h2', {}, 'Qué se mira en cada conversación'), h('p.gris', {}, 'Escribe cada punto como una frase que se pueda contestar con sí o no. La IA lee la conversación entera, en orden, y dice si se hizo y por qué. Lo que el juego sabe seguro, como qué se enseñó antes, lo comprueba él. Doce puntos como máximo.'))), lista);
}

// ---------- Resultados ----------
let traidos = [], filtro = { quien: '', marta: '' };
const fecha = (t) => new Date(t).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const sano = (i) => i && typeof i === 'object' && typeof i.id === 'string' && i.puntos && i.revision && !isNaN(new Date(i.fecha));
function todos() { const m = new Map(), L = [...informes(), ...traidos]; for (const i of L) if (sano(i)) m.set(i.id, { ...i, segundo: i.segundo || m.get(i.id)?.segundo }); for (const i of L) if (i?.de && i.segundo && m.has(i.de)) m.get(i.de).segundo = i.segundo; return [...m.values()].sort((a, b) => new Date(b.fecha) - new Date(a.fecha)); }
function verResultados() {
  const T = todos(), L = T.filter((i) => (!filtro.quien || i.quien === filtro.quien) && (!filtro.marta || i.charla?.nombre === filtro.marta)), con = L.filter((i) => i.charla), media = (l, f) => (l.length ? Math.round(l.reduce((s, x) => s + f(x), 0) / l.length) : 0);
  const logros = new Map(); for (const i of con) for (const p of i.charla.puntos || []) if (p.resultado === 'si' || p.resultado === 'no') { const o = logros.get(p.texto) || { si: 0, n: 0 }; o.n++; o.si += p.resultado === 'si'; logros.set(p.texto, o); }
  const cab = [h('div.cab', {}, h('div.crece', {}, h('h2', {}, 'Resultados'), h('p.gris', {}, BUZON.url ? 'Las partidas de todas las gafas. También están en la hoja de Google, separadas por pestañas.' : 'De momento cada aparato guarda los suyos. Abre esta página en las gafas para verlos, o descarga allí el archivo y ábrelo aquí.')), BUZON.url && h('button.si', { onclick: traer, disabled: trayendo }, trayendo ? 'Cargando de Google…' : traidos.length ? 'Actualizar' : 'Ver los de todas las gafas')), h('div.fila', { style: 'flex-wrap:wrap;margin-left:-10px' }, h('button.nada', { onclick: abrir }, 'Abrir archivo de resultados'), h('button.nada', { disabled: !L.length, onclick: () => bajar('resultados_rodi.json', JSON.stringify(L), 'application/json') }, 'Descargar archivo'), h('button.nada', { disabled: !L.length, onclick: excel }, 'Descargar para Excel'), informes().length > 0 && h('button.nada', { onclick: () => { if (confirm(`¿Borrar los ${informes().length} resultados guardados en este aparato? No se pueden recuperar.`)) { localStorage.removeItem(INFORMES); pintar(); } } }, 'Borrar los de este aparato'))];
  if (!T.length) return cuerpo.replaceChildren(...cab, h('p', {}, 'Todavía no hay partidas terminadas.'));
  const op = (k, vs, t) => { const s = h('select', { 'aria-label': t, onchange: (e) => { filtro[k] = e.target.value; pintar(); } }, h('option', { value: '' }, t), [...new Set(vs.filter(Boolean))].sort().map((v) => h('option', { value: v }, v))); s.value = filtro[k]; return s; };
  cuerpo.replaceChildren(...cab,
    h('div.cifras', {}, [[L.length, L.length === 1 ? 'partida' : 'partidas'], [media(con, (i) => i.puntos.total), 'nota media, sobre 100'], [`${media(con, (i) => (i.charla.decision === i.charla.bueno ? 100 : 0))} %`, 'consigue el mejor final'], [`${media(con, (i) => (i.charla.totalSecretos ? (100 * i.charla.secretos.length) / i.charla.totalSecretos : 100))} %`, 'de lo que Marta no contaba, descubierto']].map(([n, t]) => h('div', {}, h('b', {}, String(n)), t))),
    ...(logros.size ? [h('section.barras', {}, h('h2', { style: 'font-size:19px' }, 'Lo que más cuesta'), [...logros].sort((a, b) => a[1].si / a[1].n - b[1].si / b[1].n).map(([t, o]) => { const k = Math.round((100 * o.si) / o.n); return h('div.logro', {}, h('span', {}, t), h('div.barra', {}, h('i', { style: `width:${k}%;background:${k >= 70 ? '#1a8a4c' : k >= 40 ? '#e08a00' : '#cf3127'}` })), h('span', {}, `${k} %`)); }))] : []),
    h('section.barras', {}, h('div.cab', { style: 'margin:0 0 8px' }, h('h2', { style: 'font-size:19px;margin:0' }, 'Partidas'), h('div.filtros', {}, op('quien', T.map((i) => i.quien), 'Todas las personas'), op('marta', T.map((i) => i.charla?.nombre), 'Todas las Martas'))), h('div.tabla', {}, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Persona', 'Marta', 'Decisión', 'Nota', 'Puntos de la charla'].map((t) => h('th', {}, t)))), h('tbody', {}, L.map((i) => h('tr', { tabIndex: 0, onclick: () => detalle(i), onkeydown: (e) => { if (e.key === 'Enter') detalle(i); } }, h('td', {}, fecha(i.fecha)), h('td', {}, i.quien || '—'), h('td', {}, i.charla?.nombre || 'Sin charla'), h('td', {}, i.charla ? DECISIONES[i.charla.decision] || '' : '—'), h('td', {}, `${i.puntos.total} de ${i.puntos.sobre}`), h('td', {}, i.charla?.puntos?.length ? `${i.charla.puntos.filter((p) => p.resultado === 'si').length} de ${i.charla.puntos.filter((p) => p.resultado !== 'no_aplica').length}` : '—'))))))));
}
const mas = (n) => (n > 0 ? `+${n}` : String(n));
function detalle(i) {
  const c = i.charla, d = $('ficha'), min = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, que = { neumatico: 'neumático', pastilla: 'pastillas', precio: 'presupuesto' };
  d.replaceChildren(h('div.fila', {}, h('div.crece', {}, h('h2', {}, c ? `${c.nombre} · ${i.puntos.total} de ${i.puntos.sobre}` : `Sin charla · ${i.puntos.total} de ${i.puntos.sobre}`), h('p.gris', {}, `${fecha(i.fecha)}${i.quien ? ` · ${i.quien}` : ''} · ${String(i.minutos).replace('.', ',')} min · revisión ${i.puntos.revision}/40${c ? ` · charla ${i.puntos.charla}/40` : ''} · cuestionario ${i.puntos.cuestionario}/20${i.examen ? ' · modo examen' : c?.consejos ? ' · con consejos' : ''}`)), h('button', { onclick: () => d.close() }, 'Cerrar')),
    ...(c ? [h('p', {}, h('b', {}, `${DECISIONES[c.decision]}. `), `«${c.motivo}»`), h('div.par', {}, h('section', {}, h('h3', {}, 'La evaluación'), (c.puntos || []).map((p) => h('div.punto', {}, h(`span.sig.${p.resultado === 'si' ? 'si' : p.resultado === 'no' ? 'no' : 'na'}`, {}, p.resultado === 'si' ? '✓' : p.resultado === 'no' ? '✕' : '–'), h('div', {}, p.texto, h('div.gris', {}, p.resultado === 'no_aplica' ? 'No se dio el caso. ' : '', p.prueba || (p.resultado ? '' : 'No llegó la valoración.'))))),
      c.valora && h('section', {}, h('h3', {}, 'El jefe de taller'), h('p', {}, c.valora.bien), h('p', {}, c.valora.mejorar), c.valora.dijiste && c.valora.mejor && h('p', {}, `En vez de «${c.valora.dijiste}»: «${c.valora.mejor}»`)), h('h3', {}, 'Descubrió'), h('p', {}, `${c.secretos.length} de ${c.totalSecretos} cosas que Marta no contaba.`), i.segundo && h('section', {}, h('h3', {}, 'El segundo intento'), h('p.gris', {}, 'Al terminar vuelve al momento que más le costó. No cambia la nota.'), h('div.hilo', {}, h('p', {}, i.segundo.ella), h('p.yo', {}, i.segundo.antes, h('small', {}, `Antes · confianza ${mas(i.segundo.cambioAntes)}`)), h('p.yo', {}, i.segundo.ahora, h('small', {}, `Ahora · confianza ${mas(i.segundo.cambio)}`)), h('p', {}, i.segundo.responde)))),
      h('section', {}, h('h3', {}, 'La conversación'), h('div.hilo', {}, (c.lineas || []).map((l, k, L) => { const antes = L.slice(0, k).findLast((x) => x.c !== undefined)?.c, dif = l.c === undefined || antes === undefined ? null : l.c - antes; return h(l.quien === 'Marta' ? 'p' : 'p.yo', {}, l.t || '(le enseña la tablet)', h('small', {}, [min(l.s), l.ve && `enseña: ${que[l.ve]}`, dif ? `confianza ${dif > 0 ? '+' : ''}${dif}${l.por ? ` · ${l.por}` : ''}` : null].filter(Boolean).join(' · '))); }))))] : []));
  const paso = new Map(); for (const p of i.pasos || []) if (p.n < 8) paso.set(p.n, (paso.get(p.n) || 0) + (p.s || 0));
  d.append(h('div.par', {}, h('section', {}, h('h3', {}, 'El cuestionario'), i.quiz?.length ? i.quiz.map((q) => h('div.punto', {}, h(`span.sig.${q.puntos === 5 ? 'si' : q.puntos ? 'na' : 'no'}`, {}, q.puntos), h('div', {}, PRUEBAS.find((p) => p.id === q.id)?.titulo || q.id, h('div.gris', {}, q.mal?.length ? `Se equivocó con: ${q.mal.join(' / ')}. ` : q.fallos ? `${q.fallos} fallos. ` : 'A la primera. ', q.fallos && q.buena ? `Era: ${q.buena}.` : '')))) : h('p.gris', {}, 'No llegó a hacerlo.')),
    paso.size > 0 && h('section', {}, h('h3', {}, 'La revisión del coche'), [...paso].map(([n, s]) => { const mal = (i.errores || []).filter((e) => e.n === n); return h('div.punto', {}, h(`span.sig.${mal.length ? 'na' : 'si'}`, {}, mal.length || '✓'), h('div', {}, `${PASOS[n]} · ${min(s)}`, mal.length > 0 && h('div.gris', {}, [...new Set(mal.map((e) => e.t))].join(' ')))); }))));
  d.showModal();
}
function bajar(nombre, contenido, tipo) { const a = h('a', { href: URL.createObjectURL(new Blob([contenido], { type: tipo })), download: nombre }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function excel() { // una fila por partida y una columna por punto evaluado; sirve también para Power BI
  const L = todos(), P = [...new Set(L.flatMap((i) => (i.charla?.puntos || []).map((p) => p.texto)))], filas = L.map((i) => { const c = i.charla; return [i.id, i.fecha, i.quien, c?.nombre, c ? DECISIONES[c.decision] : '', c?.motivo, i.puntos.total, i.puntos.revision, i.puntos.charla ?? '', i.puntos.cuestionario, i.puntos.aceptado, i.puntos.necesario, i.minutos, i.examen ? 'sí' : 'no', c?.consejos ? 'sí' : 'no', c?.confianza?.at(-1) ?? '', c ? `${c.secretos.length} de ${c.totalSecretos}` : '', ...P.map((t) => { const r = c?.puntos?.find((p) => p.texto === t)?.resultado; return { si: 'sí', no: 'no', no_aplica: 'no aplica' }[r] || ''; }), ...PRUEBAS.map((q) => i.quiz?.find((x) => x.id === q.id)?.puntos ?? ''), (c?.lineas || []).map((l) => `${l.quien}: ${l.t}`).join(' / ')]; });
  const celda = (x) => { let t = String(x ?? '').replace(/[\r\n]+/g, ' '); if (/^[=+\-@]/.test(t)) t = "'" + t; return `"${t.replaceAll('"', '""')}"`; }; bajar('resultados_rodi.csv', '\ufeff' + [['Partida', 'Fecha', 'Persona', 'Marta', 'Decisión', 'Motivo', 'Nota', 'Revisión', 'Charla', 'Cuestionario', 'Aceptado €', 'Necesario €', 'Minutos', 'Examen', 'Consejos', 'Confianza final', 'Descubierto', ...P, ...PRUEBAS.map((q) => q.titulo), 'Conversación'], ...filas].map((l) => l.map(celda).join(';')).join('\r\n'), 'text/csv');
}

// ---------- Archivos y buzón ----------
let alAbrir; const pedirArchivo = (tipo, f) => { alAbrir = f; $('archivo').accept = tipo; $('archivo').value = ''; $('archivo').click(); };
$('archivo').onchange = async () => { const a = $('archivo').files[0]; if (a) try { await alAbrir(await a.text()); } catch (e) { alert(e.message); } };
const abrir = () => pedirArchivo('.json', (t) => { let l; try { l = JSON.parse(t); } catch { throw new Error('Ese archivo no es de resultados.'); } l = (Array.isArray(l) ? l : []).filter(sano); if (!l.length) throw new Error('Ese archivo no tiene resultados.'); traidos.push(...l); pintar(); });
async function buzon(que, extra = {}) {
  let clave = sessionStorage.getItem('rodi.central'); if (!clave) { clave = prompt('Contraseña de central'); if (!clave) return null; }
  const r = await (await fetch(BUZON.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ que, clave, ...extra }), signal: AbortSignal.timeout(60000) })).json(); if (!r.bien) { if (/contraseña/.test(r.error)) sessionStorage.removeItem('rodi.central'); throw new Error(r.error || 'El buzón no lo ha aceptado.'); } sessionStorage.setItem('rodi.central', clave); return r;
}
let trayendo = false;
async function traer() { if (trayendo) return; trayendo = true; const ve = () => { if (vista === 'resultados') pintar(); }; ve(); try { const r = await buzon('resultados'); if (r) traidos = r.informes; } catch (e) { alert(`No se han podido traer: ${e.message}`); } finally { trayendo = false; ve(); } }
$('cargar').onclick = () => pedirArchivo('.md,.txt', (t) => { const N = leerGuion(t); if (!activas(N).length) throw new Error('Ese archivo no tiene personajes.'); G = { ...N, comun: base.comun, puntos: N.puntos.length ? N.puntos : base.puntos }; cual = null; cambiado(); pintar(); });
$('descargar').onclick = () => { bajar('marta.md', escribirGuion(G), 'text/markdown'); decir('Descargado: marta.md. Es el archivo que se publica con el juego.'); };
$('usar').onclick = () => { localStorage.setItem(AQUI, escribirGuion(G)); decir('Listo: el juego usa estos personajes en este aparato.'); };
for (const k of ['cargar', 'usar']) $(k).hidden = !!BUZON.url; if (BUZON.url) $('original').textContent = 'Descartar mis cambios';
$('original').onclick = () => { if (!confirm(hoja ? '¿Descartar tus cambios y volver a lo que hay en la hoja de Google?' : '¿Descartar tus cambios y volver a los personajes publicados?')) return; clearTimeout(espera); localStorage.removeItem(BORRADOR); localStorage.removeItem(AQUI); G = structuredClone(base); cual = null; pintar(); decir(hoja ? 'Tienes lo que hay en la hoja de Google.' : 'Tienes los personajes publicados.'); verGuardar(); };
// Guardar: se bloquea la página, se envía, y se vuelve a leer la hoja para comprobar que está. Hasta entonces no se da por guardado.
$('publicar').hidden = !BUZON.url; $('publicar').onclick = async () => {
  if (guardando || !sucio()) return; if (!activas(G).length) return decir('Enciende al menos un personaje («Sale en las partidas») antes de guardar.');
  const sin = Object.values(G.fichas).find((f) => !f.nombre?.trim()); if (sin) { cual = sin.n; vista = 'personajes'; pintar(); return decir('Hay un personaje sin nombre. Pónselo antes de guardar.'); }
  guardando = true; cuerpo.inert = true; clearTimeout(espera); localStorage.setItem(BORRADOR, escribirGuion(G)); localStorage.setItem(PARTIDA_DE, hoja); verGuardar(); decir('Guardando en Google. No cierres esta página…'); let final = '';
  const filas = enFilas(G), mio = (t) => { try { return igual(leerGuion(t), G); } catch { return false; } };
  try {
    let r = null, corte = null; try { r = await buzon('publicar', { ...filas, antes: hoja }); if (!r) final = 'No se ha guardado: falta la contraseña de central.'; } catch (e) { if (e.name !== 'TypeError' && e.name !== 'TimeoutError' && e.name !== 'SyntaxError') throw e; corte = e; } // se cortó la conexión: quizá llegó
    if (r || corte) {
      let ahora = await leerHoja();
      if (r?.cambiada && !mio(ahora)) { if (confirm('Alguien ha cambiado la hoja de Google desde que abriste esta página. ¿La sustituyo por lo que tienes aquí?')) { await buzon('publicar', { ...filas, antes: ahora }); ahora = await leerHoja(); } else final = 'No se ha guardado: la hoja ha cambiado. Con «Descartar mis cambios» verás lo que hay ahora.'; hoja = ahora; base = { ...leerGuion(ahora), comun: base.comun }; }
      if (mio(ahora)) { hoja = ahora; base = { ...leerGuion(ahora), comun: base.comun }; G = structuredClone(base); for (const k of [BORRADOR, PARTIDA_DE, AQUI]) localStorage.removeItem(k); final = `✓ Guardado en Google a las ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}. Las próximas partidas ya lo usan.`; }
      else final ||= 'No se ha guardado. Tus cambios siguen aquí: vuelve a pulsar «Guardar cambios».';
    }
  } catch (e) { final = `No se ha guardado: ${/fetch|network|timed|abort/i.test(e.message) ? 'no hay conexión con Google.' : e.message} Tus cambios siguen aquí.`; }
  guardando = false; cuerpo.inert = false; pintar(); verGuardar(); decir(final);
};

function pintar(x) { const s = scrollY; avisa = null; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.ver === vista); $('pie').hidden = vista === 'resultados'; document.body.classList.toggle('probando', probando && vista === 'personajes'); ({ personajes: verPersonajes, evaluacion: verEvaluacion, resultados: verResultados }[vista] || verPersonajes)(x); scrollTo(0, s); }
for (const b of document.querySelectorAll('nav button')) b.onclick = () => { vista = b.dataset.ver; history.replaceState(null, '', '#' + vista); if (!G) return; pintar(); scrollTo(0, 0); if (vista === 'resultados') solo(); };
const solo = () => { if (BUZON.url && !traidos.length && sessionStorage.getItem('rodi.central')) traer(); }; // con la contraseña ya puesta, se traen sin pedirlo
$('ficha').onclick = (e) => { if (e.target === $('ficha')) $('ficha').close(); };
async function abrirCentral() { try {
  cuerpo.replaceChildren(h('p', {}, BUZON.url ? 'Cargando los personajes de Google. Espera un momento…' : 'Cargando…'));
  await completarConexion().catch((e) => alert(e.message)); base = await publicados(); let b = localStorage.getItem(BORRADOR);
  if (BUZON.url) { hoja = await leerHoja(); base = { ...leerGuion(hoja), comun: base.comun }; if (b && !igual(leerGuion(b), base) && localStorage.getItem(PARTIDA_DE) !== hoja && confirm('La hoja de Google ha cambiado desde tus últimos cambios en esta página. ¿Uso lo que hay en la hoja? Se perderían los cambios que no guardaste.')) b = null; if (!b) localStorage.removeItem(BORRADOR); }
  G = b ? { ...leerGuion(b), comun: base.comun } : structuredClone(base); if (!Object.keys(G.fichas).length) G = structuredClone(base);
  decir(hoja ? 'Tienes lo que hay en la hoja de Google.' : b ? 'Tienes cambios sin publicar, guardados en este navegador.' : 'Tienes los personajes publicados.'); verGuardar(); pintar(); if (vista === 'resultados') solo();
} catch (e) { console.warn(e); G = undefined; $('pie').hidden = true; cuerpo.replaceChildren(h('p', {}, BUZON.url ? 'No he podido cargar los personajes de Google. Revisa la conexión.' : `No se ha podido cargar: ${e.message}`), h('button.si', { onclick: abrirCentral }, 'Volver a intentarlo')); } }
await abrirCentral();
