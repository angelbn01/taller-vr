// Pantalla inicial: opciones y entrada en la sesión.
import * as THREE from 'three';
import { entrar, opciones, medida, porqueFin, CLAVE_PARTIDAS, CLAVE_CAJA, guardada } from './juego.js';
import { cargarRecursos, logoApilado } from './taller.js';
import { simularGafas, manejarConRaton, AYUDA_ORDENADOR } from './ordenador.js';

const $ = (id) => document.getElementById(id), decir = (t) => { $('estado').textContent = t; };
for (const k of ['zurdo', 'examen']) { $(k).checked = opciones[k] = localStorage.getItem('rodi.' + k) === '1'; $(k).onchange = () => { opciones[k] = $(k).checked; localStorage.setItem('rodi.' + k, opciones[k] ? '1' : '0'); }; }
const admite = async (m) => { try { return !!(await navigator.xr?.isSessionSupported(m)); } catch { return false; } };

let modo = null, veHabitacion = false;
const ua = navigator.userAgent, navegador = ua.match(/OculusBrowser\/([\d.]+)/)?.[1];
const porque = () => (navegador ? `Navegador de las gafas ${navegador}. Actualiza el sistema y el navegador en Ajustes, reinicia y vuelve a probar.` : /Windows|Macintosh/.test(ua) ? 'Estás abriendo la web desde el ordenador. Quita el cable o Link y ábrela en el navegador de las propias gafas.' : 'No estás en el navegador de Meta. Ábrela en «Navegador», el que viene con las gafas.');
async function mirarGafas() {
  const [ar, vr] = await Promise.all([admite('immersive-ar'), admite('immersive-vr')]); veHabitacion = ar;
  modo = ar ? 'immersive-ar' : vr ? 'immersive-vr' : null;
  if (vr && !ar) { $('sinver').hidden = false; $('version').textContent = `Tus gafas no dejan que esta web muestre la habitación. ${porque()}`; }
  $('entrar').disabled = !modo; ofrecer();
  if (!modo) decir('Este navegador no tiene gafas conectadas. Ábrelo en las Quest o prueba en el ordenador.');
}
$('sinver').onclick = () => empezar(veHabitacion ? 'immersive-vr' : 'immersive-ar');
async function empezar(m, seguir = false) {
  decir('Entrando…');
  try {
    await entrar(m, () => { document.getElementById('ayuda')?.remove(); decir(porqueFin() ? `La imagen se cortó y te he sacado. ${guardada() ? 'Pulsa «Continuar donde lo dejé»: no has perdido nada.' : 'Vuelve a entrar.'}` : medida.n ? `Sesión terminada. Fluidez: ${Math.round((1000 * medida.n) / medida.suma)} imágenes por segundo, ${((100 * medida.peores) / medida.n).toFixed(1).replace('.', ',')} % de cortes.` : 'Sesión terminada.'); ofrecer(); }, seguir);
    decir('');
  } catch (e) {
    if (m === 'immersive-ar') { $('sinver').hidden = false; if (veHabitacion) $('sinver').textContent = 'Entrar sin ver la habitación'; return decir(`No se ha podido mostrar tu habitación (${e.name}). ${veHabitacion ? e.message : porque()}`); }
    decir(`No se ha podido entrar (${e.name}). ${e.message}`);
  }
}
$('entrar').onclick = () => empezar(modo);
$('seguir').onclick = () => empezar(modo, true);
function ofrecer() { const g = guardada(); $('seguir').hidden = !g || !modo; $('entrar').textContent = g && modo ? 'Empezar de nuevo' : 'Entrar en el taller'; $('entrar').className = g && modo ? 'sec' : ''; }
$('ordenador').onclick = async () => {
  const nuevo = !window.gafas, g = await simularGafas(); opciones.ordenador = true;
  if (nuevo) manejarConRaton(g, THREE, () => opciones.zurdo);
  const a = Object.assign(document.createElement('div'), { id: 'ayuda', textContent: AYUDA_ORDENADOR }); document.body.append(a);
  await empezar('immersive-vr');
};
$('csv').onclick = () => {
  const f = JSON.parse(localStorage.getItem(CLAVE_PARTIDAS) || '[]'); if (!f.length) return decir('Todavía no hay partidas terminadas.');
  const c = Object.keys(f[0]), csv = '\ufeff' + [c, ...f.map((x) => c.map((k) => x[k]))].map((l) => l.join(';')).join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'rodi_partidas.csv' }); a.click(); URL.revokeObjectURL(a.href);
};
mirarGafas();
const caja = localStorage.getItem(CLAVE_CAJA); // solo queda si la última partida no acabó bien
if (caja) { const c = JSON.parse(caja); $('caja').hidden = false; $('caja').textContent = `${c.cerrada ? 'En la última partida hubo algún corte' : `La última partida se cortó a las ${c.hora}, en «${c.sitio}»`}. Mándame esto: ${c.modo} · ${c.sitio} · ${c.fps} fps · ${c.geo}/${c.tex} · ${c.mem} MB${c.cortes?.length ? ' · ' + c.cortes.join(', ') : ''}${c.fallos.length ? ' · ' + c.fallos.join(' | ') : ''}`; } // se queda a la vista hasta la siguiente partida
cargarRecursos().then(() => { const c = $('logo'); c.width = 1240; c.height = 630; logoApilado(c.getContext('2d'), 0, 0, 188, '#64666c', '#ffffff'); }).catch(() => {});
