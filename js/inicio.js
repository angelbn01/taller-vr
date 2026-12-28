// Pantalla inicial: opciones y entrada en la sesión.
import * as THREE from 'three';
import { entrar, opciones, medida, preparar, nombrePaso, CLAVE_CAJA, guardada } from './juego.js';
import { cargarRecursos, logoApilado } from './taller.js';
import { estadoMicro, pedirMicro } from './mostrador.js';
import { enviar, informes, QUIEN, alGuardar, porGuardar } from './informe.js';
import { cargarGuion, activas, AQUI } from './charla.js';
import { BUZON } from './contenido.js';
import { hayClave, conectar, completarConexion, claveCompartida, saldo } from './ia.js';
import { dibujar } from './tele.js';
import { simularGafas, manejarConRaton, AYUDA_ORDENADOR } from './ordenador.js';

const $ = (id) => document.getElementById(id), decir = (t) => { $('estado').textContent = t; };
for (const k of ['zurdo', 'examen', 'habitacion', 'consejos']) { $(k).checked = opciones[k] = (localStorage.getItem('rodi.' + k) ?? (k === 'habitacion' || k === 'consejos' ? '1' : '0')) === '1'; $(k).onchange = () => { opciones[k] = $(k).checked; localStorage.setItem('rodi.' + k, opciones[k] ? '1' : '0'); }; }
// Personajes: los reparte la hoja de Google y no se puede entrar hasta tenerlos. Aquí solo se elige uno para el modo examen
let hoja = 'cargando'; const google = (t) => { $('google').textContent = t; $('google').hidden = !t; };
function pedirHoja() {
  hoja = 'cargando'; ofrecer(); if (BUZON.url) google('Cargando los personajes de Google. Espera un momento…');
  return cargarGuion().then((G) => { hoja = 'lista'; ponerFichas(G); verGuardado(); }).catch((e) => { console.warn(e); hoja = 'fallo'; google('No he podido cargar los personajes de Google. Revisa el wifi y vuelve a intentarlo.'); }).finally(() => ofrecer());
}
// Resultados: se dice cuándo se están guardando y cuándo están guardados
let hubo = false;
function verGuardado(s = { faltan: porGuardar() }) {
  if (hoja !== 'lista' || !BUZON.url) return; hubo ||= s.enviando || s.faltan > 0;
  google(s.enviando ? 'Guardando resultados en Google. No cierres esta página…' : s.faltan ? `${s.faltan === 1 ? 'Queda 1 resultado' : `Quedan ${s.faltan} resultados`} por guardar en Google. Lo sigo intentando.` : hubo ? 'Resultados guardados en Google.' : 'Personajes de Google cargados.');
}
alGuardar(verGuardado); addEventListener('online', () => enviar());
const ponerFichas = (G) => { for (const f of activas(G)) $('ficha').add(new Option(f.nombre, f.n)); $('ficha').value = opciones.ficha = Number(localStorage.getItem('rodi.ficha')) || 0; if ($('ficha').selectedIndex < 0) $('ficha').value = opciones.ficha = 0; $('propios').hidden = !!BUZON.url || !localStorage.getItem(AQUI); };
$('originales').onclick = () => { localStorage.removeItem(AQUI); location.reload(); };
$('quien').value = localStorage.getItem(QUIEN) || ''; $('quien').oninput = () => localStorage.setItem(QUIEN, $('quien').value.trim());
if (BUZON.url) { $('registro').hidden = false; $('quien').placeholder = 'Por ejemplo, 1234'; }
$('ficha').onchange = () => { opciones.ficha = Number($('ficha').value); localStorage.setItem('rodi.ficha', opciones.ficha); };
const verFicha = () => { $('cualFicha').hidden = !$('examen').checked; }; $('examen').addEventListener('change', verFicha); verFicha();
// La voz de Marta: conexión con OpenRouter y permiso del micrófono
async function verMarta() {
  const clave = hayClave(), micro = await estadoMicro(); $('conectar').hidden = clave; $('micro').hidden = micro === 'granted';
  $('marta').className = clave && micro === 'granted' ? 'lista' : ''; $('marta').textContent = clave && micro === 'granted' ? 'Lista para hablar.' : [!clave && 'Falta conectar con OpenRouter.', micro === 'denied' ? 'El micrófono está bloqueado: permítelo en el candado de la barra de direcciones.' : micro !== 'granted' && 'Falta permitir el micrófono.'].filter(Boolean).join(' ');
  if (clave) saldo().then(({ queda }) => { if (queda !== null) $('marta').textContent += ` Saldo: ${queda.toFixed(2).replace('.', ',')} $.`; }).catch(() => { $('marta').className = ''; $('marta').textContent = 'La conexión con OpenRouter no responde. Revisa el wifi o vuelve a conectarla.'; $('conectar').hidden = claveCompartida(); });
}
$('conectar').onclick = () => conectar();
$('micro').onclick = async () => { try { await pedirMicro(); } catch { /* lo cuenta verMarta */ } verMarta(); };
completarConexion().catch((e) => decir(e.message)).then(verMarta);
const admite = async (m) => { try { return !!(await navigator.xr?.isSessionSupported(m)); } catch { return false; } };

async function mirarGafas() {
  const si = await Promise.race([admite('immersive-vr'), new Promise((r) => setTimeout(r, 4000, true))]); // si las gafas no contestan, se deja intentar
  if (!si) decir('Este navegador no tiene gafas conectadas. Ábrelo en las Quest o prueba en el ordenador.');
}
async function empezar(seguir = false) {
  if (hoja === 'fallo') return pedirHoja(); if (hoja !== 'lista') return;
  if (!navigator.xr) return decir('Este navegador no tiene gafas conectadas. Ábrelo en las Quest o prueba en el ordenador.');
  if (BUZON.url && !opciones.ordenador && !$('quien').value.trim()) { $('quien').focus(); return decir('Escribe arriba tu código, para guardar tu resultado, y vuelve a pulsar.'); }
  decir('Entrando…');
  try { await entrar(fin, seguir); decir(''); } catch (e) {
    if (e.name === 'InvalidStateError') return location.reload(); // el navegador aún tiene otra sesión abierta
    if (e.name === 'SecurityError' || e.name === 'NotAllowedError') return decir('Ya está todo cargado. Pulsa el botón otra vez. (' + e.name + ')'); // tardó tanto que las gafas olvidaron la pulsación
    decir(`No se ha podido entrar (${e.name}). ${e.message}`);
  }
}
function fin() { // al volver a la página
  contar(); verGuardado(); document.getElementById('ayuda')?.remove(); ofrecer();
  decir(medida.n ? `Sesión terminada. Fluidez: ${Math.round((1000 * medida.n) / medida.suma)} imágenes por segundo, ${((100 * medida.peores) / medida.n).toFixed(1).replace('.', ',')} % de cortes.` : 'Sesión terminada.');
}
const contar = () => { const n = informes().length; $('hechas').textContent = n ? `${n} ${n === 1 ? 'partida guardada' : 'partidas guardadas'} en este aparato.` : ''; }; contar();
$('entrar').onclick = () => empezar();
$('seguir').onclick = () => empezar(true);
function ofrecer() { const g = guardada(), ya = hoja === 'lista'; $('seguir').hidden = !g || !ya; if (g) $('seguir').textContent = `Continuar en: ${nombrePaso(g)}`; $('entrar').disabled = $('ordenador').disabled = hoja === 'cargando'; $('entrar').textContent = hoja === 'cargando' ? 'Cargando…' : !ya ? 'Volver a intentarlo' : g ? 'Empezar de nuevo' : 'Entrar en el taller'; $('entrar').className = g && ya ? 'sec' : ''; }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { ofrecer(); enviar(); } });
$('ordenador').onclick = async () => {
  if (hoja !== 'lista') return empezar();
  const nuevo = !window.gafas, g = await simularGafas(); opciones.ordenador = true;
  if (nuevo) manejarConRaton(g, THREE, () => opciones.zurdo);
  const a = Object.assign(document.createElement('div'), { id: 'ayuda', textContent: AYUDA_ORDENADOR }); document.body.append(a);
  await empezar();
};
pedirHoja(); enviar(); // y los resultados que se quedaron sin red
window.webLista = true; const aviso = sessionStorage.getItem('rodi.aviso'); sessionStorage.removeItem('rodi.aviso');
decir('Preparando el taller…');
setTimeout(() => preparar().catch(() => {}).finally(() => { // deja que se pinte la página antes del trabajo gordo
  decir(aviso === 'sesión anterior' ? 'Había una partida atascada y la he cerrado. Ya puedes entrar.' : aviso ? `La imagen se cortó y te he sacado. ${guardada() ? `Tu partida está guardada en «${nombrePaso(guardada())}». Pulsa Continuar.` : 'Ya puedes volver a entrar.'}` : '');
  ofrecer(); mirarGafas();
}), 60);
const caja = localStorage.getItem(CLAVE_CAJA); // solo queda si la última partida no acabó bien
if (caja) { const c = JSON.parse(caja); $('caja').hidden = false; $('caja').textContent = `${c.cerrada ? 'En la última partida hubo algún corte' : `La última partida se cortó a las ${c.hora}, en «${c.sitio}»`}. Mándame esto: ${navigator.userAgent.match(/OculusBrowser\/[\d.]+/)?.[0] || ''} · ${c.sitio} · ${c.fps} fps · ${c.geo}/${c.tex} · ${c.mem} MB${c.cortes?.length ? ' · ' + c.cortes.join(', ') : ''}${c.hz ? ` · ${Math.round(c.hz)} Hz` : ''}${c.parones?.length ? ' · parones: ' + c.parones.join(', ') : ''}${c.fallos.length ? ' · ' + c.fallos.join(' | ') : ''}`; } // se queda a la vista hasta la siguiente partida
cargarRecursos().then(() => { const c = $('logo'); c.width = 1240; c.height = 630; logoApilado(c.getContext('2d'), 0, 0, 188); }).catch(() => {});
// Los dibujos de la guía solo se mueven mientras se ven, y nunca con las gafas dentro del taller
{ const L = [...document.querySelectorAll('[data-dibujo]')], quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, pinta = (c, t) => dibujar(c.getContext('2d'), c.dataset.dibujo, t), vistos = new Set(); let id = 0, ultimo = 0;
  const cada = (t) => { id = 0; if (!vistos.size) return; if (t - ultimo > 32 && !document.getElementById('ayuda')) { ultimo = t; for (const c of vistos) pinta(c, t / 1000); } id = requestAnimationFrame(cada); };
  for (const c of L) pinta(c, 1.2);
  if (!quieto) { const o = new IntersectionObserver((E) => { for (const e of E) vistos[e.isIntersecting ? 'add' : 'delete'](e.target); if (vistos.size && !id) id = requestAnimationFrame(cada); }); for (const c of L) o.observe(c); } }
