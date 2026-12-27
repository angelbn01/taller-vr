// Fase 0: pruebas técnicas sin diseño. Marta es un cubo.
if (new URLSearchParams(location.search).has('emular')) {
  // Solo para probar en el ordenador: simula unas Quest 2.
  await new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = 'vendor/iwer.min.js'; s.onload = ok; s.onerror = mal; document.head.append(s);
  });
  window.gafas = new IWER.XRDevice(IWER.metaQuest2);
  window.gafas.installRuntime({ forceInstall: true });
}
const THREE = await import('three');
const { COLORES, IA } = await import('./config.js');
const ia = await import('./ia.js');

const $ = (id) => document.getElementById(id);
const seg = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s';

// ---------- Resultados ----------
const GUARDADO = 'rodi.fase0.resultados';
let lineas = JSON.parse(localStorage.getItem(GUARDADO) || '[]');
function pintarInforme() {
  const obs = [...document.querySelectorAll('[data-obs]')].map((c) => `${c.checked ? '[sí]' : '[no marcado]'} ${c.dataset.obs}`);
  $('informe').textContent = [...lineas, '', ...obs].join('\n');
}
function anotar(t) {
  lineas.push(`${new Date().toLocaleTimeString('es-ES')}  ${t}`);
  localStorage.setItem(GUARDADO, JSON.stringify(lineas));
  pintarInforme();
}
document.querySelectorAll('[data-obs]').forEach((c) => { c.onchange = pintarInforme; });
$('copiar').onclick = async () => { await navigator.clipboard.writeText($('informe').textContent); $('copiar').textContent = 'Copiado'; };
$('borrar').onclick = () => { lineas = []; localStorage.removeItem(GUARDADO); pintarInforme(); };

// ---------- Navegador ----------
let motivo = '';
const admite = async (m) => { try { return !!(await navigator.xr?.isSessionSupported(m)); } catch (e) { motivo += ` ${m}: ${e.name}`; return false; } };
const ua = navigator.userAgent, version = ua.match(/OculusBrowser\/([\d.]+)/)?.[1];
const aparato = `${ua.match(/Quest[^;)]*/)?.[0] || 'No parece unas Quest'} · ${version ? `Meta Quest Browser ${version}` : 'otro navegador'}`;
const [arOk, vrOk] = await Promise.all([admite('immersive-ar'), admite('immersive-vr')]);
const TIPO_AUDIO = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) => window.MediaRecorder?.isTypeSupported(t));
$('navegador').innerHTML = [
  ['Conexión segura', isSecureContext], ['Ver la habitación (immersive-ar)', arOk],
  ['Realidad virtual (immersive-vr)', vrOk], ['Grabación de audio', !!TIPO_AUDIO],
].map(([n, ok]) => `<p>${n}: <span class="${ok ? 'ok' : 'mal'}">${ok ? 'sí' : 'no'}</span></p>`).join('') + `<p>${aparato}</p>`;
// Aunque el navegador diga que no, se deja intentar: el error real dice más que un "no".
$('ar').disabled = !navigator.xr; $('vr').disabled = !vrOk;
if (!arOk) $('ar').textContent = 'Intentar ver mi habitación';
anotar(`${aparato} · habitación ${arOk ? 'sí' : 'no'} · VR ${vrOk ? 'sí' : 'no'}${motivo}`);

// ---------- Clave ----------
async function pintarClave() {
  const c = ia.hayClave();
  $('configClave').hidden = c;
  $('compartir').hidden = !(c && ia.esElOrdenador && !ia.claveCompartida());
  $('estadoClave').innerHTML = c ? '<span class="ok">Conectado</span>' : 'Sin conectar: la zona y el micrófono se pueden probar igual.';
  $('auto').disabled = $('muestra').disabled = $('olvidar').disabled = !c;
  if (!c) return;
  try {
    const { limite, queda } = await ia.saldo(), d = (x) => x.toFixed(2).replace('.', ',') + ' $';
    $('estadoClave').innerHTML = `<span class="ok">Conectado</span> · ${limite == null ? '<span class="mal">sin límite de gasto</span>' : `quedan ${d(queda)} de ${d(limite)}`}${ia.claveCompartida() ? ' · las gafas entran ya conectadas' : ''}`;
  } catch (e) { $('estadoClave').innerHTML = `<span class="mal">${e.message}</span>`; }
}
$('conectar').onclick = () => ia.conectar();
$('olvidar').onclick = async () => { await ia.olvidarClave(); pintarClave(); };
$('compartir').onclick = async () => { try { await ia.compartirConGafas(); await pintarClave(); } catch (e) { $('estadoClave').textContent = e.message; } };
$('formClave').onsubmit = (e) => { e.preventDefault(); if ($('clave').value.trim()) ia.guardarClave($('clave').value); $('clave').value = ''; pintarClave(); };
try { if (await ia.completarConexion()) anotar('OpenRouter: conexión OAuth correcta'); } catch (e) { anotar(`OpenRouter: ${e.message}`); }
pintarClave();
IA.voces.forEach((v, i) => $('voz').add(new Option(v.nombre, i)));
const vozMarta = () => IA.voces[$('voz').value];

// ---------- Audio ----------
let ctx, salida, medidorSalida, medidorMicro, flujo;
function prepararAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    salida = ctx.createGain(); medidorSalida = ctx.createAnalyser();
    salida.connect(medidorSalida); medidorSalida.connect(ctx.destination);
  }
  return ctx.resume();
}
const muestras = new Float32Array(1024);
function nivel(a) {
  if (!a) return 0;
  a.getFloatTimeDomainData(muestras.length === a.fftSize ? muestras : muestras.subarray(0, a.fftSize));
  let s = 0; for (const x of muestras) s += x * x;
  return Math.sqrt(s / muestras.length);
}
async function abrirMicro() {
  await prepararAudio();
  if (flujo?.getAudioTracks()[0].readyState === 'live') return;
  flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  medidorMicro = ctx.createAnalyser(); medidorMicro.fftSize = 1024;
  ctx.createMediaStreamSource(flujo).connect(medidorMicro);
}
$('micro').onclick = async () => {
  try { await abrirMicro(); $('estadoMicro').innerHTML = '<span class="ok">Permitido</span>'; anotar('Micrófono: permiso concedido fuera de VR'); }
  catch (e) { $('estadoMicro').innerHTML = '<span class="mal">Denegado</span>'; anotar(`Micrófono: ${e.name}`); }
};

let grabacion = null, pulsado = false;
async function empezarAGrabar() {
  if (pulsado || ocupado) return;
  pulsado = true;
  try { await abrirMicro(); } catch (e) { pulsado = false; anotar(`Micrófono en sesión: ${e.name}`); return decirEnPanel(`Micrófono: ${e.name}`); }
  if (!pulsado) return; // soltó A mientras se abría
  const mr = new MediaRecorder(flujo, { mimeType: TIPO_AUDIO }), trozos = [];
  mr.ondataavailable = (e) => trozos.push(e.data);
  grabacion = { mr, trozos, t0: performance.now(), pico: 0 };
  mr.start(); decirEnPanel('Te escucho… suelta al terminar');
}
async function dejarDeGrabar() {
  pulsado = false;
  const g = grabacion; grabacion = null;
  if (!g) return;
  const t = performance.now();
  await new Promise((ok) => { g.mr.onstop = ok; g.mr.stop(); });
  const blob = new Blob(g.trozos, { type: g.mr.mimeType });
  const suena = g.pico > 0.01;
  const donde = renderer.xr.isPresenting ? 'dentro de la sesión' : 'fuera de la sesión';
  anotar(`Micrófono ${donde}: ${seg(t - g.t0)}, ${Math.round(blob.size / 1024)} KB, nivel ${g.pico.toFixed(3)} ${suena ? 'OK' : 'SIN SONIDO'}`);
  if (t - g.t0 < 400 || !suena) return decirEnPanel('No te he oído. Mantén el gatillo mientras hablas.');
  if (!ia.hayClave()) {
    decirEnPanel('Sin clave: reproduzco tu grabación');
    try {
      const f = ctx.createBufferSource(); f.buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
      f.connect(salida); f.start();
    } catch (e) { anotar(`Reproducción: ${e.message}`); }
    return;
  }
  await turno(blob, t);
}

// ---------- Conversación ----------
const SISTEMA = `Eres Marta, clienta de un taller Rodi. No eres una asistente y nunca sales del personaje, aunque te lo pidan.
SITUACIÓN: has traído tu coche a cambiar los dos neumáticos delanteros. Tienes algo de prisa y estás fría y a la defensiva. Te habla el mecánico.
SECRETOS (solo los cuentas si te hacen una pregunta relacionada): el viernes viajas con tus hijos; en otro taller te cobraron algo que no necesitabas; puedes gastar 300 euros como máximo.
CÓMO HABLAS: una o dos frases cortas, español hablado de España, sin acotaciones ni emojis. Escribe los números como se dicen.
LÍMITES: no inventas averías ni precios; solo sabes lo que te han dicho o enseñado. Si no te enseñan una prueba, no te lo crees. Ante insultos, terminas con educación.
CRITERIOS (true solo si el mecánico ya lo ha conseguido): entiende = te lo han explicado con palabras normales; cree = has visto una foto o prueba; le_importa = lo han relacionado con tu caso; puede_pagar = conoces el precio total y no pasa de tu máximo.
CONFIANZA: va de 0 a 100. cambio_confianza va de -15 a 15. Sube si preguntan por ti, enseñan pruebas, hablan claro y dan el precio; baja con miedo, prisa, jerga, precios escondidos o ventas innecesarias.
DECISIÓN: null mientras sigas hablando. "acepta_todo" solo si se cumplen los cuatro criterios y la confianza llega a 60. Nunca aceptas por insistencia.
"consejo" es una pista breve para el mecánico, sin darle la frase hecha, o null.`;
const COLOR_EMOCION = { neutra: '#9aa0a6', desconfiada: '#6b5b7b', duda: '#4f7fa3', sorpresa: '#e08a3c', convencida: '#6fae8f' };

let historial, confianza, tiempos, ocupado = false, emocion = 'neutra';
function nuevaCharla() { historial = []; confianza = 40; tiempos = []; emocion = 'neutra'; }
nuevaCharla();

async function turno(blob, t0, tablet = 'apagada') {
  ocupado = true; decirEnPanel('Marta piensa…');
  try {
    const { texto, proveedor } = await ia.transcribir(blob);
    const tTexto = performance.now();
    if (!texto) throw new Error('Transcripción vacía');
    decirEnPanel(`Tú: ${texto}`);
    const mensaje = { role: 'user', content: `[Estado: confianza ${confianza}; tablet: ${tablet}]\nMecánico: ${texto}` };
    let tFrase, tVoz, dicho = '';
    const voz = ia.locutor(vozMarta(), ctx, salida, (t) => { tVoz = t; });
    const { datos, json } = await ia.preguntarAMarta(SISTEMA, [...historial, mensaje], (trozo) => {
      tFrase ??= performance.now();
      dicho += trozo + ' ';
      decirEnPanel(`Tú: ${texto}\n\nMarta: ${dicho}`);
      voz.decir(trozo);
    });
    emocion = datos.emocion;
    confianza = Math.max(0, Math.min(100, confianza + datos.cambio_confianza));
    historial.push(mensaje, { role: 'assistant', content: json });
    await voz.fin();
    const total = tVoz - t0;
    tiempos.push(total);
    anotar(`Turno ${tiempos.length}: ESPERA ${seg(total)} (texto ${seg(tTexto - t0)}, Marta ${seg(tFrase - tTexto)}, voz ${seg(tVoz - tFrase)}) · ${proveedor || '?'} · confianza ${confianza}\n   Tú: ${texto}\n   Marta (${datos.emocion}): ${datos.respuesta}${datos.decision ? `\n   Decisión: ${datos.decision}` : ''}`);
    decirEnPanel(`Turno ${tiempos.length} · espera ${seg(total)}\n\nMarta: ${datos.respuesta}`);
    if (tiempos.length === 5) {
      const o = [...tiempos].sort((a, b) => a - b);
      anotar(`5 TURNOS · mediana ${seg(o[2])}, mejor ${seg(o[0])}, peor ${seg(o[4])} · objetivo 2,50 s · voz ${vozMarta().nombre}`);
      nuevaCharla();
    }
    return true;
  } catch (e) {
    anotar(`ERROR ${e.message}`); decirEnPanel('Perdona, no te he oído, ¿me lo repites?');
    return false;
  } finally { ocupado = false; }
}

const FRASES = [
  ['Hola Marta. Antes de nada, ¿para qué vas a usar el coche estos días?', 'apagada'],
  ['Al revisarlo hemos visto que las pastillas de freno delanteras están muy gastadas, les quedan dos milímetros. Mira la foto.', 'foto clara de la pastilla gastada, girada hacia Marta'],
  ['Las pastillas son lo que aprieta el disco para frenar. Cuando se acaban, el coche tarda más en parar.', 'foto de la pastilla junto a una nueva, girada hacia Marta'],
  ['Los dos neumáticos son ciento ochenta euros y las pastillas ciento diez. En total, doscientos noventa.', 'presupuesto de 290 euros, girado hacia Marta'],
  ['Para viajar tranquila yo haría las dos cosas, pero decides tú. ¿Qué prefieres?', 'presupuesto de 290 euros, girado hacia Marta'],
];
$('auto').onclick = async () => {
  $('auto').disabled = true;
  await prepararAudio(); nuevaCharla();
  anotar(`Conversación automática con ${vozMarta().nombre}`);
  try {
    for (const [i, [frase, tablet]] of FRASES.entries()) {
      $('auto').textContent = `Turno ${i + 1} de 5…`;
      const blob = await ia.grabacionSimulada(frase, IA.vozMecanico);
      if (!(await turno(blob, performance.now(), tablet))) break;
    }
  } catch (e) { anotar(`ERROR ${e.message}`); }
  $('auto').textContent = 'Probar 5 turnos'; $('auto').disabled = false;
};
$('muestra').onclick = async () => {
  await prepararAudio();
  const t = performance.now();
  try {
    const voz = ia.locutor(vozMarta(), ctx, salida, (x) => anotar(`Voz ${vozMarta().nombre}: primer sonido en ${seg(x - t)}`));
    voz.decir('Hola. ¿Ya están los neumáticos? Es que tengo un poco de prisa.'); await voz.fin();
  }
  catch (e) { anotar(`ERROR ${e.message}`); }
};

// ---------- Escena ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera();
escena.add(new THREE.HemisphereLight(0xffffff, 0x777777, 3));
const plano = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });

// Entorno opaco: suelo y caja que tapan la habitación sin cambiar de sesión.
const taller = new THREE.Group(); taller.visible = false; escena.add(taller);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), plano(COLORES.grisOscuro));
const cuadricula = new THREE.GridHelper(14, 28, '#5a5e64', '#43474d'); cuadricula.position.y = 0.002;
const paredes = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 14).translate(0, 1.95, 0), plano(COLORES.grisClaro, { side: THREE.BackSide }));
taller.add(suelo, cuadricula, paredes);

const zona = new THREE.Group(); escena.add(zona);
const matLinea = plano(COLORES.amarillo);
const marcas = new THREE.Group(); escena.add(marcas);
const cursor = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.05, 24).rotateX(-Math.PI / 2), plano(COLORES.amarillo)); escena.add(cursor);
const rayo = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: COLORES.amarillo }));

const cubo = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshLambertMaterial({ color: COLOR_EMOCION.neutra }));
cubo.visible = false; escena.add(cubo);

const lienzo = Object.assign(document.createElement('canvas'), { width: 1024, height: 640 }), dib = lienzo.getContext('2d');
const texturaPanel = new THREE.CanvasTexture(lienzo); texturaPanel.colorSpace = THREE.SRGBColorSpace;
const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), plano('#ffffff', { map: texturaPanel })); escena.add(panel);
let textoPanel = '', pie = '';
function dibujarPanel() {
  dib.fillStyle = COLORES.grisClaro; dib.fillRect(0, 0, 1024, 640);
  dib.fillStyle = COLORES.amarillo; dib.fillRect(0, 0, 1024, 12);
  dib.fillStyle = COLORES.negro; dib.font = '600 40px sans-serif';
  let y = 80;
  for (const parrafo of textoPanel.split('\n')) {
    let l = '';
    for (const p of parrafo.split(' ')) {
      if (l && dib.measureText(l + p).width > 940) { dib.fillText(l, 40, y); y += 50; l = ''; }
      l += p + ' ';
    }
    dib.fillText(l, 40, y); y += 50;
  }
  dib.font = '30px sans-serif'; dib.fillText(pie, 40, 610);
  texturaPanel.needsUpdate = true;
}
function decirEnPanel(t) { textoPanel = t; dibujarPanel(); }

// ---------- Marcar la zona ----------
const PASOS = [
  'Apoya el mando derecho en el suelo y pulsa el gatillo.',
  'Marca la primera esquina del lado del coche.',
  'Marca la segunda esquina del lado del coche.',
  'Marca hasta dónde puedes moverte.',
];
let paso = 0, ySuelo = 0, puntos = [], sesion = null, modo = '', panelPuesto = false;
const mandos = {}; // left / right -> { rayo, agarre, gamepad }
const v = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion();

function reiniciarZona(aviso = '') {
  paso = 0; puntos = []; zona.clear(); marcas.clear(); cubo.visible = false; panelPuesto = false;
  taller.visible = modo === 'immersive-vr';
  taller.position.set(0, 0, 0); taller.rotation.set(0, 0, 0); taller.scale.set(1, 1, 1);
  decirEnPanel((aviso ? aviso + '\n\n' : '') + PASOS[0]);
}
// Plan B: el límite de seguridad de las gafas, dibujado en el suelo virtual para no marcar fuera.
let espacioLimite = null, bordes = [];
const limite = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COLORES.blanco })); limite.visible = false; escena.add(limite);
async function pedirLimite() {
  espacioLimite = null; limite.visible = false; bordes = [];
  if (modo !== 'immersive-vr') return;
  try {
    const e = await sesion.requestReferenceSpace('bounded-floor');
    if (!e.boundsGeometry?.length) throw new Error();
    espacioLimite = e;
  } catch { anotar('Las gafas no comparten su límite de seguridad (¿modo estacionario?)'); }
}
function pintarLimite(marco) {
  const pose = marco.getPose(espacioLimite, renderer.xr.getReferenceSpace());
  if (!pose) return;
  const m = new THREE.Matrix4().fromArray(pose.transform.matrix);
  bordes = espacioLimite.boundsGeometry.map((p) => new THREE.Vector3(p.x, 0.01, p.z).applyMatrix4(m));
  limite.geometry.dispose(); limite.geometry = new THREE.BufferGeometry().setFromPoints(bordes); limite.visible = true;
  espacioLimite = null;
  const x = bordes.map((p) => p.x), z = bordes.map((p) => p.z), f = (a) => (Math.max(...a) - Math.min(...a)).toFixed(1).replace('.', ',');
  anotar(`Límite de seguridad de las gafas: ${f(x)} × ${f(z)} m`);
}
function dentroDelLimite(p) {
  let dentro = true;
  if (bordes.length > 2) {
    dentro = false;
    bordes.forEach((a, i) => { const b = bordes[(i + 1) % bordes.length]; if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) dentro = !dentro; });
  }
  return dentro;
}
// Punto del suelo: bajo el mando si está casi apoyado; si no, donde apunta el rayo.
function puntoEnSuelo() {
  const m = mandos.right; if (!m) return null;
  m.agarre.getWorldPosition(v);
  if (v.y - ySuelo < 0.15) return new THREE.Vector3(v.x, ySuelo, v.z);
  m.rayo.getWorldPosition(v); dir.set(0, 0, -1).applyQuaternion(m.rayo.getWorldQuaternion(q));
  if (dir.y > -0.05) return null;
  const t = (ySuelo - v.y) / dir.y;
  return t > 8 ? null : v.clone().addScaledVector(dir, t).setY(ySuelo);
}
function rectangulo(p3) {
  const [a, b] = puntos, u = b.clone().sub(a), ancho = u.length(); u.normalize();
  const n = new THREE.Vector3(-u.z, 0, u.x);
  let fondo = p3.clone().sub(a).dot(n);
  if (fondo < 0) { n.negate(); fondo = -fondo; }
  return { a, u, n, ancho, fondo };
}
function pintarZona(r) {
  zona.clear();
  const e = [r.a, r.a.clone().addScaledVector(r.u, r.ancho)];
  e.push(e[1].clone().addScaledVector(r.n, r.fondo), e[0].clone().addScaledVector(r.n, r.fondo));
  e.forEach((p, i) => {
    const s = e[(i + 1) % 4], l = p.distanceTo(s), m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, Math.max(l, 0.001)), matLinea);
    m.position.copy(p).lerp(s, 0.5); m.position.y += 0.006; m.lookAt(s.x, m.position.y, s.z); zona.add(m);
  });
}
let zonaFinal = null;
function alGatillo() {
  if (paso === 0) {
    mandos.right.agarre.getWorldPosition(v);
    ySuelo = v.y - 0.03; // el centro del mando queda unos 3 cm por encima al apoyarlo
    if (Math.abs(ySuelo) > 0.25) anotar(`Aviso: el suelo marcado difiere ${ySuelo.toFixed(2)} m del de las gafas`);
    paso = 1; return decirEnPanel(PASOS[1]);
  }
  if (paso <= 3) {
    const p = puntoEnSuelo(); if (!p) return;
    if (paso === 2 && p.distanceTo(puntos[0]) < 0.3) return decirEnPanel('Demasiado cerca de la primera esquina.\n\n' + PASOS[2]);
    if (paso === 3) {
      const r = rectangulo(p);
      if (r.fondo < 0.3) return decirEnPanel('Falta fondo.\n\n' + PASOS[3]);
      zonaFinal = r; pintarZona(r); paso = 4;
      const f = (x) => x.toFixed(2).replace('.', ',');
      const corto = Math.min(r.ancho, r.fondo);
      const tipo = corto < 1.5 ? 'modo estático' : corto <= 2 ? 'distribución compacta' : 'distribución normal';
      anotar(`Zona: ${f(r.ancho)} × ${f(r.fondo)} m (${tipo}), suelo a ${ySuelo.toFixed(3)} m`);
      const esquinas = [r.a, r.a.clone().addScaledVector(r.u, r.ancho)];
      esquinas.push(...esquinas.map((e) => e.clone().addScaledVector(r.n, r.fondo)));
      const aviso = esquinas.every(dentroDelLimite) ? '' : 'CUIDADO: la zona se sale del límite blanco de seguridad.\n\n';
      return decirEnPanel(aviso + `Zona de ${f(r.ancho)} × ${f(r.fondo)} m: ${tipo}.\n\nGatillo: confirmar\nB: repetir`);
    }
    puntos.push(p);
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.03), matLinea); bola.position.copy(p); marcas.add(bola);
    paso++; return decirEnPanel(PASOS[paso]);
  }
  if (paso === 4) {
    paso = 5; marcas.clear();
    const { a, u, n, ancho, fondo } = zonaFinal;
    const lado = a.clone().addScaledVector(u, ancho / 2), centro = lado.clone().addScaledVector(n, fondo / 2);
    taller.position.copy(centro); taller.rotation.y = Math.atan2(n.x, n.z);
    nacimiento = performance.now(); taller.visible = true;
    cubo.position.copy(lado).addScaledVector(n, -0.5).setY(ySuelo + 1.3); cubo.visible = true;
    panel.position.copy(lado).addScaledVector(n, -0.75).setY(ySuelo + 2.0);
    panel.lookAt(centro.x, ySuelo + 1.6, centro.z);
    anotar('Suelo opaco colocado sin cambiar de sesión');
    decirEnPanel('Marta es el cubo. Mantén el gatillo para hablar con ella y suelta al terminar.' + (modo === 'immersive-ar' ? '\n\nB: mostrar o tapar tu habitación' : ''));
  }
}
function alB() {
  if (paso === 4) return reiniciarZona();
  if (paso === 5 && modo === 'immersive-ar') { taller.visible = !taller.visible; anotar(`Habitación ${taller.visible ? 'tapada' : 'visible'}, misma sesión`); }
}
let nacimiento = 0;

for (const i of [0, 1]) {
  const r = renderer.xr.getController(i), g = renderer.xr.getControllerGrip(i);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.12), new THREE.MeshLambertMaterial({ color: COLORES.negro })));
  escena.add(r, g);
  r.addEventListener('connected', ({ data }) => {
    if (!data.gamepad) return;
    r.userData.mano = data.handedness;
    mandos[data.handedness] = { rayo: r, agarre: g, gamepad: data.gamepad };
    if (data.handedness === 'right') r.add(rayo);
  });
  r.addEventListener('disconnected', () => {
    if (mandos[r.userData.mano]?.rayo !== r) return;
    if (r.userData.mano === 'right') dejarDeGrabar();
    delete mandos[r.userData.mano];
  });
  r.addEventListener('selectstart', () => { if (r.userData.mano === 'right') (paso === 5 ? empezarAGrabar : alGatillo)(); });
  r.addEventListener('selectend', () => { if (r.userData.mano === 'right') dejarDeGrabar(); });
}

// ---------- Sesión ----------
async function entrar(m) {
  prepararAudio();
  try {
    const s = await navigator.xr.requestSession(m, { requiredFeatures: ['local-floor'], optionalFeatures: ['bounded-floor'] });
    sesion = s; modo = m; fotogramas = []; anterior = 0; ySuelo = 0;
    s.addEventListener('end', () => {
      sesion = null; dejarDeGrabar();
      if (fotogramas.length > 72) {
        const o = [...fotogramas].sort((a, b) => a - b), media = o.reduce((a, b) => a + b) / o.length;
        anotar(`Fluidez: ${(1000 / media).toFixed(0)} imágenes/s de media, 95 % por debajo de ${o[Math.floor(o.length * 0.95)].toFixed(1)} ms`);
      }
      anotar('Fin de la sesión');
    });
    await renderer.xr.setSession(s);
    try { if (s.supportedFrameRates?.includes(72)) await s.updateTargetFrameRate(72); } catch { /* se queda la frecuencia por defecto */ }
    anotar(`Sesión ${m} iniciada: mezcla ${s.environmentBlendMode}, ${s.frameRate || '?'} Hz`);
    renderer.xr.getReferenceSpace().addEventListener('reset', () => { anotar('Gafas recentradas'); reiniciarZona('Las gafas se han recentrado. Marca la zona de nuevo.'); pedirLimite(); });
    reiniciarZona();
    pedirLimite();
  } catch (e) { sesion?.end().catch(() => {}); anotar(`ERROR al entrar en ${m}: ${e.name} ${e.message}`); }
}
$('ar').onclick = () => entrar('immersive-ar');
$('vr').onclick = () => entrar('immersive-vr');

const antes = {};
let fotogramas = [], anterior = 0, ultimoPie = 0;
renderer.setAnimationLoop((t, marco) => {
  if (!sesion || !marco) return;
  if (anterior && fotogramas.length < 100000) fotogramas.push(t - anterior);
  anterior = t;

  if (espacioLimite) pintarLimite(marco);
  const cab = renderer.xr.getCamera();
  if (!panelPuesto && marco.getViewerPose(renderer.xr.getReferenceSpace())) {
    cab.getWorldPosition(v); cab.getWorldDirection(dir); dir.setY(0).normalize();
    if (v.lengthSq() > 0.01) { panel.position.copy(v).addScaledVector(dir, 1.6); panel.lookAt(v); panelPuesto = true; }
  }
  const b = mandos.right?.gamepad.buttons;
  if (b) {
    const A = !!b[4]?.pressed, B = !!b[5]?.pressed;
    if (A && !antes.A) empezarAGrabar();
    if (!A && antes.A) dejarDeGrabar();
    if (B && !antes.B) alB();
    antes.A = A; antes.B = B;
  }
  if (grabacion) grabacion.pico = Math.max(grabacion.pico, nivel(medidorMicro));

  const p = paso >= 1 && paso <= 3 ? puntoEnSuelo() : null;
  cursor.visible = !!p;
  if (p) {
    cursor.position.copy(p).y += 0.01;
    if (paso === 2 && p.distanceTo(puntos[0]) > 0.02) pintarZona({ a: puntos[0], u: p.clone().sub(puntos[0]).normalize(), n: new THREE.Vector3(), ancho: p.distanceTo(puntos[0]), fondo: 0 });
    if (paso === 3) pintarZona(rectangulo(p));
  }
  if (paso === 5) {
    const k = Math.min(1, (performance.now() - nacimiento) / 1200);
    taller.scale.set(k, 1, k);
    cubo.material.color.set(COLOR_EMOCION[emocion] || COLOR_EMOCION.neutra);
    cubo.scale.setScalar(1 + Math.min(0.4, nivel(medidorSalida) * 3) + (ocupado ? 0.04 * Math.sin(t / 200) : 0));
    cab.getWorldPosition(v); cubo.lookAt(v);
  }
  if (t - ultimoPie > 1000) {
    ultimoPie = t;
    const u = fotogramas.slice(-72); const ips = u.length ? 1000 * u.length / u.reduce((a, c) => a + c, 0) : 0;
    pie = `${ips.toFixed(0)} imágenes/s · turno ${tiempos.length} de 5`;
    dibujarPanel();
  }
  renderer.render(escena, camara);
});

// Acceso para las pruebas en el ordenador
window.prueba = { estado: () => ({ paso, modo, taller: taller.visible, zona: zonaFinal && { ancho: zonaFinal.ancho, fondo: zonaFinal.fondo }, ySuelo, cubo: cubo.position.toArray(), llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles }), renderer };
pintarInforme();
