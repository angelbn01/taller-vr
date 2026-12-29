// Zona, taller y revisión (escenas 0 a 8) y paso a la conversación con Marta (escena 9, en mostrador.js). Siempre en primera persona y con las manos.
import * as THREE from 'three';
import { COLORES as C } from './config.js';
import { PIEZA_NUEVA, CASOS, PASOS, VOZ, INSTRUCCIONES, AYUDA_SEGUNDOS, LIMITE_LEGAL, TRABAJOS, urgenciaNeumatico, urgenciaPastilla, DECISIONES, NOMBRE_CRITERIO, BUZON } from './contenido.js';
import { Zona } from './zona.js';
import { Tele, pintarPantalla } from './tele.js';
import { cargarRecursos, situarTaller, ajustarTaller, orientarReflejos, capturarReflejos, renovarTaller, piezaNueva, frenoDe, crearTaller, crearRejilla, guante, etiqueta } from './taller.js';
import { Tablet } from './tablet.js';
import { prepararSonido, hablar, hablando, callar, sonido, audio } from './sonido.js';
import { Mostrador, prepararCharla } from './mostrador.js';
import { Final } from './final.js';
import { Frenada } from './frenada.js';
import { mando } from './mando.js';
import { hacerInforme, archivar, QUIEN, puntuar, guardado, alGuardar, archivarSegundo } from './informe.js';
import { cargarGuion, refrescarGuion, activas } from './charla.js';
import { locutor, hayClave } from './ia.js';
import { IA } from './config.js';

const V = THREE.Vector3;
const wp = (o) => o.getWorldPosition(new V());
export const opciones = { zurdo: false, examen: false, habitacion: true, ordenador: false, consejos: true, ficha: 0 };

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0.6);
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera();
escena.add(new THREE.HemisphereLight('#ffffff', '#8d9196', 2.4));
const sol = new THREE.DirectionalLight('#ffffff', 1.3); sol.position.set(-1.5, 4, 3); escena.add(sol);

// Mundo gris previo, solo en VR: suelo virtual sobre el que se marca la zona
const previo = new THREE.Group(), cuadros = new THREE.GridHelper(12, 24, '#a3a8ad', '#b7bbc0'); cuadros.position.y = -0.008;
previo.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: '#d5d8db', side: THREE.BackSide })), new THREE.Mesh(new THREE.CircleGeometry(12, 32).rotateX(-Math.PI / 2).translate(0, -0.01, 0), new THREE.MeshBasicMaterial({ color: '#c3c7cb' })), cuadros);
previo.renderOrder = -30; previo.children.forEach((o, i) => { o.renderOrder = i; o.material.depthWrite = false; }); // lo primero que se pinta: todo va encima
previo.visible = false; escena.add(previo);
// Al salirse de la zona el taller se vuelve transparente y se ve la habitación: esta esfera solo borra lo ya pintado.
const velo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); velo.renderOrder = 998; velo.frustumCulled = false; velo.visible = false; escena.add(velo);
function asomar(p) { // p: cabeza respecto a la zona
  const fuera = p ? Math.max(p.z - T.fondo, Math.abs(p.x) - T.ancho / 2, -p.z - 0.2) : 0, k = viendo ? THREE.MathUtils.clamp(fuera / 0.25, 0, 0.9) : 0; velo.visible = k > 0; velo.material.opacity = k;
}

// ---------- Pantalla de la entrada: enseña a marcar la zona y se abre al taller ----------
const tele = new Tele(escena); let frenada = null;
const rotular = (m) => { if (m.aviso?.startsWith('¡')) sonido.bien(); tele.poner(m); if (zona.dicho !== m.voz) { zona.dicho = m.voz; hablar(m.voz); } };
// Cartel que sale cuando las gafas abren su menú encima del juego
const lienzoMenu = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }), texMenu = new THREE.CanvasTexture(lienzoMenu); texMenu.colorSpace = THREE.SRGBColorSpace;
const cartelMenu = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.62), new THREE.MeshBasicMaterial({ map: texMenu, transparent: true, depthTest: false })); cartelMenu.renderOrder = 20; cartelMenu.visible = false; escena.add(cartelMenu);

// ---------- Manos ----------
const manos = {}, porIndice = [];
const rayo = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V(), new V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: C.interfaz })); rayo.visible = false;
const punto = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: C.negro })); punto.visible = false; escena.add(punto);
const buena = () => manos[opciones.zurdo ? 'left' : 'right'], otra = () => manos[opciones.zurdo ? 'right' : 'left'];
for (const i of [0, 1]) {
  const r = renderer.xr.getController(i), a = renderer.xr.getControllerGrip(i); escena.add(r, a);
  r.addEventListener('connected', ({ data }) => {
    if (!data.gamepad) return;
    const lado = data.handedness, m = manos[lado]?.grupo ? manos[lado] : { lado, grupo: new THREE.Group(), posicion: new V(), direccion: new V(), antes: {} };
    if (!m.grupo.parent) { m.guante = guante(lado === 'right'); m.grupo.renderOrder = m.guante.renderOrder = -20; m.grupo.add(m.guante); escena.add(m.grupo); m.mando = mando(lado === 'right'); }
    Object.assign(m, { rayo: r, agarre: a, gamepad: data.gamepad }); a.add(m.mando); m.grupo.visible = true; manos[lado] = m; porIndice[i] = m;
  });
  r.addEventListener('disconnected', () => { const m = porIndice[i]; if (!m) return; if (m === buena()) { soltarGatillo(); devolver(); } m.grupo.visible = false; porIndice[i] = null; });
  r.addEventListener('selectstart', () => { mantiene(true); const m = porIndice[i]; if (!m) return; if (m === buena()) gatillo(); else if (m === otra() && fase?.startsWith('foto')) pideFoto = true; else if (m === otra() && (fase === 'charla' || mostrador.repasando)) mostrador.pulsar(); });
  r.addEventListener('selectend', () => { mantiene(false); if (porIndice[i] === buena()) soltarGatillo(); else if (porIndice[i] && (fase === 'charla' || mostrador.repasando)) mostrador.soltar(); });
  r.addEventListener('squeezestart', () => { if (porIndice[i] && porIndice[i] === buena()) gatillo(); }); // el botón lateral hace lo mismo, por si aprietan ese
  r.addEventListener('squeezeend', () => { if (porIndice[i] === buena()) soltarGatillo(); });
}
function moverManos() {
  const e = new V();
  for (const m of Object.values(manos)) {
    if (!m.grupo.visible) continue;
    m.rayo.matrix.decompose(m.posicion, m.grupo.quaternion, e);
    m.direccion.set(0, 0, -1).applyQuaternion(m.grupo.quaternion);
    m.agarre.matrix.decompose(m.posicion, new THREE.Quaternion(), e); // sitio del puño, orientación de puntería
    m.mando.visible = zona.activa; m.guante.visible = !zona.activa; if (zona.activa) m.mando.userData.apretar(m.gamepad.buttons[0]?.value || 0); // para marcar la sala se ve el mando; los guantes llegan con el taller
    m.guante.userData.cerrar(m === buena() ? (!!sujeto && !sujeto.rueda) || !!final.lapiz?.visible : tablet.grupo.visible, m === buena() && dedo.cerca);
    m.grupo.position.copy(m.posicion); m.grupo.updateMatrixWorld(true);
  }
}
let ultimaVibra = 0;
const vibrar = (m, f = 0.5, ms = 60) => { const t = performance.now(); if (t - ultimaVibra < 90) return; ultimaVibra = t; try { // sin inundar al mando de órdenes
    m?.gamepad.hapticActuators?.[0]?.pulse(f, ms)?.catch?.(() => {}); } catch { /* sin vibración */ } };

// ---------- Movimientos cortos ----------
let anims = [];
function llevar(o, padre, pos, quat, d = 0.3, fin) {
  padre.attach(o); anims = anims.filter((a) => a.o !== o);
  anims.push({ o, p0: o.position.clone(), q0: o.quaternion.clone(), p1: pos, q1: quat, t: 0, d, fin });
}
function animar(dt) {
  for (const a of [...anims]) { a.t = Math.min(1, a.t + dt / a.d); const k = a.t * a.t * (3 - 2 * a.t); a.o.position.lerpVectors(a.p0, a.p1, k); a.o.quaternion.slerpQuaternions(a.q0, a.q1, k); if (a.t === 1) { anims = anims.filter((x) => x !== a); a.fin?.(); } }
}
const CERO = new V(), QUIETO = new THREE.Quaternion();

// ---------- Partida ----------
const tablet = new Tablet(); tablet.grupo.visible = false; escena.add(tablet.grupo);
let inclCambiada = false, inclinacion = Number(localStorage.getItem('rodi.inclinacion') ?? -0.85);
let T = null, rejilla, zonaR, sueloY = 0, caso, partida, fase = null, sujeto = null, nacer = -1, congelado = 0;
let pideFoto = false, conBoton = false, enfocada = 0, ocio = 0, pistaVista = false, pista = null, contacto = { id: null, t: 0, hecho: false }, tuerca = { o: null, t: 0 }, ultimoError = 0, brillos = [];
const PASO = { orden: 0, medir: 1, foto_neumatico: 2, tornillos: 3, rueda: 3, pastilla: 4, foto_pastilla: 5, urgencia: 6, presupuesto: 7, charla: 8, firma: 9, cuestionario: 10, fin: 11 };
const fantasma = guante(true, new THREE.MeshBasicMaterial({ color: C.interfaz, transparent: true, opacity: 0.45, depthWrite: false })); fantasma.visible = false; escena.add(fantasma);

const aroFoto = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.004, 8, 32), new THREE.MeshBasicMaterial({ color: C.interfaz }));
aroFoto.visible = false; escena.add(aroFoto);
const inclFoto = 0; let inclActual = inclinacion;
// Aro alrededor de lo que hay que fotografiar
function guiarFoto(ver, bien) {
  aroFoto.visible = ver && !opciones.examen; tablet.guia.visible = ver; if (!ver) return;
  const o = objetivoFoto(); tablet.marca.color.set(bien ? C.verde : C.interfaz); aroFoto.material.color.set(bien ? C.verde : C.interfaz);
  aroFoto.position.copy(o.p).addScaledVector(o.n, 0.012); aroFoto.lookAt(aroFoto.position.clone().add(o.n)); aroFoto.scale.setScalar(fase === 'foto_pastilla' ? 0.6 : 1);
}
function elegirCaso() {
  const u = localStorage.getItem('rodi.ultimoCaso'); let i = 0;
  if (u !== null) do i = Math.floor(Math.random() * CASOS.length); while (i === Number(u) && CASOS.length > 1);
  localStorage.setItem('rodi.ultimoCaso', i); return i;
}
function liberar(g) { g.traverse((o) => { if (!o.geometry?.userData.comun) o.geometry?.dispose(); if (o.material && !o.material.userData.comun && !o.material.map?.userData.comun) o.material.map?.dispose(); }); /* el material no se borra: así la gráfica conserva su programa y no hay que prepararlo otra vez */ g.removeFromParent(); }

function montar(r, suelo) {
  zonaR = r; sueloY = suelo;
  if (T && fase && fase !== 'orden') { tele.ocultar(); return recolocar(); }
  if (T && fase) { fase = null; nuevaPartida(caso); } else nuevaPartida();
  tele.abrir(Math.atan2(r.n.x, r.n.z), { sube: () => sonido.persiana(), crece: () => sonido.entrar() }); nacimiento(0); hablar('z_entra');
}
// ---------- Copia de la partida, solo en memoria: por si hay que rehacer el taller a mitad. Al salir de las gafas siempre se empieza de nuevo ----------
let copia = null, reanudar = null; localStorage.removeItem('rodi.guardada');
function guardar() {
  if (!partida || !(fase in PASO)) return;
  if (fase === 'orden') return;
  copia = fase === 'fin' ? null : JSON.stringify({ fase: fase === 'firma' ? 'cuestionario' : fase, caso: CASOS.indexOf(caso), minutos: performance.now() - partida.inicio, partida, dentro: tablet.e.dentro });
}
function restaurar(g) { // deja el taller como estaba al empezar esa fase
  Object.assign(partida, g.partida, { inicio: performance.now() - g.minutos });
  Object.assign(tablet.e, { medidas: partida.medidas, etiquetas: partida.etiquetas, dentro: g.dentro || [] });
  const n = Object.keys(PASO).indexOf(g.fase), tras = (f) => n > Object.keys(PASO).indexOf(f);
  T.rueda.puntos.forEach((p) => { if (partida.medidas[p.userData.id]) p.material.color.set(C.verde); });
  T.rueda.tuercas.forEach((t, i) => { t.visible = !tras('tornillos') && !partida.tuercas?.includes(i); });
  if (tras('rueda')) { T.hueco.add(T.rueda.grupo); T.rueda.grupo.position.set(0, 0, 0); T.rueda.grupo.quaternion.identity(); }
  for (const [que, id] of Object.entries(partida.etiquetas)) ponerEtiqueta(que, id);
}
function rehacer() { // vuelve a crear el taller sin perder la partida
  guardar(); reanudar = copia && JSON.parse(copia); rehecho = true; nuevaPartida(caso);
}
let alNacer = 'orden', pegadas = [], rehecho = false;
function quitarEtiquetas() { for (const e of pegadas) liberar(e.grupo); pegadas = []; }
function fabricar(z) { // se fabrica una vez; si cambia la zona, solo se recoloca lo que depende de ella
  if (T && !rehecho) { if (Math.abs(T.ancho - z.ancho) > 0.005 || Math.abs(T.fondo - z.fondo) > 0.005) { ajustarTaller(T, z); ponerRejilla(z); } return; }
  if (T) liberar(T.grupo); rehecho = false;
  T = crearTaller(z, CASOS[0]); for (const c of CASOS) frenoDe(T, c.pastilla); final.fabricar(T); escena.add(T.grupo); ponerRejilla(z);
}
// Se hace en la página, antes de entrar: fabrica el taller y lo dibuja entero una vez, escondido, para que la gráfica lo tenga todo listo.
let listo = null;
export const preparar = () => (listo ??= (async () => {
  prepararCharla(); verFichas(); await Promise.all([cargarRecursos(), ...['800 78px Montserrat', '700 38px Montserrat', '600 30px Inter', '400 30px Inter'].map((f) => document.fonts.load(f))]);
  const L = 1.8; fabricar({ a: new V(-L / 2, 0, 0), u: new V(1, 0, 0), n: new V(0, 0, 1), ancho: L, fondo: L, tipo: L < 1.5 ? 'estático' : L <= 2 ? 'compacta' : 'normal' });
  capturarReflejos(renderer, T); frenada ??= new Frenada(escena); frenoDe(T, PIEZA_NUEVA.pastilla); const mano = guante(true), eti = etiqueta('rojo'), man = mando(true); escena.add(mano, eti.grupo, man); await 0; tele.poner({ titulo: ' ', dibujo: 'gatillo' }); tablet.dibujar();
  const antes = []; escena.traverse((o) => { antes.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  const ojo = new THREE.WebGLRenderTarget(64, 64); ojo.isXRRenderTarget = true; ojo.texture.colorSpace = renderer.outputColorSpace; // se comporta como la imagen de las gafas
  const xr = renderer.xr.enabled; renderer.xr.enabled = false;
  try { renderer.setRenderTarget(ojo); renderer.render(escena, camara); for (const f of ['neumatico', 'pastilla']) retratar(f); tablet.ponerPapel(480, ''); tablet.mostrar('pastilla'); renderer.setRenderTarget(ojo); renderer.render(escena, camara); tablet.mostrar(null); tablet.verCamara(renderer, escena); tablet.congelar(null); renderer.setRenderTarget(ojo); renderer.render(escena, camara); renderer.getContext().finish(); } finally { renderer.setRenderTarget(null); renderer.xr.enabled = xr; }
  tele.ocultar(); for (const [o, v, f] of antes) { o.visible = v; o.frustumCulled = f; }
  ojo.dispose(); mano.removeFromParent(); man.removeFromParent(); liberar(eti.grupo); T.grupo.visible = false;
})().catch((e) => { listo = null; throw e; }));
function nuevaPartida(mismo) {
  frenada?.parar(); final.parar(); mostrador.parar(); vozJefe?.callar(); vozJefe = null; tablet.mostrar(null); tablet.firmas = {}; retratadas.clear();
  devolver(); anims = []; brillos = []; senalado = null; quitarEtiquetas();
  const g = reanudar; reanudar = null; if (g) mismo = CASOS[g.caso];
  const i = mismo ? CASOS.indexOf(mismo) : elegirCaso(); caso = CASOS[i]; anims = [];
  fabricar(zonaR); renovarTaller(T, caso); situarTaller(T, zonaR); T.grupo.position.y = sueloY; T.grupo.visible = true;
  partida = { id: crypto.randomUUID().slice(0, 8), fecha: new Date().toISOString(), caso: i + 1, quien: localStorage.getItem(QUIEN) || '', examen: opciones.examen, inicio: performance.now(), medidas: {}, pastilla: null, fotos: { neumatico: 0, pastilla: 0 }, fallosUrgencia: { neumatico: 0, pastilla: 0 }, etiquetas: {}, fallosHerramienta: 0 };
  Object.assign(tablet.e, { medidas: partida.medidas, pastilla: caso.pastilla, etiquetas: partida.etiquetas, dentro: [], examen: opciones.examen, diciendo: null, consejos: opciones.consejos, aviso: null, ver: null, mira: false, salir: false, charla: null, valora: null, firmado: false, pagina: null, guarda: null }); verFichas().then(() => verFichas(refrescarGuion));
  T.rueda.puntos.forEach((p) => { p.visible = false; }); T.freno.anillo.visible = false;
  alNacer = g ? g.fase : 'orden'; if (g) restaurar(g);
  nacer = 0; fase = 'nacer'; tablet.grupo.visible = false; nacimiento(0);
}
function ponerRejilla(zonaR) {
  if (rejilla) { rejilla.traverse((o) => o.geometry?.dispose()); rejilla.removeFromParent(); } rejilla = crearRejilla(zonaR.ancho, zonaR.fondo); T.grupo.add(rejilla);
  const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, z]) => new V((x * zonaR.ancho) / 2, 0.006, z * zonaR.fondo))), new THREE.LineBasicMaterial({ color: C.amarillo })); rejilla.add(l);
}
function recolocar() {
  fabricar(zonaR); situarTaller(T, zonaR); T.grupo.position.y = sueloY; T.grupo.visible = true; previo.visible = false; tablet.grupo.visible = fase !== 'nacer'; if (mostrador.montado) { mostrador.zona = zonaR; mostrador.colocar(); if (final.modo === 'quiz') { final.zona = zonaR; const v = Object.values(final.pruebas).map((p) => p.g.visible); final.colocar(); Object.values(final.pruebas).forEach((p, i) => { p.g.visible = v[i]; }); } }
}
// El taller nace: suelo y paredes, y el coche sube en el elevador.
// Con la pantalla de la entrada la sala ya está hecha: se ve por el hueco y el coche sube al abrirse la persiana.
function nacimiento(t) {
  const P = tele.portal, k = P ? 1 : THREE.MathUtils.smoothstep(t, 0.2, 1.3), c = THREE.MathUtils.smoothstep(t, 1.5, 3.2);
  T.sala.scale.y = T.columna.scale.y = Math.max(0.002, k); T.coche.grupo.position.y = T.ELEVADO * c;
  for (const o of T.mundo.children) if (o !== T.sala && o !== T.columna) o.visible = !!P || t > 1.3;
  previo.visible = !viendo && (!!P || t < 1.3);
  return !P && t > 3.3;
}

function avisar(t, tipo = 'info') { tablet.poner({ aviso: t ? { t, tipo } : null }); }
function progreso() { ocio = 0; pistaVista = false; pista = null; fantasma.visible = false; }
function acierto(m = buena()) { sonido.bien(); vibrar(m, 0.7, 90); progreso(); }
function error(voz, texto = VOZ[voz]) {
  if (performance.now() - ultimoError < 2500) return false;
  ultimoError = performance.now(); (partida.errores ??= []).push({ n: PASO[fase], t: texto }); sonido.mal(); vibrar(buena(), 0.3, 160); hablar(voz); avisar(texto, 'mal'); return true;
}
function ir(f, tras = false) { // tras: la voz espera a que acabe la frase anterior
  { const t = (performance.now() - partida.inicio) / 1000, L = (partida.pasos ??= []), u = L.at(-1); if (u && u.s === undefined) u.s = Math.round(t - u.t); L.push({ n: PASO[f], t: Math.round(t) }); } // cuánto tarda en cada paso
  devolver(); pideFoto = false; fase = f; leer = 0; progreso(); apuntar(); contacto = { id: null, t: 0 };
  const voz = { tornillos: 'quitar', rueda: 'coge_rueda', charla: 'fin', firma: '', cuestionario: '', fin: 'final' }[f] ?? f; if (VOZ[voz]) hablar(voz, tras);
  const p = { paso: PASO[f], modo: f }; if (!tras) p.aviso = null;
  if (f.startsWith('foto')) Object.assign(p, { modo: 'foto', titulo: f === 'foto_neumatico' ? 'Foto del neumático' : 'Foto de la pastilla', instr: INSTRUCCIONES[f] });
  if (f === 'tornillos' || f === 'rueda') Object.assign(p, { modo: 'texto', titulo: 'Quitar la rueda', instr: INSTRUCCIONES[f], grande: f === 'tornillos' ? `${partida.tuercas?.length || 0} / 5` : '' });
  if (f === 'pastilla') Object.assign(p, { modo: 'texto', titulo: 'Medir la pastilla', instr: INSTRUCCIONES[f], grande: '— mm' });
  tablet.visor.visible = p.modo === 'foto'; if (p.modo === 'foto') tablet.congelar(null);
  if (f === 'charla') { if (!fichas.includes(partida.ficha)) partida.ficha = elegirFicha(); for (const k of ['neumatico', 'pastilla']) if (!retratadas.has(k)) fotoSola(k); mostrador.empezar({ T, zona: zonaR, partida, caso, ficha: partida.ficha }); }
  if (f === 'fin') { localStorage.removeItem(QUIEN); p.resumen = cerrar(); terminarCharla(p); }
  tablet.poner(p); if (f === 'firma') final.firmar(partida); if (f === 'cuestionario') { if (mostrador.estado === 'fuera') mostrador.situar({ T, zona: zonaR, partida, caso }); final.preguntar(partida, zonaR); } resaltar(); guardar();
}
function resaltar() {
  for (const m of brillos) m.material.emissive.set('#000');
  brillos = [];
  T.rueda.puntos.forEach((p) => { p.visible = !opciones.examen && fase === 'medir'; });
  T.freno.anillo.visible = !opciones.examen && fase === 'pastilla';
  if (opciones.examen) return;
  const k = T.cosas;
  brillos = { medir: [k.medidor.malla], tornillos: [k.pistola.malla, T.rueda.tuercas.find((t) => t.visible) || T.rueda.tuercas[0]], rueda: [T.rueda.resto], pastilla: [k.galga.malla] }[fase] || [];
}

// ---------- Coger y soltar ----------
// Un solo gesto para todo: apuntar (o acercar la mano) y apretar el gatillo.
const cosasDe = () => ({ medir: ['medidor', 'pistola', 'galga'], tornillos: ['medidor', 'pistola', 'galga'], pastilla: ['medidor', 'pistola', 'galga'], urgencia: ['verde', 'ambar', 'rojo'] }[fase] || []).map((k) => T.cosas[k]).concat(fase === 'cuestionario' ? final.cosas() : [], fase === 'rueda' ? [{ rueda: true, grupo: T.rueda.grupo, malla: T.rueda.resto }] : []);
const angulo = (m, p) => p.clone().sub(m.posicion).angleTo(m.direccion);
function buscar(m) { // lo que está junto a la mano o, si no, lo que se señala
  let mejor = null, nota = Infinity;
  for (const o of cosasDe()) {
    if (o === sujeto || (o.rueda && sujeto?.rueda)) continue;
    const p = wp(o.grupo), d = p.distanceTo(m.posicion), cerca = d < (o.rueda ? 0.45 : 0.17), a = angulo(m, p);
    if (!cerca && (d > 2.5 || a > Math.max(0.12, Math.atan(o.rueda ? 0.36 / d : 0.07 / d)))) continue;
    const n = cerca ? d - 10 : a; if (n < nota) { nota = n; mejor = o; }
  }
  return mejor;
}
function tomar(o) {
  devolver(); const m = buena(); sujeto = o;
  if (o.rueda) llevar(o.grupo, m.grupo, new V(0, -0.05, -0.4), QUIETO, 0.3); else if (o.coge) llevar(o.grupo, m.grupo, new V(0, ...o.coge), QUIETO, 0.18); else llevar(o.grupo, m.grupo, new V(0, 0, o.tipo ? -0.05 : -0.03), QUIETO, 0.18);
  sonido.coger(); vibrar(m, 0.6, 70); progreso();
}
function devolver() { // cada cosa vuelve sola a su sitio
  const s = sujeto; if (!s) return; sujeto = null; tuerca = { o: null, t: 0 }; if (!T) return;
  llevar(s.grupo, s.rueda ? T.buje : s.casa, CERO.clone(), QUIETO.clone(), 0.35);
}
function dejarRueda() { // al acercarla al soporte se coloca sola
  if (!sujeto?.rueda) return;
  const a = wp(sujeto.grupo), b = wp(T.hueco); if (Math.hypot(a.x - b.x, a.z - b.z) > 0.5 || Math.abs(a.y - b.y) > 0.9) return;
  const g = sujeto.grupo; sujeto = null; llevar(g, T.hueco, CERO.clone(), QUIETO.clone(), 0.35, () => sonido.posar()); acierto(); ir('pastilla');
}
function dondePegar(m, tocando) { // pieza que se toca con la etiqueta o que se señala con la mano
  const p = wp(sujeto.grupo), r = wp(T.rueda.grupo), f = wp(T.freno.punto), libre = (k) => !partida.etiquetas[k];
  if (libre('pastilla') && (p.distanceTo(f) < 0.13 || (!tocando && f.distanceTo(m.posicion) < 2.5 && angulo(m, f) < Math.max(0.1, Math.atan(0.16 / f.distanceTo(m.posicion)))))) return 'pastilla';
  if (libre('neumatico') && (p.distanceTo(r) < 0.28 || (!tocando && r.distanceTo(m.posicion) < 2.5 && angulo(m, r) < Math.atan(0.38 / r.distanceTo(m.posicion))))) return 'neumatico';
  return null;
}
function pegar(que) {
  const s = sujeto; devolver();
  const bien = que === 'pastilla' ? urgenciaPastilla(caso.pastilla) : urgenciaNeumatico(Math.min(caso.exterior, caso.centro, caso.interior));
  if (s.id !== bien) { partida.fallosUrgencia[que]++; ultimoError = 0; return error('urgencia_mal'); }
  ponerEtiqueta(que, s.id);
  partida.etiquetas[que] = s.id; guardar(); acierto(); avisar(que === 'pastilla' ? 'Pastilla etiquetada' : 'Neumático etiquetado', 'bien');
  hablar('urgencia_bien'); if (partida.etiquetas.neumatico && partida.etiquetas.pastilla) ir('presupuesto', true);
}
function ponerEtiqueta(que, id) { // se queda pegada donde se ve bien
  const e = etiqueta(id); pegadas.push(e);
  if (que === 'pastilla') { e.grupo.position.set(0.1, 0.035, 0.066); e.grupo.rotation.z = 0.35 - Math.PI; T.freno.pinza.add(e.grupo); } else { e.grupo.position.set(0, 0, 0.108); e.grupo.scale.setScalar(1.6); T.rueda.grupo.add(e.grupo); }
}

// ---------- Gatillo: el único botón ----------
let senalado = null;
function gatillo() {
  const m = buena(); if (!m) return;
  if (zona.activa) { sonido.clic(); vibrar(m, 0.4, 40); zona.gatillo(m); return; }
  if (!T || !fase || fase === 'nacer') return;
  if (frenada?.activa) return frenada.saltar();
  if (dedo.abajo && tablet.sobre) return; // ya lo ha pulsado el dedo
  if (sujeto?.quiz) { const s = sujeto, d = final.destino(m, s, false); if (d) return dejar(s, d); return; }
  if (fase === 'firma') { if (tablet.punto && tablet.sobre) { sonido.clic(); vibrar(m, 0.3, 30); tablet.pulsar(); } else escribe = true; return; }
  if (fase === 'charla' || mostrador.repasando) { if (tablet.punto && tablet.sobre) { sonido.clic(); vibrar(m, 0.3, 30); tablet.pulsar(); } else mostrador.pulsar(); return; }
  if (fase.startsWith('foto')) { pideFoto = true; return; }
  if (!sujeto && tablet.punto) { if (tablet.pulsar() && tablet.sobre) { sonido.clic(); vibrar(m, 0.3, 30); } return; }
  if (sujeto?.tipo) { const q = dondePegar(m, false); if (q) return pegar(q); }
  const o = buscar(m); if (o) return tomar(o);
  if (sujeto?.rueda) avisar(VOZ.rueda_mal);
}
let escribe = false;
function dejar(s, d) { sujeto = null; final.soltar(s, d, llevar, (o) => llevar(o.grupo, o.casa, CERO.clone(), QUIETO.clone(), 0.35)); progreso(); }
function soltarGatillo() { escribe = false; mostrador.soltar(); }
// Tocar la tablet con el dedo índice (o con la punta del bolígrafo al firmar): se pulsa al llegar a la pantalla y hay que separarse para pulsar otra vez.
const dedo = { cerca: false, armado: false, abajo: false };
function alejar() { dedo.cerca = dedo.armado = dedo.abajo = false; }
function conDedo(b) { // devuelve dónde queda el dedo sobre la pantalla, o null si está lejos
  const boli = !!final.lapiz?.visible, s = b.lado === 'left' ? 1 : -1, p = tablet.pantalla.worldToLocal(b.grupo.localToWorld(boli ? new V(0, 0, -final.punta) : new V(s * 0.0338, -0.009, -0.0885))), frente = -b.direccion.dot(new V(0, 0, 1).transformDirection(tablet.pantalla.matrixWorld));
  if (!tablet.alcance(p) || p.z > (dedo.cerca ? 0.13 : 0.1) || p.z < (dedo.abajo ? -0.12 : -0.05) || frente < 0.1 || (!dedo.cerca && p.z < 0.012)) { alejar(); return null; }
  dedo.cerca = true; const donde = boli ? tablet.tocar(new THREE.Raycaster(b.posicion, b.direccion, 0.02, 1.5)) : tablet.tocarDedo(p);
  if (p.z > 0.014) { dedo.abajo = false; dedo.armado = true; }
  else if (p.z <= 0.002 && dedo.armado) { dedo.armado = false; dedo.abajo = true; if (tablet.sobre) { sonido.clic(); vibrar(b, 0.5, 35); progreso(); tablet.pulsar(); } }
  return donde;
}
tablet.alPulsar = (id) => {
  if (id === 'consejos') { opciones.consejos = !opciones.consejos; localStorage.setItem('rodi.consejos', opciones.consejos ? '1' : '0'); return tablet.poner({ consejos: opciones.consejos, ...(!opciones.consejos && tablet.e.aviso?.tipo === 'consejo' ? { aviso: null } : {}) }); }
  if (id === 'saludar') return void mostrador.saludar();
  if (id === 'sin_charla') return mostrador.salir();
  if (id === 'frenada') { turnoVoz++; callar(); vozJefe?.callar(); vozJefe = null; tablet.poner({ diciendo: null }); return void verFrenada(); }
  if (id === 'repaso_fin') { repasoVisto = true; callar(); return mostrador.cerrarRepaso(); }
  if (id === 'foto') { pideFoto = conBoton = true; return; }
  if (id.startsWith('pon_')) { const k = id.slice(4), d = tablet.e.dentro || []; progreso(); return tablet.poner({ aviso: null, dentro: d.includes(k) ? d.filter((x) => x !== k) : [...d, k] }); }
  if (id === 'pagina') return tablet.poner({ pagina: tablet.siguiente });
  if (id === 'otra_charla') return repetirCharla();
  if (fase === 'firma') return final.pulsar(id);
  if (id.startsWith('ver_')) return tablet.mostrar(id.slice(4));
  if (id === 'empezar') { progreso(); ir('medir'); } else if (id === 'zona') marcarZona(); else if (id === 'terminar') { callar(); setTimeout(() => sesion?.end().catch(() => {})); } else if (id === 'listo') {
    if (!tablet.e.dentro.length) return error('presupuesto_vacio');
    partida.trabajos = [...tablet.e.dentro]; acierto(); ir('charla');
  }
};

// ---------- Fotos ----------
const TEXTO_FOTO = { acerca: 'Acércate', aleja: 'Aléjate un poco', centra: 'Céntralo', frente: 'Ponte más de frente', tapado: 'Hay algo delante' };
function objetivoFoto(k = fase === 'foto_neumatico' ? 'neumatico' : 'pastilla') {
  if (k === 'neumatico') {
    const q = T.rueda.grupo.getWorldQuaternion(new THREE.Quaternion());
    return { p: T.rueda.grupo.localToWorld(new V(-T.rueda.R, 0, T.rueda.SURCOS[2])), n: new V(-1, 0, 0).applyQuaternion(q), obs: [T.coche.chasis, T.carro, T.soporte, buena()?.grupo].filter(Boolean) };
  }
  return { p: wp(T.freno.punto), n: new V(1, 0, 0).applyQuaternion(T.freno.pinza.getWorldQuaternion(new THREE.Quaternion())), obs: [T.coche.chasis, T.carro, T.soporte, T.rueda.grupo, buena()?.grupo].filter(Boolean) };
}
const textoFoto = (m) => (m === 'centra' ? `Lo gastado queda hacia ${{ derecha: 'la derecha', izquierda: 'la izquierda' }[tablet.hacia] || tablet.hacia}: gira la tablet hacia ${{ derecha: 'la derecha', izquierda: 'la izquierda' }[tablet.hacia] || tablet.hacia}` : TEXTO_FOTO[m]);
const mirarFoto = () => { const o = objetivoFoto(), m = tablet.encuadre(o.p, o.n, o.obs); if (!m) enfocada = performance.now(); return m; };
function hacerFoto() {
  const toque = conBoton && performance.now() - enfocada < 700; conBoton = false; // al tocar la pantalla la tablet se mueve un poco: vale si estaba en verde justo antes
  if (!fase?.startsWith('foto') || congelado > 0 || zona.activa) return;
  const k = fase === 'foto_neumatico' ? 'neumatico' : 'pastilla', mal = toque ? null : mirarFoto(); partida.fotos[k]++; sonido.foto(); vibrar(otra(), 0.6, 60);
  guiarFoto(false); if (mal) tablet.disparar(renderer, escena, k); else retratar(k); tablet.congelar(k); congelado = 1.6;
  if (mal) { ultimoError = 0; error(`foto_${mal}`, mal === 'centra' ? textoFoto(mal) : undefined); return; }
  acierto(otra()); hablar('foto_bien'); avisar('Perfecta', 'bien'); fotoBuena = true;
}
// La foto y, con el mismo encuadre, cómo se vería una pieza nueva: sirve para compararlas delante de Marta
const retratadas = new Set();
function retratar(k) {
  tablet.disparar(renderer, escena, k); tablet.recortar(k, objetivoFoto(k).p); piezaNueva(T, k, true); try { tablet.disparar(renderer, escena, k + '_nuevo'); } finally { piezaNueva(T, k, false); } retratadas.add(k);
}
function fotoSola(k) { // si falta una foto al llegar a la charla, se hace sola
  T.grupo.updateMatrixWorld(true); const o = objetivoFoto(k), g = tablet.grupo, p = g.position.clone(), q = g.quaternion.clone(), ojo = o.p.clone().addScaledVector(o.n, 0.34);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(ojo, o.p, new V(0, 1, 0))); g.position.copy(ojo).sub(tablet.camara.position.clone().applyQuaternion(g.quaternion)); g.updateMatrixWorld(true); for (const e of pegadas) e.grupo.visible = false; retratar(k); for (const e of pegadas) e.grupo.visible = true; g.position.copy(p); g.quaternion.copy(q); g.updateMatrixWorld(true);
}
// ---------- Marta ----------
const mostrador = new Mostrador({ escena, tablet, avisar, opciones, vibrar: (f, ms) => vibrar(otra(), f, ms), alTerminar: () => ir(partida.charla ? 'firma' : 'cuestionario') }); let vozJefe = null;
const final = new Final({ escena, tablet, mostrador, avisar, vibrar: (f, ms) => vibrar(buena(), f, ms), alTerminar: () => ir(fase === 'firma' && !partida.quiz?.length ? 'cuestionario' : 'fin') });
let fichas = [1]; const verFichas = (pide = cargarGuion) => pide().then((G) => { fichas = activas(G).map((f) => f.n); }).catch(() => {});
function repetirCharla() { // otra charla con la misma Marta, sin repetir la revisión ni el cuestionario
  callar(); vozJefe?.callar(); vozJefe = null; final.parar(); Object.assign(partida, { id: crypto.randomUUID().slice(0, 8), fecha: new Date().toISOString(), inicio: performance.now(), charla: null, valora: null, valorado: null, repite: true, pasos: [], errores: [] }); Object.assign(tablet.e, { charla: null, valora: null, firmado: false, pagina: null, salir: false, guarda: null, diciendo: null }); ir('charla');
}
function elegirFicha() { // la primera partida, siempre la 1; después al azar sin repetir. En modo examen se puede fijar
  if (opciones.examen && fichas.includes(opciones.ficha)) return opciones.ficha;
  const u = Number(localStorage.getItem('rodi.ultimaFicha')) || 0, otras = fichas.filter((k) => k !== u), n = u && otras.length ? otras[Math.floor(Math.random() * otras.length)] : fichas[0];
  localStorage.setItem('rodi.ultimaFicha', n); return n;
}
function terminarCharla(p) { // la hoja final; la valoración del jefe suele estar lista cuando acaba el cuestionario
  tablet.mostrar(null); final.grupo.visible = false; const c = partida.charla, quien = partida, min = (performance.now() - partida.inicio) / 60000, listo = () => archivar(hacerInforme(quien, caso, min), true);
  Object.assign(p, { charla: c, pagina: null, repaso: null, guarda: BUZON.url ? 'guardando' : null, valora: quien.valorado || null, valorando: !!c?.turnos && !quien.valorado && !!quien.valora?.then, puntos: puntuar(quien), firmado: !!quien.firmado }); aconsejar(quien); if (!p.valorando) return listo();
  archivar(hacerInforme(quien, caso, min), false);
  quien.valora.then((v) => { listo(); if (partida !== quien || fase !== 'fin') return; tablet.poner({ valora: v, valorando: false, puntos: puntuar(quien) }); });
}
// En la hoja final: «Guardando resultados…» a toda la pantalla hasta que Google confirma. Si tarda mucho, deja ver la nota y sigue guardando.
alGuardar(({ enviando }) => {
  if (fase !== 'fin' || !tablet.e.guarda) return; const g = tablet.e.guarda, id = partida.id;
  if (guardado(id)) {
    if (g === 'recien' || g === 'si') return; sonido.bien(); vibrar(buena(), 0.6, 90); if (g !== 'guardando') return tablet.poner({ guarda: 'si' });
    tablet.poner({ guarda: 'recien' }); setTimeout(() => { if (partida.id === id && tablet.e.guarda === 'recien') tablet.poner({ guarda: 'si' }); }, 2600);
  } else if (!enviando && !tablet.e.valorando) tablet.poner({ guarda: 'no' });
});
// La calle mojada: se ve al terminar, con los resultados ya guardados, y otra vez desde «Tu revisión»
const verFrenada = () => frenada.ver((si) => { T.mundo.visible = !si; tablet.grupo.visible = !si; renderer.xr.setFoveation(si ? 1 : 0.6); });
// Al terminar, el jefe de taller cuenta en voz alta cómo ha ido: la valoración de la charla, tres consejos y qué repasar.
let turnoVoz = 0;
async function aconsejar(quien) {
  const n = ++turnoVoz, id = quien.id, e = tablet.e, t0 = performance.now(), vivo = () => n === turnoVoz && partida === quien && quien.id === id && fase === 'fin' && !!sesion, espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const hasta = async (f) => { do await espera(120); while (vivo() && !f()); return vivo(); };
  const fija = async (k) => { if (!vivo()) return; hablar(k); await hasta(() => !hablando()); };
  const jefe = async (frases, alEmpezar) => { if (!vivo()) return; const j = (vozJefe = locutor(IA.vozMecanico, audio(), audio().destination, () => vivo() && alEmpezar?.(), 0.6)); for (const f of frases) if (f) j.decir(f); try { await j.fin(); } catch (x) { console.warn('consejos:', x.message); } };
  if (!(await hasta(() => { if (e.guarda === 'guardando' && performance.now() - t0 > 30000) tablet.poner({ guarda: 'sigue' }); return e.guarda !== 'guardando' && !e.valorando && !hablando(); }))) return;
  if (e.guarda === 'recien' || e.guarda === 'si') await fija('c_guardado');
  if (!(await hasta(() => e.guarda !== 'recien'))) return;
  if (!quien.repite) { await verFrenada(); if (!vivo()) return; }
  const p = puntuar(quien), k = p.total / p.sobre, v = quien.valorado; await fija(k >= 0.75 ? 'c_alta' : k >= 0.45 ? 'c_media' : 'c_baja');
  if (v) {
    await jefe([v.bien, v.dijiste && v.mejor ? `Una cosa. En vez de: ${v.dijiste}. Prueba: ${v.mejor}` : v.mejorar]);
    if (vivo() && !e.pagina) tablet.poner({ pagina: 'consejos' });
    for (const [i, c] of (v.consejos || []).slice(0, 3).entries()) await jefe([`${['Primer consejo', 'Segundo consejo', 'Y el último'][i]}: ${c}`], () => tablet.poner({ diciendo: i }));
    if (vivo()) tablet.poner({ diciendo: null });
  } else if (quien.charla) await fija('c_charla');
  if (p.revision < 30) await fija('c_revision'); if (p.cuestionario < 15) await fija('c_cuestionario');
  await repasar(quien, vivo, fija, hasta, jefe);
  await fija('c_fin');
}
// Lo último y breve: volver al momento que más costó con Marta y decirlo de otra manera, una sola vez. No cambia la nota.
let repasoVisto = false;
async function repasar(quien, vivo, fija, hasta, jefe) {
  const idea = quien.valorado?.mejor && `«${quien.valorado.mejor}»`;
  const c = mostrador.charla, m = vivo() && hayClave() && c && quien.charla?.lineas === c.lineas && c.clave(quien.valorado?.dijiste); if (!m) return;
  repasoVisto = false; sonido.rebobina(); mostrador.abrirRepaso(m); tablet.poner({ pagina: null, estado: 'espera', repaso: { ella: c.lineas[m.l - 1].t, antes: m.texto, cambioAntes: m.cambio, idea: idea || quien.valorado?.consejos?.[0] || 'Pregúntale qué le preocupa y respóndele a eso, con palabras sencillas.' } });
  let callado = false; mostrador.alHablar = () => { callado = true; callar(); vozJefe?.callar(); };
  const turno = async () => { // después de Marta, el jefe avisa de que le toca hablar y le recuerda lo que dijo
    const dicho = m.texto.length > 130 ? m.texto.slice(0, 130).replace(/\s+\S*$/, '') : m.texto, sigue = () => vivo() && !callado && !repasoVisto;
    if (sigue()) await fija('r_turno'); if (sigue()) await jefe([dicho]); if (sigue()) await fija('r_prueba');
  };
  await fija('r_intro'); const r = !repasoVisto && vivo() ? await mostrador.repasar(turno) : null;
  if (r) { archivarSegundo(quien.id, r); if (!repasoVisto) await fija(r.cambio > r.cambioAntes ? 'r_mejor' : 'r_igual'); const t = performance.now(); if (vivo()) await hasta(() => repasoVisto || performance.now() - t > 5000); }
  mostrador.alHablar = null; mostrador.cerrarRepaso(); if (partida === quien && fase === 'fin') tablet.poner({ repaso: null });
}
let fotoBuena = false, ultimoMotivo, leer = 0; // leer: segundos que se respeta el aviso anterior

// ---------- Contactos de las herramientas ----------
function medir(dt) {
  if (!sujeto?.punta) { contacto.id = null; return; }
  const p = wp(sujeto.punta), id = sujeto.id;
  if (fase === 'medir') {
    const c = T.rueda.puntos.map((o) => ({ o, d: wp(o).distanceTo(p) })).sort((a, b) => a.d - b.d)[0];
    if (c.d > 0.034) { if (c.d > 0.05) contacto = { id: null, t: 0 }; return; }
    if (id !== 'medidor') { if (error('no_profundidad')) partida.fallosHerramienta++; return; }
    const k = c.o.userData.id; mantener(k, dt, () => {
      if (partida.medidas[k]) return error('repetido');
      partida.medidas[k] = caso[k]; guardar(); sujeto.pantalla.pon(caso[k].toFixed(1).replace('.', ',')); c.o.material.color.set(C.verde); acierto(); avisar(`${k[0].toUpperCase() + k.slice(1)}: ${caso[k].toFixed(1).replace('.', ',')} mm`, caso[k] < LIMITE_LEGAL ? 'mal' : 'bien');
      if (Object.keys(partida.medidas).length === 3) { const legal = caso.interior < LIMITE_LEGAL ? 'medir_fin_legal' : 'medir_fin_ambar'; hablar(legal); ir('foto_neumatico', true); leer = 6; avisar(VOZ[legal]); }
    });
  } else if (fase === 'pastilla') {
    const a = wp(T.freno.punto).distanceTo(p), b = wp(T.freno.chapa).distanceTo(p);
    if (Math.min(a, b) > 0.03) { if (Math.min(a, b) > 0.045) contacto = { id: null, t: 0 }; return; }
    if (id !== 'galga') { if (error('no_galga')) partida.fallosHerramienta++; return; }
    mantener(a < b ? 'material' : 'chapa', dt, () => {
      if (b <= a) { partida.fallosHerramienta++; return error('chapa'); }
      const t = caso.pastilla.toFixed(1).replace('.', ','); partida.pastilla = caso.pastilla; sujeto.pantalla.pon(t); acierto(); hablar('pastilla_fin'); ir('foto_pastilla', true); leer = 5; avisar(`${t} mm. ${VOZ.pastilla_fin}`);
    });
  }
}
function mantener(id, dt, hecho) { // medio segundo de contacto; hay que separarse para repetir
  if (contacto.id !== id) contacto = { id, t: 0, hecho: false };
  if (contacto.hecho) return;
  contacto.t += dt; vibrar(buena(), 0.12, 20); if (contacto.t >= 0.5) { contacto.hecho = true; hecho(); }
}
function aflojar(dt) {
  if (fase !== 'tornillos' || !sujeto?.punta) return; // gira sola al tocar el tornillo
  const p = wp(sujeto.punta), quedan = T.rueda.tuercas.filter((t) => t.visible), c = quedan.map((o) => ({ o, d: wp(o).distanceTo(p) })).sort((a, b) => a.d - b.d)[0];
  if (!c || c.d > 0.05) { tuerca = { o: null, t: 0 }; return; }
  if (sujeto.id !== 'pistola') { if (error('no_afloja')) partida.fallosHerramienta++; return; }
  if (tuerca.o !== c.o) tuerca = { o: c.o, t: 0, g: 0 };
  tuerca.t += dt; c.o.rotation.z += dt * 25;
  if (tuerca.t > tuerca.g) { tuerca.g += 0.07; sonido.golpe(); vibrar(buena(), 1, 50); }
  if (tuerca.t < 0.55) return;
  c.o.visible = false; tuerca = { o: null, t: 0 }; acierto(); const n = 6 - quedan.length; (partida.tuercas ??= []).push(T.rueda.tuercas.indexOf(c.o)); guardar(); tablet.poner({ grande: `${n} / 5` });
  if (n === 5) ir('rueda'); else if (!opciones.examen) { c.o.material.emissive.set('#000'); brillos = [T.cosas.pistola.malla, T.rueda.tuercas.find((t) => t.visible)]; }
}

// ---------- Ayuda: mano fantasma ----------
function gesto() {
  const k = T.cosas, r = T.rueda;
  const libre = r.puntos.find((o) => !partida.medidas[o.userData.id]);
  if (fase === 'medir') return [wp(k.medidor.casa), wp(libre).add(new V(0, 0, 0))];
  if (fase === 'tornillos') return [wp(k.pistola.casa), wp(r.tuercas.find((t) => t.visible))];
  if (fase === 'rueda') return [wp(r.grupo), wp(T.hueco)];
  if (fase === 'pastilla') return [wp(k.galga.casa), wp(T.freno.punto)];
  if (fase === 'urgencia') return [wp(k.ambar.casa), partida.etiquetas.neumatico ? wp(T.freno.punto) : wp(r.grupo)];
  if (fase.startsWith('foto')) { const o = objetivoFoto(); return [wp(tablet.grupo), o.p.addScaledVector(o.n, 0.4)]; }
  if (fase === 'orden' || fase === 'presupuesto') return [buena().posicion.clone(), wp(tablet.pantalla)];
  return null;
}
function ayudar(dt) {
  if (opciones.examen || ['fin', 'charla', 'firma', 'cuestionario'].includes(fase)) return;
  ocio += dt;
  if (!pista && !pistaVista && ocio > AYUDA_SEGUNDOS) { const g = gesto(); pistaVista = true; if (g) pista = { a: g[0], b: g[1], t: 0 }; }
  if (!pista) return;
  pista.t += dt / 2.6; fantasma.visible = pista.t < 1;
  const s = THREE.MathUtils.smoothstep(pista.t, 0.15, 0.8); fantasma.position.lerpVectors(pista.a, pista.b, s); fantasma.position.y += 0.08 * Math.sin(Math.PI * s);
  fantasma.lookAt(fantasma.position.clone().multiplyScalar(2).sub(pista.b).add(new V(0, 0, 0.001))); if (pista.t >= 1) { pista = null; fantasma.visible = false; }
}

// ---------- Cierre ----------
function cerrar() {
  const p = partida, min = (performance.now() - p.inicio) / 60000, t = p.trabajos, suma = (l) => l.reduce((s, x) => s + x.precio, 0);
  const necesario = suma(TRABAJOS.filter((x) => x.necesario)), ofrecido = suma(TRABAJOS.filter((x) => t.includes(x.id)));
  const sobran = TRABAJOS.filter((x) => !x.necesario && t.includes(x.id)), faltan = TRABAJOS.filter((x) => x.necesario && !t.includes(x.id)), fallos = p.fallosUrgencia.neumatico + p.fallosUrgencia.pastilla;
  return [
    { t: `Duración: ${Math.max(1, Math.round(min))} min. Medidas completas.` },
    { t: `Fotos: ${p.fotos.neumatico + p.fotos.pastilla} intentos para 2 fotos.`, ok: p.fotos.neumatico + p.fotos.pastilla <= 3 },
    { t: fallos ? `Urgencia: ${fallos} ${fallos === 1 ? 'etiqueta corregida' : 'etiquetas corregidas'}.` : 'Urgencia: bien a la primera.', ok: !fallos },
    { t: `Presupuesto: ${ofrecido} €. Lo necesario son ${necesario} €.`, ok: ofrecido === necesario && !sobran.length },
    ...sobran.map((x) => ({ t: `${x.nombre}: nadie las ha revisado. Vender algo innecesario resta puntos.`, ok: false })),
    ...faltan.map((x) => ({ t: `Falta: ${x.nombre.toLowerCase()}.`, ok: false })),
  ];
}

// ---------- Recentrado de las gafas ----------
// Si cambian su origen, el taller se recoloca solo para seguir en el mismo sitio de la habitación.
let miradas = [], recentrar = 0, cambio = null, perdido = 0; const EJEY = new V(0, 1, 0);
function vigilarOrigen(cabeza, giro, t) {
  const antes = miradas.at(-1); miradas.push({ p: cabeza.clone(), g: giro, t }); if (miradas.length > 12) miradas.shift();
  if (!recentrar || !antes) return;
  const salto = (a, b) => b.t - a.t < 60 && (a.p.distanceTo(b.p) > 0.15 || Math.abs(a.p.y - b.p.y) > 0.05 || Math.abs(Math.atan2(Math.sin(b.g - a.g), Math.cos(b.g - a.g))) > 0.2); // tras una pausa, la cabeza puede haberse movido de verdad
  let i = miradas.findLastIndex((m, k) => k && salto(miradas[k - 1], m)); // el salto puede llegar unos fotogramas antes o después del aviso
  if (i < 1) {
    if (--recentrar) return;
    const hueco = miradas.some((m, k) => k && m.t - miradas[k - 1].t > 60), c = cambio; miradas = []; cambio = null;
    if (hueco && c) { const q = c.orientation, g = -Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); mudar(new V().copy(c.position), new V(), g); } // cambió con la imagen cortada: vale lo que dicen las gafas
    return;
  }
  const a = miradas[i - 1], b = miradas[i]; recentrar = 0; cambio = null; miradas = miradas.slice(i); mudar(a.p, b.p, b.g - a.g);
}
function mudar(de, a, g) { // lo que estaba en «de» ahora está en «a», girado g
  const dy = a.y - de.y;
  const punto2 = (p) => { const y = p.y; p.sub(de).applyAxisAngle(EJEY, g).add(a); p.y = y + dy; return p; }, dir = (d) => d.applyAxisAngle(EJEY, g);
  sueloY += dy; if (T) { punto2(T.grupo.position); T.grupo.rotation.y += g; }
  if (zonaR && !zona.activa) { punto2(zonaR.a); dir(zonaR.u); dir(zonaR.n); }
  if (zona.activa) zona.mover(dy, punto2); if (tele.grupo.visible) tele.mover(punto2, g); if (frenada?.grupo.visible) frenada.mover(punto2, g);
}
function rescatar(cabeza, giro, dt) { // si aun así el taller queda lejos, vuelve alrededor de la persona
  const p = T.grupo.worldToLocal(cabeza.clone()), m = 1.6, lejos = Math.abs(p.x) > zonaR.ancho / 2 + m || p.z < -m || p.z > zonaR.fondo + m || p.y < 0.2 || p.y > 2.8;
  perdido = lejos ? perdido + dt : 0; if (perdido < 1.5 || fase === 'nacer') return;
  perdido = 0; cortes.push(`taller lejos (${fase})`); const alto = p.y < 0.2 || p.y > 2.8;
  if (alto) sueloY = cabeza.y - 1.6;
  T.grupo.rotation.y = giro; T.grupo.position.set(0, sueloY, 0).add(new V(0, 0, -zonaR.fondo / 2).applyAxisAngle(EJEY, giro)).add(new V(cabeza.x, 0, cabeza.z)); T.grupo.updateMatrixWorld(true);
  zonaR.u.set(1, 0, 0).applyAxisAngle(EJEY, giro); zonaR.n.set(0, 0, 1).applyAxisAngle(EJEY, giro); zonaR.a.copy(T.grupo.position).addScaledVector(zonaR.u, -zonaR.ancho / 2).setY(0); avisar('He vuelto a colocar el taller a tu alrededor.');
}

// ---------- Zona y sesión ----------
const zona = new Zona(escena, rotular, montar); zona.grupo.visible = false;
let sesion = null, reloj = 0, cuadro = 0, viendo = false; // viendo: las gafas dejan ver la habitación donde no se dibuja nada
function marcarZona() {
  previo.visible = !viendo; previo.position.y = 0; tablet.grupo.visible = false; guiarFoto(false); rayo.visible = punto.visible = false; fantasma.visible = false; if (T) T.grupo.visible = false;
  devolver(); tele.encender(); sonido.enciende(); zona.dicho = null; zona.empezar(!T || !fase);
}
// ---------- Si las gafas tapan la imagen ----------
let comienzo = 0, tapada = 0, comoTapada = '', vuelta = null, motivoFin = '', pulsado = 0, ultimaCabeza = null;
function dondeEstaba() { // para saber si fue por pisar el límite
  if (!ultimaCabeza || !T || !zonaR || zona.activa) return zona.activa ? `paso ${zona.fase}` : 'sin sitio';
  const p = T.grupo.worldToLocal(ultimaCabeza.clone()); return `en ${p.x.toFixed(1)}/${p.z.toFixed(1)} de ${zonaR.ancho.toFixed(1)}x${zonaR.fondo.toFixed(1)}`;
}
function terminar(motivo) { // salida de emergencia: tras un corte las gafas no dejan volver a entrar hasta recargar la página
  const s = sesion; if (!s || motivoFin) return; motivoFin = motivo; cortes.push(motivo); apuntar(); sessionStorage.setItem('rodi.aviso', motivo);
  const recargar = () => location.reload(); s.end().catch(() => {}).then(() => setTimeout(recargar, 200)); setTimeout(recargar, 1500);
}
let quieto = 0, ultimoCuadro = 0, parones = []; // quieto: medios segundos sin recibir ninguna imagen
const ESPERA_MENU = 25000;
const hablandoElla = () => escribe || mostrador.activa || mostrador.repasando || ['charla', 'firma'].includes(fase); // aquí el gatillo se mantiene para hablar o firmar: no es pedir salir
function vigilarVuelta() { // tras un corte la imagen tiene que volver; si no, se sale solo a la página para continuar
  if (sesion && tapada && performance.now() - tapada > ESPERA_MENU) return terminar('las gafas no devolvieron la imagen');
  if (sesion && medida.n && sesion.visibilityState !== 'hidden' && ++quieto >= (tapada ? 20 : 8)) return terminar('la imagen se congeló');
  if (!sesion || !vuelta || tapada) return;
  const s = (performance.now() - vuelta.t) / 1000;
  if (!vuelta.anotada && s > 3) { vuelta.anotada = true; cortes.push(`al volver: ${vuelta.n} imágenes, ${vuelta.poses} con posición`); apuntar(); }
  if (pulsado && !hablandoElla() && performance.now() - pulsado > 5000) return terminar('salida con el gatillo tras un corte');
  if (s > 7 && !vuelta.poses) return terminar('la imagen no volvió');
  if (s > 30) vuelta = null;
}
setInterval(vigilarVuelta, 500);
const mantiene = (si) => { if (si) { vigilarVuelta(); pulsado = performance.now(); } else { vigilarVuelta(); pulsado = 0; } };
export const medida = { suma: 0, n: 0, peores: 0 };
export async function entrar(alSalir) {
  if (sesion) { terminar('sesión anterior'); return new Promise(() => {}); } // quedó una atascada: se cierra y la página se recarga limpia
  reanudar = copia = null;
  prepararSonido(); await preparar();
  // Una sola sesión para todo: se ve la habitación al marcar la zona y después el taller la tapa entera.
  const pedir = (m) => navigator.xr.requestSession(m, { requiredFeatures: ['local-floor'] }); let s; viendo = opciones.habitacion;
  if (viendo) try { s = await pedir('immersive-ar'); } catch (e) { viendo = false; if (e.name === 'InvalidStateError') throw e; }
  s ??= await pedir('immersive-vr'); viendo = viendo && s.environmentBlendMode !== 'opaque';
  pintarPantalla(lienzoMenu.getContext('2d'), { titulo: 'Juego en pausa', texto: 'Las gafas han tapado el juego. Espera un momento.\nSi no vuelve solo, te saco a la página y podrás volver a entrar.' }, false); texMenu.needsUpdate = true;
  sesion = s; ultimaCabeza = null; reloj = 0; fallos = []; cortes = []; parones = []; quieto = 0; miradas = []; recentrar = 0;
  comienzo = performance.now(); tapada = 0; vuelta = null; motivoFin = ''; pulsado = 0;
  s.addEventListener('visibilitychange', () => {
    const t = performance.now(), min = ((t - comienzo) / 60000).toFixed(1);
    if (s.visibilityState === 'visible') {
      if (!tapada) return;
      const d = (t - tapada) / 1000; tapada = 0; reloj = 0; cortes.pop(); cortes.push(`${comoTapada} ${d.toFixed(0)} s`);
      vuelta = { t, n: 0, poses: 0, anotada: false }; if (d > 0.5 && T && fase && !zona.activa && fase !== 'nacer') avisar('La imagen se ha cortado un momento. Sigue donde estabas.');
    } else if (!tapada) { tapada = t; vuelta = null; soltarGatillo(); comoTapada = `${s.visibilityState === 'hidden' ? 'imagen tapada' : 'juego tapado por las gafas'} (${s.visibilityState}, ${fase || 'zona'}, min ${min}, última imagen hace ${((t - ultimoCuadro) / 1000).toFixed(1)} s, ${dondeEstaba()})`; cortes.push(comoTapada + ' y no volvió'); }
    apuntar();
  });
  Object.assign(medida, { suma: 0, n: 0, peores: 0 });
  s.addEventListener('end', () => { if (tapada && !motivoFin && performance.now() - tapada < 3000) cortes.pop(); /* salida normal */ sesion = null; if (!fallos.length && !cortes.length) localStorage.removeItem(CLAVE_CAJA); else apuntar(); callar(); vozJefe?.callar(); final.parar(); mostrador.parar(); devolver(); anims = []; velo.visible = false; tele.ocultar(); frenada?.parar(); if (T) T.grupo.visible = false; fase = null; guiarFoto(false); tablet.grupo.visible = previo.visible = false; alSalir?.(); });
  // Vía de imagen clásica, la misma que se prueba en el simulador. La nueva (projection layer) es la sospechosa de que la vista quede vacía tras un corte; sin confirmar.
  try { delete XRWebGLBinding.prototype.createProjectionLayer; } catch { /* no existe */ }
  await renderer.xr.setSession(s);
  if (!window.gafas) renderer.domElement.width = renderer.domElement.height = 16; // en las gafas este lienzo no se ve: era un segundo juego de pantallas en memoria
  try { if (s.supportedFrameRates?.includes(72)) await s.updateTargetFrameRate(72); } catch { /* frecuencia por defecto */ }
  renderer.xr.getReferenceSpace().addEventListener('reset', (e) => { recentrar = 15; cambio = e.transform || null; cortes.push(`recentrado (${zona.activa ? 'zona' : fase})`); });
  if (opciones.ordenador) montar({ a: new V(-1.2, 0, 0), u: new V(1, 0, 0), n: new V(0, 0, 1), ancho: 2.4, fondo: 2.4, tipo: 'normal' }, 0); else marcarZona();
}

function botones() {
  const y = otra()?.gamepad.axes?.[3] || 0; // palanca de la mano de la tablet: inclinarla
  if (zona.activa) return;
  if (Math.abs(y) > 0.4 && !fase?.startsWith('foto')) { inclinacion = THREE.MathUtils.clamp(inclinacion + y * 0.012, -1.5, 0.1); inclCambiada = true; }
  else if (inclCambiada) { inclCambiada = false; localStorage.setItem('rodi.inclinacion', inclinacion.toFixed(2)); }
}

// ---------- Caja negra: si algo falla o se cuelga, la página de inicio lo cuenta después ----------
export const CLAVE_CAJA = 'rodi.caja'; let fallos = [], cortes = [], ultimoApunte = 0, sinPintar = 0;
function apuntar() {
  ultimoApunte = performance.now(); const m = renderer.info.memory;
  try { localStorage.setItem(CLAVE_CAJA, JSON.stringify({ hora: new Date().toLocaleTimeString('es-ES'), sitio: zona.activa ? `zona ${zona.fase}` : fase, fps: medida.suma ? Math.round((1000 * medida.n) / medida.suma) : 0, geo: m.geometries, tex: m.textures, mem: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6), fallos: fallos.slice(-3), cortes: cortes.slice(-8), parones: parones.slice(-6), hz: sesion?.frameRate || 0, cerrada: !sesion })); } catch { /* sin sitio */ }
}
function anotarFallo(e) { const t = `${e?.message || e} ${(e?.stack || '').split('\n')[1] || ''}`.slice(0, 200); if (fallos.at(-1) !== t) { fallos.push(t); console.error(e); apuntar(); } }
addEventListener('error', (e) => { if (sesion) anotarFallo(e.error || e.message); });
addEventListener('unhandledrejection', (e) => { if (sesion) anotarFallo(e.reason); });
renderer.domElement.addEventListener('webglcontextlost', () => { const s = sesion; anotarFallo('Las gafas se han quedado sin memoria gráfica'); if (s) s.end().catch(() => {}).finally(() => location.reload()); });

renderer.setAnimationLoop((t, marco) => {
  if (!sesion || !marco) return;
  const ahora = performance.now(), hueco = ahora - ultimoCuadro; if (medida.n && !tapada && hueco > 300) parones.push(`${(hueco / 1000).toFixed(1)} s en ${fase || 'zona'}`); ultimoCuadro = ahora; quieto = 0;
  try { fotograma(t, marco); } catch (e) { anotarFallo(e); } // un fallo suelto no congela la imagen
  if (performance.now() - ultimoApunte > 2500) apuntar();
  try { renderer.render(escena, camara); sinPintar = 0; } catch (e) {
    anotarFallo(e); sinPintar++;
    if (sinPintar === 20 && T && partida && !zona.activa) { cortes.push(`taller rehecho (${fase})`); try { rehacer(); } catch (x) { anotarFallo(x); } } else if (sinPintar > 200) sesion.end().catch(() => {});
  }
});
function fotograma(t, marco) {
  const dt = reloj ? Math.min(0.1, (t - reloj) / 1000) : 0.014; if (reloj) { medida.suma += t - reloj; medida.n++; if (t - reloj > 20) medida.peores++; } reloj = t; cuadro++;
  const ref = renderer.xr.getReferenceSpace(), pose = marco.getViewerPose(ref), cabeza = pose ? new V().copy(pose.transform.position) : null;
  if (pose && cabeza.lengthSq() > 0.01) { const q = pose.transform.orientation; const giro = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); vigilarOrigen(cabeza, giro, t); if (T && fase && !zona.activa) rescatar(cabeza, giro, dt); }
  cartelMenu.visible = !!tapada && !!cabeza; if (cartelMenu.visible) { cartelMenu.position.copy(cabeza).add(new V(0, -0.05, -1.3).applyQuaternion(new THREE.Quaternion().copy(pose.transform.orientation))); cartelMenu.lookAt(cabeza); }
  if (cabeza) ultimaCabeza = cabeza; if (vuelta) { vuelta.n++; if (pose) vuelta.poses++; }
  moverManos(); botones(); animar(dt);
  if (tele.mensaje || tele.portal) { const q = pose?.transform.orientation; tele.cada(dt, cabeza?.lengthSq() > 0.01 ? cabeza : null, q ? Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)) : 0, zona.activa && zona.fase === 'suelo'); }

  if (zona.activa) {
    const m = buena(); zona.cada(cabeza && cabeza.lengthSq() > 0.01 ? cabeza : null, m?.grupo.visible ? m : null);
    rayo.visible = !!zona.mira; if (zona.mira) rayo.geometry.setFromPoints([m.posicion, zona.mira]); previo.position.y = zona.suelo;
  } else if (T && fase) {
    orientarReflejos(T);
    if (frenada?.activa) { // la calle ocupa el sitio del taller; los límites de la zona siguen avisando
      const q = pose?.transform.orientation; frenada.cada(dt, cabeza, q ? Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)) : 0, sueloY); if (cabeza) { const p = T.grupo.worldToLocal(cabeza.clone()); rejilla.userData.cada(p); asomar(p); velo.position.copy(cabeza); }
      rayo.visible = punto.visible = false; return;
    }
    if (fase === 'nacer') { if (!tele.portal || tele.portal.paso > 0) nacer += dt; if (nacimiento(nacer)) { tablet.grupo.visible = true; ir(alNacer); if (alNacer !== 'orden') avisar('Seguimos donde lo dejaste.', 'bien'); } }
    T.marta.cada(dt); if (['charla', 'firma', 'cuestionario'].includes(fase) || mostrador.repaso) mostrador.cada(dt, cabeza, pose && new THREE.Quaternion().copy(pose.transform.orientation)); else if (cabeza) T.marta.mirar(cabeza); if (cabeza) { const p = T.grupo.worldToLocal(cabeza.clone()); rejilla.userData.cada(p); if (tele.portal) velo.visible = false; else asomar(p); velo.position.copy(cabeza); }
    const o = otra();
    inclActual += ((fase.startsWith('foto') ? inclFoto : inclinacion) - inclActual) * Math.min(1, dt * 6); // en las fotos la tablet se pone vertical
    if (o) { const s = opciones.zurdo ? -1 : 1; tablet.grupo.quaternion.copy(o.grupo.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), inclActual)); tablet.grupo.position.copy(new V(s * 0.215, 0.035, -0.07).applyQuaternion(o.grupo.quaternion)).add(o.posicion); tablet.grupo.updateMatrixWorld(true); if (fase === 'charla' || fase === 'firma') mostrador.girar(dt, o, cabeza); }
    if (fase !== 'nacer') {
      const b = buena(); let toca = null;
      if (b && !sujeto && tablet.grupo.visible) toca = conDedo(b) || tablet.tocar(new THREE.Raycaster(b.posicion, b.direccion, 0.02, 1.5)); else { alejar(); tablet.punto = null; if (tablet.sobre) { tablet.sobre = null; tablet.sucia = true; } }
      punto.visible = !!toca; rayo.visible = !!toca && (!dedo.cerca || !!final.lapiz?.visible); if (tablet.giro.visible) tablet.giro.rotation.z -= dt * 4.5; if (toca) { punto.position.copy(toca); rayo.geometry.setFromPoints([b.posicion, toca]); }
      const o2 = b && !toca ? buscar(b) : null; if (o2 !== senalado && o2?.grupo !== senalado?.grupo) { if (senalado) senalado.malla.material.emissive.set('#000'); if (o2) vibrar(b, 0.2, 20); } senalado = o2;
      if (o2 && !sujeto?.rueda) { rayo.visible = true; rayo.geometry.setFromPoints([b.posicion, wp(o2.grupo)]); }
      if (b && sujeto?.tipo) { const q = dondePegar(b, false); if (q) { rayo.visible = true; rayo.geometry.setFromPoints([b.posicion, wp(q === 'pastilla' ? T.freno.punto : T.rueda.grupo)]); } const c = dondePegar(b, true); if (c) mantener(c, dt, () => pegar(c)); else contacto = { id: null, t: 0 }; }
      if (b && sujeto?.quiz) { const d = final.destino(b, sujeto, false), c = final.destino(b, sujeto, true); if (d) { rayo.visible = true; rayo.geometry.setFromPoints([b.posicion, d.punto]); } if (c) mantener('sitio', dt * 2, () => dejar(sujeto, c)); else contacto = { id: null, t: 0 }; }
      final.cada(dt, b, escribe);
      T.aro.visible = !!sujeto?.rueda; dejarRueda(); if (pideFoto) { pideFoto = false; hacerFoto(); }
      medir(dt); aflojar(dt); ayudar(dt);
      const pulso = 0.25 + 0.25 * Math.sin(t / 220); for (const m of brillos) m.material.emissive.set(C.interfaz).multiplyScalar(sujeto?.malla === m ? 0 : pulso);
      if (senalado) senalado.malla.material.emissive.set(C.interfaz).multiplyScalar(0.7);
      if (fase.startsWith('foto')) {
        if (congelado > 0) { congelado -= dt; if (congelado <= 0) { tablet.congelar(null); if (fotoBuena) { fotoBuena = false; ir(fase === 'foto_neumatico' ? 'tornillos' : 'urgencia', true); avisar(null); } } }
        else if (cuadro % 4 === 0) { tablet.verCamara(renderer, escena); if (cuadro % 8 === 0) { const m = mirarFoto(); guiarFoto(true, !m); const clave = m === 'centra' ? m + tablet.hacia : m; if (clave !== ultimoMotivo && performance.now() - ultimoError > 2500 && ocio > leer) { ultimoMotivo = clave; avisar(m ? textoFoto(m) : 'Perfecta: haz la foto', m ? 'info' : 'bien'); } } }
      } else { ultimoMotivo = undefined; if (tablet.guia.visible) guiarFoto(false); }
      if (tablet.sucia) tablet.dibujar();
    }
  }
}
escena.add(rayo); rayo.frustumCulled = false;

// Acceso para las pruebas automáticas
window.juego = { tele, get frenada() { return frenada; }, verFrenada, saltar: (f) => ir(f), montar, aroFoto, get viendo() { return viendo; }, get fase() { return fase; }, get T() { return T; }, get partida() { return partida; }, get sujeto() { return sujeto; }, tablet, zona, renderer, escena, manos, medida, wp, objetivoFoto, mirarFoto, mostrador, final, opciones, fotoSola, THREE, ocio: (s) => { ocio = s; }, fantasma };
