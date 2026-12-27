// Todo lo que se ve del taller, a escala real. Ejes de "mundo": x a lo largo del coche (morro hacia -x),
// y arriba, z hacia el jugador. El origen es el centro del lado marcado; la zona ocupa z de 0 a "fondo".
import * as THREE from 'three';
import { COLORES } from './config.js';
const SELLO = new URL(import.meta.url).search; // versión publicada: evita mezclar archivos viejos y nuevos

const V = THREE.Vector3, C = COLORES;
const caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cil = (r, h, n = 16, r2 = r, abierto = false) => new THREE.CylinderGeometry(r, r2, h, n, 1, abierto);
const cilZ = (r, h, n = 16, r2 = r, abierto = false) => cil(r, h, n, r2, abierto).rotateX(Math.PI / 2); // eje en z
export const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

// Junta muchas piezas en una sola malla con color por vértice: una llamada de dibujo.
class Mezcla {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    const col = new THREE.Color(color), a = g.attributes;
    for (const v of a.position.array) this.p.push(v);
    for (const v of a.normal.array) this.n.push(v);
    for (let i = 0; i < a.position.count; i++) this.c.push(col.r, col.g, col.b);
    return this;
  }
  malla(extra) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return new THREE.Mesh(g, lambert('#ffffff', { vertexColors: true, ...extra }));
  }
}

function lienzo(w, h, dibujar) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  dibujar(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let texSombra;
function sombra(w, d) { // sombra precalculada
  texSombra ??= lienzo(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); texSombra.userData.comun = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false }));
  m.position.y = 0.004; return m;
}

// ---------- Edificio ----------
function edificio(zona) {
  const g = new THREE.Group(), x0 = -5, x1 = 6, z0 = -4.6, z1 = Math.max(4.6, zona.fondo + 1.6), h = 4.2, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), lambert(C.grisOscuro)); suelo.position.set(cx, 0, cz);
  const m = new Mezcla();
  const pared = (sx, sz, x, z) => {
    const franja = (y, alto, color, dentro = 0) => m.add(caja(sx + (sx > sz ? 0 : dentro), alto, sz + (sx > sz ? dentro : 0)), color, x, y, z);
    franja(h / 2, h, C.grisClaro); franja(1.25, 0.22, C.amarillo, 0.02); franja(0.08, 0.16, C.negro, 0.02);
  };
  pared(w, 0.1, cx, z0); pared(w, 0.1, cx, z1); pared(0.1, d, x0, cz); pared(0.1, d, x1, cz);
  m.add(caja(w, 0.1, d), '#d9dcdf', cx, h, cz);
  for (const lx of [-2.5, 1, 4.5]) m.add(caja(0.25, 0.05, 3.5), '#ffffff', lx, h - 0.09, cz);
  // Puerta de garaje al fondo del coche
  m.add(caja(3.2, 3, 0.06), C.amarillo, -2.6, 1.5, z0 + 0.09);
  for (let i = 1; i < 6; i++) m.add(caja(3.2, 0.03, 0.08), '#c9a400', -2.6, i * 0.5, z0 + 0.1);
  // Bancos y estantería con neumáticos en la pared del morro
  for (const bz of [-2.4, 0]) { m.add(caja(0.65, 0.06, 1.9), '#8f959b', x0 + 0.45, 0.92, bz); m.add(caja(0.6, 0.85, 1.8), C.negro, x0 + 0.42, 0.45, bz); m.add(caja(0.02, 0.1, 1.7), C.amarillo, x0 + 0.73, 0.75, bz); }
  m.add(caja(0.25, 0.22, 0.45), '#a33a32', x0 + 0.45, 1.06, -2.8).add(caja(0.18, 0.3, 0.18), '#5d6870', x0 + 0.4, 1.1, 0.3);
  const goma = new THREE.TorusGeometry(0.23, 0.095, 8, 18);
  for (const y of [0.35, 1.05, 1.75]) { m.add(caja(0.7, 0.04, 2), '#7d848b', x0 + 0.45, y - 0.33, 2.7); for (let i = 0; i < 7; i++) m.add(goma, '#202124', x0 + 0.45, y, 1.95 + i * 0.25); }
  for (const pz of [1.7, 3.7]) m.add(caja(0.7, 2.2, 0.05), '#7d848b', x0 + 0.45, 1.1, pz);
  // Mostrador
  m.add(caja(0.6, 1.02, 2.4), C.negro, 4.6, 0.51, 1.9).add(caja(0.75, 0.05, 2.5), '#dfe2e5', 4.6, 1.05, 1.9).add(caja(0.02, 0.12, 2.4), C.amarillo, 4.29, 0.85, 1.9);
  m.add(caja(0.04, 0.32, 0.5), '#17181a', 4.65, 1.32, 2.5).add(caja(0.15, 0.12, 0.1), '#17181a', 4.65, 1.12, 2.5);
  g.add(suelo, m.malla());
  // Rótulos: apilado detrás del mostrador y en línea sobre la puerta, en la chapa negra de la fachada
  const panel = (w2, h2, pw, ph, dibujar) => new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), new THREE.MeshBasicMaterial({ map: lienzo(pw, ph, (x) => { chapa(x, pw, ph); dibujar(x); }) }));
  const r1 = panel(5.6, 1.95, 1536, 535, (x) => logoApilado(x, 410, 58, 122)); r1.position.set(x1 - 0.08, 2.72, 1.2); r1.rotation.y = -Math.PI / 2;
  const r2 = panel(7.4, 0.95, 2048, 263, (x) => logoEnLinea(x, 88, 74, 115)); r2.position.set(0.6, 3.6, z0 + 0.14); g.add(r1, r2);
  return g;
}

// Marta: modelo suave hecho con generar_marta.py. Se carga una vez y se comparte entre partidas.
let modelo = null, logo = null;
let carga = null;
export const cargarRecursos = () => (carga ??= traer().catch((e) => { carga = null; throw e; }));
async function traer() {
  if (!logo) { const i = new Image(); i.src = 'img/logo.png'; await i.decode(); logo = i; }
  if (modelo) return;
  const nuevo = {}, imagen = async (u) => { const i = new Image(); i.src = u + SELLO; await i.decode(); return i; };
  const [, , foto, brillo] = await Promise.all([leer('modelos/marta.bin', nuevo), leer('modelos/coche.bin', nuevo), imagen('modelos/coche.jpg'), imagen('modelos/coche_brillo.jpg'), leer('modelos/guante.bin', nuevo)]);
  const tex = (i) => Object.assign(new THREE.Texture(i), { anisotropy: 4, needsUpdate: true }), map = tex(foto); map.colorSpace = THREE.SRGBColorSpace;
  matCoche = new THREE.MeshPhongMaterial({ map, specularMap: tex(brillo), envMap: reflejos(), combine: THREE.MixOperation, reflectivity: 0.42, specular: '#8a8f94', shininess: 45 }); matCoche.userData.comun = true;
  modelo = nuevo;
}
async function leer(url, destino) { // formato común de generar_marta.py y generar_coche.py
  const b = await (await fetch(url + SELLO)).arrayBuffer(), n = new DataView(b).getUint32(0, true), indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  for (const [id, { v, t, d, uv }] of Object.entries(indice)) {
    let o = 4 + n + d; const g = new THREE.BufferGeometry(); g.userData.comun = true;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.slice(o, o += v * 12)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.slice(o, o += v * 4)), 4, true));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.slice(o, o += v * 8)), 2));
    else {
      const s = new Uint8Array(b.slice(o, o += v * 4)), c = new Float32Array(v * 3), k = new THREE.Color();
      for (let i = 0; i < v; i++) { k.setRGB(s[i * 4] / 255, s[i * 4 + 1] / 255, s[i * 4 + 2] / 255, THREE.SRGBColorSpace); c.set([k.r, k.g, k.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(o, o + t * 6)), 1)); destino[id] = g;
  }
}
function marta() {
  const g = new THREE.Group(), mat = lambert('#ffffff', { vertexColors: true }), pieza = (id, padre, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(modelo[id], mat); m.position.set(x, y, z); padre.add(m); return m; };
  pieza('cuerpo', g); g.add(sombra(0.75, 0.6));
  const cabeza = pieza('cabeza', g, 0, 1.46, 0), ojos = pieza('ojos', cabeza, 0, 0.123, 0), brazo = pieza('brazo', g, -0.152, 1.31, -0.008), ante = pieza('ante', brazo, -0.045, -0.235, 0);
  g.userData.cada = (t) => { // mira el reloj cada 12 s, respira y parpadea
    const f = t % 12, k = THREE.MathUtils.smoothstep(f, 8, 8.7) - THREE.MathUtils.smoothstep(f, 10.6, 11.4), p = t % 3.7;
    brazo.rotation.set(-0.75 * k, 0, 0.12 * k + 0.02 * Math.sin(t * 1.3)); ante.rotation.set(-1.45 * k - 0.12, 0.35 * k, 0.75 * k);
    cabeza.rotation.set(0.34 * k + 0.02 * Math.sin(t * 0.9), -0.22 * k + 0.1 * (1 - k) * Math.sin(t * 0.45), 0.04 * Math.sin(t * 0.6));
    ojos.scale.y = p > 3.55 ? Math.max(0.08, Math.abs((p - 3.625) / 0.075)) : 1; g.position.y = 0.003 * Math.sin(t * 1.6);
  };
  return g;
}

// ---------- Logo ----------
// Filas de img/logo.png: posición vertical, ancho y alto de cada palabra
const PALABRA = { RODI: [0, 770, 259], MOTOR: [267, 1222, 262], SERVICES: [537, 1613, 262] };
function palabra(x, id, color, px, py, alto) {
  const [y, w, h] = PALABRA[id], k = alto / 262, c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * k), height: Math.ceil(h * k) }), d = c.getContext('2d');
  d.imageSmoothingQuality = 'high'; d.drawImage(logo, 0, y, w, h, 0, 0, w * k, h * k); d.globalCompositeOperation = 'source-in'; d.fillStyle = color; d.fillRect(0, 0, c.width, c.height);
  x.drawImage(c, px, py); return px + w * k;
}
export function logoEnLinea(x, px, py, alto, c1 = C.amarillo, c2 = C.blanco) { // RODI MOTOR SERVICES, como en la fachada
  const hueco = alto * 0.3; return palabra(x, 'SERVICES', c2, palabra(x, 'MOTOR', c2, palabra(x, 'RODI', c1, px, py, alto) + hueco, py, alto) + hueco, py, alto);
}
export function logoApilado(x, px, py, alto, c1 = C.amarillo, c2 = C.blanco) { const s = alto * 1.17; palabra(x, 'RODI', c1, px, py, alto); palabra(x, 'MOTOR', c2, px, py + s, alto); palabra(x, 'SERVICES', c2, px, py + 2 * s, alto); }
function chapa(x, w, h) { // chapa negra ondulada de la fachada
  x.fillStyle = '#232426'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 16) { x.fillStyle = '#2f3033'; x.fillRect(i, 0, 7, h); x.fillStyle = '#18191a'; x.fillRect(i + 13, 0, 3, h); }
}

// ---------- Coche ----------
const RY = 0.36, ELEVADO = 0.79, ANCHO = 0.11; // radio de la rueda, altura del elevador y media anchura del neumático
let matCoche = null;
function reflejos() { // nave con tubos de luz, para el brillo de la pintura
  const t = new THREE.CubeTexture(['lado', 'lado', 'techo', 'suelo', 'lado', 'lado'].map(lienzoCara)); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function lienzoCara(tipo) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), x = c.getContext('2d');
  if (tipo === 'lado') { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.42, '#c3c8cd'); g.addColorStop(0.5, '#6d7277'); g.addColorStop(0.56, '#3d4045'); g.addColorStop(1, '#25272a'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  else { x.fillStyle = tipo === 'techo' ? '#b9bec3' : '#2c2e31'; x.fillRect(0, 0, 64, 64); if (tipo === 'techo') { x.fillStyle = '#ffffff'; for (const a of [8, 28, 48]) x.fillRect(a, 6, 8, 52); } }
  return c;
}
function llanta(m, x, y, z, s) { // cinco radios dobles; s = lado hacia el que mira
  m.add(cilZ(0.252, ANCHO * 1.9, 36, 0.252, true), '#6f747a', x, y, z).add(new THREE.TorusGeometry(0.245, 0.011, 8, 40), '#dfe2e5', x, y, z + s * 0.094);
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
    const a = (i / 5) * Math.PI * 2 + 0.3 + k * 0.17, b = (i / 5) * Math.PI * 2 + 0.3 + k * 0.34; // de cerca del buje hacia fuera, abriéndose
    const x0 = Math.cos(b) * 0.07, y0 = Math.sin(b) * 0.07, x1 = Math.cos(a) * 0.243, y1 = Math.sin(a) * 0.243, g = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0);
    m.add(caja(l, 0.024, 0.02), '#d3d7db', x + (x0 + x1) / 2, y + (y0 + y1) / 2, z + s * 0.08, 0, 0, g).add(caja(l, 0.034, 0.012), '#4b4f55', x + (x0 + x1) / 2, y + (y0 + y1) / 2, z + s * 0.066, 0, 0, g);
  }
  m.add(cilZ(0.08, 0.034, 24), '#b4b9be', x, y, z + s * 0.072).add(cilZ(0.03, 0.012, 20), C.negro, x, y, z + s * 0.093);
}
const flancos = () => new THREE.LatheGeometry([[0.246, -0.088], [0.262, -0.106], [0.29, -0.113], [RY - 0.03, -0.111], [RY - 0.008, -0.103], [RY, -0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 44).rotateX(Math.PI / 2);
function coche(xColumna) {
  const g = new THREE.Group(), m = new Mezcla();
  g.add(new THREE.Mesh(modelo.coche, matCoche));
  // Paso de rueda, amortiguador y ruedas de decorado
  for (const x of [0, 2.95]) m.add(caja(0.86, 0.5, 0.8), '#141518', x, 0.55, -0.97);
  m.add(cil(0.035, 0.42, 12), '#54595f', 0.02, 0.62, -0.46).add(new THREE.TorusGeometry(0.055, 0.009, 6, 16).rotateX(Math.PI / 2), '#8b2f2a', 0.02, 0.6, -0.46).add(new THREE.TorusGeometry(0.055, 0.009, 6, 16).rotateX(Math.PI / 2), '#8b2f2a', 0.02, 0.66, -0.46).add(new THREE.TorusGeometry(0.055, 0.009, 6, 16).rotateX(Math.PI / 2), '#8b2f2a', 0.02, 0.72, -0.46).add(cilZ(0.03, 0.34), '#3a3d41', 0, RY, -0.42);
  const goma = flancos();
  for (const [x, z, s] of [[2.95, -0.17, 1], [2.95, -1.77, -1], [0, -1.77, -1]]) { m.add(goma, '#1d1e20', x, RY, z).add(goma, '#1d1e20', x, RY, z, 0, Math.PI).add(cilZ(RY, 0.18, 44, RY, true), '#232427', x, RY, z).add(cilZ(0.17, 0.02, 24), '#8d9297', x, RY, z + s * 0.02).add(cilZ(0.24, 0.02, 24), '#101113', x, RY, z - s * 0.03); llanta(m, x, RY, z, s); }
  g.add(m.malla({ side: THREE.DoubleSide }));
  // Volumen sencillo e invisible: basta para saber si la chapa tapa la foto
  const v = new Mezcla(); v.add(caja(0.33, 0.7, 1.86), C.negro, -0.63, 0.62, -0.97).add(caja(0.94, 0.26, 1.86), C.negro, 0, 0.96, -0.97).add(caja(3.3, 1.2, 1.86), C.negro, 2.14, 0.9, -0.97);
  const chasis = v.malla(); chasis.visible = false; g.add(chasis);
  // Brazos del elevador, suben con el coche
  const b = new Mezcla();
  for (const z of [0.12, -2.0]) b.add(caja(0.3, 0.3, 0.2), C.negro, xColumna, 0.16, z).add(caja(1.1, 0.1, 0.12), C.negro, xColumna - 0.45, 0.19, z < -1 ? -1.78 : -0.14).add(caja(1.1, 0.1, 0.12), C.negro, xColumna + 0.55, 0.19, z < -1 ? -1.78 : -0.14);
  g.add(b.malla());
  return { grupo: g, chasis };
}

// ---------- Rueda, freno ----------
const PISADA = ANCHO * 1.7, FILAS = [44, 128, 212], SURCOS = FILAS.map((y) => (0.5 - y / 256) * PISADA); // surcos en el dibujo (de 256) y su sitio en la rueda: los círculos salen de aquí
function rueda() {
  const g = new THREE.Group(), R = RY;
  const banda = lienzo(512, 256, (x) => { // arriba, cara exterior; abajo, interior (gastada)
    x.fillStyle = '#2b2c2f'; x.fillRect(0, 0, 512, 256);
    const d = x.createLinearGradient(0, 150, 0, 256); d.addColorStop(0, '#2f3033'); d.addColorStop(0.35, '#57585b'); d.addColorStop(1, '#6b6c6f'); x.fillStyle = d; x.fillRect(0, 150, 512, 106);
    x.fillStyle = '#0a0a0b';
    for (let i = 0; i < 8; i++) { x.save(); x.translate(i * 64, 0); x.transform(1, 0, 0.35, 1, 0, 0); x.fillRect(0, 0, 9, 30); x.fillRect(20, 60, 7, 26); x.fillRect(48, 88, 6, 24); x.fillRect(10, 146, 6, 20); x.restore(); }
    FILAS.forEach((y, i) => { x.fillStyle = i === 2 ? '#38393c' : '#070708'; x.fillRect(0, y - 8, 512, 16); x.fillStyle = i === 2 ? '#7b7c80' : '#45474b'; x.fillRect(0, y - 10, 512, 2); x.fillRect(0, y + 8, 512, 2); });
  });
  banda.wrapS = THREE.RepeatWrapping; banda.repeat.x = 6;
  const pisada = new THREE.Mesh(cilZ(R, PISADA, 56, R, true), lambert('#ffffff', { map: banda }));
  const goma = flancos(), m = new Mezcla();
  m.add(goma, '#1d1e20', 0, 0, 0, 0, Math.PI).add(goma, '#1d1e20'); llanta(m, 0, 0, 0, 1);
  const resto = m.malla({ side: THREE.DoubleSide }); g.add(pisada, resto);
  // Tres puntos de medida en el borde delantero (-x), cada uno centrado en su surco
  const puntos = ['exterior', 'centro', 'interior'].map((id, i) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0026, 8, 28).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.interfaz }));
    o.position.set(-R - 0.002, 0, SURCOS[i]); o.userData = { id }; g.add(o); return o;
  });
  const tuercas = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.93, t = new THREE.Mesh(cilZ(0.011, 0.03, 6), lambert('#6f757b')); t.position.set(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.096); g.add(t); tuercas.push(t); }
  return { grupo: g, pisada, resto, puntos, tuercas, R, SURCOS };
}

function freno(mm) {
  const g = new THREE.Group(), e = mm / 1000, m = new Mezcla(), D = 0.012;
  m.add(cilZ(0.14, D * 2, 40), '#aab0b6').add(cilZ(0.075, 0.06, 24), '#7b7f84', 0, 0, 0.02).add(cilZ(0.032, 0.08, 16), '#5d6166', 0, 0, 0.03);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.93; m.add(cilZ(0.006, 0.04, 8), '#d0d3d6', Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.06); }
  g.add(m.malla());
  // Pinza: x radial hacia fuera, y tangente, z eje. Mira hacia delante y un poco arriba.
  const p = new THREE.Group(), k = new Mezcla(); p.rotation.z = Math.PI - 0.35;
  for (const s of [1, -1]) {
    const chapa = D + e + 0.0025, bloque = s > 0 ? 0.018 : 0.045;
    k.add(caja(0.052, 0.125, 0.005), '#c3c8cc', 0.12, 0, s * chapa);
    k.add(caja(0.075, 0.1, bloque), '#6d5548', 0.122, 0, s * (D + e + 0.005 + bloque / 2));
  }
  for (const y of [-0.042, 0.042]) k.add(caja(0.016, 0.016, 0.1), '#6d5548', 0.162, y, -0.012);
  p.add(k.malla());
  const material = new THREE.Mesh(caja(0.047, 0.09, e), lambert('#1f1a18')); material.position.set(0.1225, 0, D + e / 2);
  const otro = material.clone(); otro.position.z *= -1; p.add(material, otro);
  const punto = new THREE.Object3D(); punto.position.set(0.148, 0, D + e / 2);
  const chapa = new THREE.Object3D(); chapa.position.set(0.148, 0.056, D + e + 0.0025);
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0018, 6, 20).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.interfaz })); anillo.position.copy(punto.position).x += 0.016; // por delante de la pinza, para que se vea entero
  p.add(punto, chapa, anillo); g.add(p);
  return { grupo: g, pinza: p, material, punto, chapa, anillo };
}

// ---------- Herramientas. Apuntan hacia -z, como el mando ----------
function pantallita(w, h, x, y, z) {
  const c = Object.assign(document.createElement('canvas'), { width: 192, height: 96 }), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z);
  const pon = (s) => { const d = c.getContext('2d'); d.fillStyle = '#dfe8d8'; d.fillRect(0, 0, 192, 96); d.fillStyle = C.negro; d.font = '700 52px Inter'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(s, 96, 50); t.needsUpdate = true; };
  pon('-- mm'); return { m, pon };
}
function herramienta(id, m, zPunta, y = 0, pantalla) {
  const g = new THREE.Group(), malla = m.malla(), punta = new THREE.Object3D(); punta.position.set(0, y, zPunta); g.add(malla, punta);
  if (pantalla) g.add(pantalla.m);
  return { id, grupo: g, malla, punta, pantalla };
}
function herramientas() {
  const medidor = new Mezcla().add(caja(0.045, 0.024, 0.1), C.amarillo, 0, 0, 0).add(caja(0.05, 0.01, 0.022), '#c6cacf', 0, 0, -0.058).add(cilZ(0.0028, 0.045, 8), '#e6e8ea', 0, 0, -0.088);
  const pistola = new Mezcla().add(cilZ(0.036, 0.14, 16), C.negro, 0, 0.06, -0.05).add(cilZ(0.037, 0.03, 16), C.amarillo, 0, 0.06, 0.02).add(caja(0.034, 0.12, 0.045), C.negro, 0, -0.01, 0.0, 0.2).add(caja(0.05, 0.05, 0.075), '#4a4e54', 0, -0.08, 0.01).add(cilZ(0.016, 0.07, 12), '#aeb4ba', 0, 0.06, -0.15);
  const galga = new Mezcla().add(caja(0.03, 0.016, 0.12), '#4a4e54', 0, 0, 0.01).add(caja(0.032, 0.018, 0.03), C.amarillo, 0, 0, 0.055).add(caja(0.012, 0.004, 0.08), '#d9dcdf', 0, 0, -0.085);
  return [
    herramienta('medidor', medidor, -0.112, 0, pantallita(0.038, 0.019, 0, 0.0125, 0.012)),
    herramienta('pistola', pistola, -0.187, 0.06),
    herramienta('galga', galga, -0.126, 0, pantallita(0.026, 0.013, 0, 0.0085, 0.01)),
  ];
}
const COLOR_ETIQUETA = { verde: C.verde, ambar: '#e08a00', rojo: C.rojo };
export function etiqueta(id) {
  const g = new THREE.Group(), malla = new THREE.Mesh(caja(0.07, 0.05, 0.004), lambert(COLOR_ETIQUETA[id], { emissive: COLOR_ETIQUETA[id], emissiveIntensity: 0.25 })); g.add(malla);
  return { id, tipo: 'etiqueta', grupo: g, malla };
}
function carro() {
  const m = new Mezcla(), t = 0.88;
  m.add(caja(0.5, 0.68, 0.34), C.negro, 0, 0.48).add(caja(0.54, 0.03, 0.38), '#3b3f44', 0, t - 0.03).add(caja(0.54, 0.035, 0.012), C.amarillo, 0, t, 0.185).add(caja(0.54, 0.035, 0.012), C.amarillo, 0, t, -0.185).add(caja(0.012, 0.035, 0.38), C.amarillo, -0.265, t).add(caja(0.012, 0.035, 0.38), C.amarillo, 0.265, t);
  for (const y of [0.3, 0.48, 0.66]) m.add(caja(0.3, 0.018, 0.02), '#aeb4ba', 0, y, 0.178).add(caja(0.46, 0.006, 0.006), '#4a4e54', 0, y - 0.07, 0.171);
  for (const x of [-0.2, 0.2]) for (const z of [-0.13, 0.13]) m.add(cil(0.05, 0.03, 12).rotateX(Math.PI / 2), '#55595e', x, 0.07, z);
  return m.malla();
}
function soporte() {
  const m = new Mezcla();
  m.add(caja(0.5, 0.04, 0.34), C.negro, 0, 0.34).add(caja(0.04, 0.1, 0.3), C.amarillo, -0.17, 0.4, 0, 0, 0, 0.5).add(caja(0.04, 0.1, 0.3), C.amarillo, 0.17, 0.4, 0, 0, 0, -0.5);
  for (const x of [-0.22, 0.22]) for (const z of [-0.14, 0.14]) m.add(caja(0.04, 0.34, 0.04), C.negro, x, 0.17, z);
  return m.malla();
}

export function guante(derecha, material) { // dos posturas: mano abierta y agarrando
  const g = new THREE.Group(); g.scale.x = derecha ? 1 : -1; let cerrada = false, mano, puno;
  g.userData.cerrar = (si) => { cerrada = si; if (mano) { mano.visible = !si; puno.visible = si; } };
  cargarRecursos().then(() => { const mat = material || lambert('#ffffff', { vertexColors: true }); mano = new THREE.Mesh(modelo.mano, mat); puno = new THREE.Mesh(modelo.puno, mat); g.add(mano, puno); g.userData.cerrar(cerrada); }).catch(() => {});
  return g;
}

// ---------- Montaje ----------
const tuercasEnSitio = (r) => { for (const t of r.tuercas) t.userData.casa = t.position.clone(); };
export function situarTaller(T, zona) { T.grupo.position.copy(zona.a).addScaledVector(zona.u, zona.ancho / 2); T.grupo.rotation.set(0, Math.atan2(zona.n.x, zona.n.z), 0); }
export function frenoDe(T, mm) { // un freno por grosor de pastilla, ya fabricado
  if (!T.frenos[mm]) { T.frenos[mm] = freno(mm); T.frenos[mm].grupo.visible = false; T.buje.add(T.frenos[mm].grupo); }
  return T.frenos[mm];
}
// Deja el taller como nuevo sin fabricar ni borrar nada: en las gafas, hacerlo en plena partida provoca parones.
export function renovarTaller(T, caso) {
  const suelto = (o, padre) => { padre.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); };
  suelto(T.rueda.grupo, T.buje); T.rueda.resto.material.emissive.set('#000'); T.aro.visible = false;
  T.rueda.tuercas.forEach((t) => { t.visible = true; t.position.copy(t.userData.casa); t.rotation.set(0, 0, 0); t.material.emissive.set('#000'); });
  T.rueda.puntos.forEach((p) => { p.material.color.set(C.interfaz); });
  for (const o of Object.values(T.cosas)) { suelto(o.grupo, o.casa); if (!o.tipo) o.malla.material.emissive.set('#000'); o.pantalla?.pon('-- mm'); }
  T.freno = frenoDe(T, caso.pastilla); for (const f of Object.values(T.frenos)) f.grupo.visible = f === T.freno;
}

export function crearTaller(zona, caso) {
  const g = new THREE.Group(), w = zona.ancho, d = zona.fondo;
  g.position.copy(zona.a).addScaledVector(zona.u, w / 2); g.rotation.y = Math.atan2(zona.n.x, zona.n.z);
  const sala = edificio(zona); g.add(sala);

  const xc = Math.max(1.35, w / 2 + 0.35), col = new Mezcla(); // la columna queda siempre fuera de la zona
  for (const z of [0.3, -2.2]) col.add(caja(0.34, 3.7, 0.24), C.amarillo, xc, 1.85, z).add(caja(0.7, 0.03, 0.5), C.negro, xc, 0.015, z).add(caja(0.12, 3.4, 0.02), C.negro, xc, 1.8, z > 0 ? 0.172 : -2.072);
  col.add(caja(0.3, 0.14, 2.7), C.amarillo, xc, 3.75, -0.95);
  g.add(col.malla());

  const c = coche(xc); c.grupo.position.z = 0.1; g.add(c.grupo); // la chapa queda justo en el lado marcado
  const buje = new THREE.Group(); buje.position.set(0, RY, -0.17); buje.rotation.y = THREE.MathUtils.degToRad(35); c.grupo.add(buje);
  const r = rueda(), f = freno(caso.pastilla); buje.add(r.grupo, f.grupo);
  const sc = sombra(5.6, 2.9); sc.position.set(1.5, 0.004, -0.95); g.add(sc);

  // Dentro de la zona: carro a la derecha y soporte atrás a la izquierda, siempre al alcance
  const car = new THREE.Group(); car.position.set(THREE.MathUtils.clamp(w / 2 - 0.3, 0.44, 0.95), 0, 0.42); car.rotation.y = -0.25; car.add(carro(), sombra(0.9, 0.7)); g.add(car);
  const so = new THREE.Group(); so.position.set(-THREE.MathUtils.clamp(w / 2 - 0.32, 0.42, 0.9), 0, THREE.MathUtils.clamp(d - 0.32, 0.85, 1.4)); so.rotation.y = Math.PI - 0.5; so.add(soporte(), sombra(0.9, 0.7)); g.add(so);
  const hueco = new THREE.Object3D(); hueco.position.set(0, 0.36 + RY + 0.02, 0); so.add(hueco);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(RY + 0.03, 0.009, 8, 48), new THREE.MeshBasicMaterial({ color: C.interfaz })); aro.visible = false; hueco.add(aro); // dónde va la rueda

  const cosas = {}, casas = { medidor: [-0.17, 0.905, -0.06, 0.3], pistola: [0.0, 0.98, -0.02, 0.2], galga: [0.16, 0.9, -0.06, -0.3] };
  for (const h of herramientas()) cosas[h.id] = h;
  ['verde', 'ambar', 'rojo'].forEach((id, i) => { cosas[id] = etiqueta(id); casas[id] = [-0.12 + i * 0.12, 0.905, 0.135, 0]; });
  for (const [id, [x, y, z, ry]] of Object.entries(casas)) {
    const o = cosas[id]; o.casa = new THREE.Object3D(); o.casa.position.set(x, y, z);
    o.casa.rotation.set(o.tipo ? -0.6 : id === 'pistola' ? 0 : 0, ry, 0);
    car.add(o.casa); o.casa.add(o.grupo);
  }

  const m = marta(); m.position.set(3.7, 0, 1.55); m.rotation.y = -Math.PI / 2 - 0.25; g.add(m);

  tuercasEnSitio(r);
  return { grupo: g, ancho: w, fondo: d, frenos: { [caso.pastilla]: f }, sala, coche: c, columnas: xc, buje, rueda: r, freno: f, carro: car, soporte: so, hueco, aro, cosas, marta: m, ELEVADO };
}

// Rejilla amarilla que aparece al acercarse al borde de la zona.
export function crearRejilla(w, d) {
  const g = new THREE.Group(), lados = [];
  const lado = (largo, x, z, ry) => {
    const p = [];
    for (let i = 0; i <= 8; i++) { const a = -largo / 2 + (largo * i) / 8; p.push(a, 0, 0, a, 2, 0); }
    for (let i = 0; i <= 8; i++) p.push(-largo / 2, i / 4, 0, largo / 2, i / 4, 0);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: C.amarillo, transparent: true, opacity: 0 })); l.position.set(x, 0, z); l.rotation.y = ry; l.visible = false; g.add(l); lados.push(l);
  };
  lado(w, 0, d, 0); lado(d, -w / 2, d / 2, Math.PI / 2); lado(d, w / 2, d / 2, Math.PI / 2); lado(w, 0, 0, 0);
  g.userData.cada = (p) => { // el lado del coche avisa más tarde: ahí hay que trabajar cerca
    [d - p.z, p.x + w / 2, w / 2 - p.x, p.z + 0.2].forEach((dist, i) => { const o = THREE.MathUtils.clamp((0.3 - dist) / 0.2, 0, 1); lados[i].visible = o > 0; lados[i].material.opacity = o; });
  };
  return g;
}
