// Pantalla inicial: opciones y entrada en la sesión.
import * as THREE from 'three';
import { entrar, opciones, medida, preparar, nombrePaso, CLAVE_PARTIDAS, CLAVE_CAJA, guardada } from './juego.js';
import { cargarRecursos, logoApilado } from './taller.js';
import { simularGafas, manejarConRaton, AYUDA_ORDENADOR } from './ordenador.js';

const $ = (id) => document.getElementById(id), decir = (t) => { $('estado').textContent = t; };
for (const k of ['zurdo', 'examen', 'habitacion']) { $(k).checked = opciones[k] = (localStorage.getItem('rodi.' + k) ?? (k === 'habitacion' ? '1' : '0')) === '1'; $(k).onchange = () => { opciones[k] = $(k).checked; localStorage.setItem('rodi.' + k, opciones[k] ? '1' : '0'); }; }
const admite = async (m) => { try { return !!(await navigator.xr?.isSessionSupported(m)); } catch { return false; } };

async function mirarGafas() {
  const si = await Promise.race([admite('immersive-vr'), new Promise((r) => setTimeout(r, 4000, true))]); // si las gafas no contestan, se deja intentar
  if (!si) decir('Este navegador no tiene gafas conectadas. Ábrelo en las Quest o prueba en el ordenador.');
}
async function empezar(seguir = false) {
  if (!navigator.xr) return decir('Este navegador no tiene gafas conectadas. Ábrelo en las Quest o prueba en el ordenador.');
  decir('Entrando…');
  try { await entrar(fin, seguir); decir(''); } catch (e) {
    if (e.name === 'InvalidStateError') return location.reload(); // el navegador aún tiene otra sesión abierta
    if (e.name === 'SecurityError' || e.name === 'NotAllowedError') return decir('Ya está todo cargado. Pulsa el botón otra vez. (' + e.name + ')'); // tardó tanto que las gafas olvidaron la pulsación
    decir(`No se ha podido entrar (${e.name}). ${e.message}`);
  }
}
function fin() { // al volver a la página
  document.getElementById('ayuda')?.remove(); ofrecer();
  decir(medida.n ? `Sesión terminada. Fluidez: ${Math.round((1000 * medida.n) / medida.suma)} imágenes por segundo, ${((100 * medida.peores) / medida.n).toFixed(1).replace('.', ',')} % de cortes.` : 'Sesión terminada.');
}
$('entrar').onclick = () => empezar();
$('seguir').onclick = () => empezar(true);
function ofrecer() { const g = guardada(); $('seguir').hidden = !g; if (g) $('seguir').textContent = `Continuar en: ${nombrePaso(g)}`; $('entrar').textContent = g ? 'Empezar de nuevo' : 'Entrar en el taller'; $('entrar').className = g ? 'sec' : ''; }
document.addEventListener('visibilitychange', () => { if (!document.hidden) ofrecer(); });
$('ordenador').onclick = async () => {
  const nuevo = !window.gafas, g = await simularGafas(); opciones.ordenador = true;
  if (nuevo) manejarConRaton(g, THREE, () => opciones.zurdo);
  const a = Object.assign(document.createElement('div'), { id: 'ayuda', textContent: AYUDA_ORDENADOR }); document.body.append(a);
  await empezar();
};
$('csv').onclick = () => {
  const f = JSON.parse(localStorage.getItem(CLAVE_PARTIDAS) || '[]'); if (!f.length) return decir('Todavía no hay partidas terminadas.');
  const c = Object.keys(f[0]), csv = '\ufeff' + [c, ...f.map((x) => c.map((k) => x[k]))].map((l) => l.join(';')).join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'rodi_partidas.csv' }); a.click(); URL.revokeObjectURL(a.href);
};
localStorage.removeItem('rodi.zona'); // de la versión anterior
window.webLista = true; const aviso = sessionStorage.getItem('rodi.aviso'); sessionStorage.removeItem('rodi.aviso');
decir('Preparando el taller…');
setTimeout(() => preparar().catch(() => {}).finally(() => { // deja que se pinte la página antes del trabajo gordo
  decir(aviso === 'sesión anterior' ? 'Había una partida atascada y la he cerrado. Ya puedes entrar.' : aviso ? `La imagen se cortó y te he sacado. ${guardada() ? `Tu partida está guardada en «${nombrePaso(guardada())}». Pulsa Continuar.` : 'Ya puedes volver a entrar.'}` : '');
  ofrecer(); mirarGafas();
}), 60);
const caja = localStorage.getItem(CLAVE_CAJA); // solo queda si la última partida no acabó bien
if (caja) { const c = JSON.parse(caja); $('caja').hidden = false; $('caja').textContent = `${c.cerrada ? 'En la última partida hubo algún corte' : `La última partida se cortó a las ${c.hora}, en «${c.sitio}»`}. Mándame esto: ${navigator.userAgent.match(/OculusBrowser\/[\d.]+/)?.[0] || ''} · ${c.sitio} · ${c.fps} fps · ${c.geo}/${c.tex} · ${c.mem} MB${c.cortes?.length ? ' · ' + c.cortes.join(', ') : ''}${c.hz ? ` · ${Math.round(c.hz)} Hz` : ''}${c.parones?.length ? ' · parones: ' + c.parones.join(', ') : ''}${c.fallos.length ? ' · ' + c.fallos.join(' | ') : ''}`; } // se queda a la vista hasta la siguiente partida
cargarRecursos().then(() => { const c = $('logo'); c.width = 1240; c.height = 630; logoApilado(c.getContext('2d'), 0, 0, 188, '#64666c', '#ffffff'); }).catch(() => {});
