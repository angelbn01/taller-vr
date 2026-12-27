// Todo lo que se ve del taller, a escala real. Ejes de "mundo": x a lo largo del coche (morro hacia -x),
// y arriba, z hacia el jugador. El origen es el centro del lado marcado; la zona ocupa z de 0 a "fondo".
import * as THREE from 'three';
import { COLORES } from './config.js';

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
  texSombra ??= lienzo(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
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
export async function cargarRecursos() {
  if (!logo) { const i = new Image(); i.src = 'img/logo.png'; await i.decode(); logo = i; }
  if (modelo) return;
  const b = await (await fetch('modelos/marta.bin')).arrayBuffer(), n = new DataView(b).getUint32(0, true), indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  modelo = {};
  for (const [id, { v, t, d }] of Object.entries(indice)) {
    let o = 4 + n + d; const g = new THREE.BufferGeometry(); g.userData.comun = true;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.slice(o, o += v * 12)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.slice(o, o += v * 4)), 4, true));
    const s = new Uint8Array(b.slice(o, o += v * 4)), c = new Float32Array(v * 3), k = new THREE.Color();
    for (let i = 0; i < v; i++) { k.setRGB(s[i * 4] / 255, s[i * 4 + 1] / 255, s[i * 4 + 2] / 255, THREE.SRGBColorSpace); c.set([k.r, k.g, k.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(o, o + t * 6)), 1));
    modelo[id] = g;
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
const RY = 0.32, ELEVADO = 0.83; // radio de la rueda y altura del elevador
function coche(xColumna) {
  const g = new THREE.Group(), gris = '#a4a9ae', m = new Mezcla(), s = new THREE.Shape();
  s.moveTo(-0.8, 0.24).lineTo(-0.85, 0.5).quadraticCurveTo(-0.84, 0.7, -0.62, 0.76).lineTo(0.42, 0.94).lineTo(3.24, 0.99).quadraticCurveTo(3.37, 0.95, 3.38, 0.6).lineTo(3.33, 0.27).lineTo(2.94, 0.22);
  s.absarc(2.55, RY, 0.395, -0.25, Math.PI + 0.25, false); s.lineTo(0.4, 0.2); s.absarc(0, RY, 0.42, -0.28, Math.PI + 0.2, false); s.closePath();
  m.add(new THREE.ExtrudeGeometry(s, { depth: 1.64, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 }), gris, 0, 0, -1.76);
  const v = new THREE.Shape(); v.moveTo(0.4, 0.92).lineTo(1.12, 1.4).lineTo(2.5, 1.43).lineTo(3.2, 0.97).closePath();
  m.add(new THREE.ExtrudeGeometry(v, { depth: 1.36, bevelEnabled: false }), '#25292e', 0, 0, -1.62);
  m.add(caja(1.5, 0.06, 1.4), gris, 1.82, 1.445, -0.94);
  const p = (x1, y1, x2, y2, z) => { const l = Math.hypot(x2 - x1, y2 - y1); m.add(caja(l, 0.07, 0.05), gris, (x1 + x2) / 2, (y1 + y2) / 2, z, 0, 0, Math.atan2(y2 - y1, x2 - x1)); };
  for (const z of [-0.255, -1.625]) { p(0.4, 0.94, 1.12, 1.42, z); p(2.5, 1.44, 3.18, 1, z); p(1.8, 0.98, 1.8, 1.43, z); }
  const lado = -0.085;
  for (const x of [0.72, 1.8, 2.3]) m.add(caja(0.012, 0.6, 0.01), '#70757a', x, 0.64, lado);
  for (const x of [1.6, 2.15]) m.add(caja(0.16, 0.03, 0.03), '#8b9095', x, 0.83, lado);
  m.add(caja(0.12, 0.13, 0.2), gris, 0.82, 1.02, 0.0).add(caja(1.66, 0.05, 0.02), '#5b6066', 1.28, 0.29, -0.09);
  m.add(caja(0.05, 0.13, 0.36), '#f4f6f8', -0.78, 0.63, -0.3).add(caja(0.05, 0.13, 0.36), '#f4f6f8', -0.78, 0.63, -1.58).add(caja(0.03, 0.16, 0.8), '#2a2d31', -0.86, 0.45, -0.94).add(caja(0.04, 0.16, 0.25), '#a8322c', 3.36, 0.78, -0.28);
  // Interior del paso de rueda, amortiguador y ruedas de decorado
  m.add(caja(0.86, 0.6, 1.1), '#1b1c1f', 0, 0.52, -1.0).add(cil(0.035, 0.45, 10), '#54595f', 0.02, 0.62, -0.36).add(cilZ(0.03, 0.4), '#3a3d41', 0, RY, -0.38);
  for (const [x, z] of [[2.55, -0.2], [2.55, -1.66], [0, -1.66]]) m.add(cilZ(RY, 0.2, 24), '#202124', x, RY, z).add(cilZ(0.21, 0.21, 16), '#8b9095', x, RY, z);
  const chasis = m.malla(); g.add(chasis);
  // Brazos del elevador, suben con el coche
  const b = new Mezcla();
  for (const z of [0.12, -2.0]) b.add(caja(0.3, 0.3, 0.2), C.negro, xColumna, 0.16, z).add(caja(1.1, 0.1, 0.12), C.negro, xColumna - 0.45, 0.12, z < -1 ? -1.8 : -0.12).add(caja(1.1, 0.1, 0.12), C.negro, xColumna + 0.55, 0.12, z < -1 ? -1.8 : -0.12);
  g.add(b.malla());
  return { grupo: g, chasis };
}

// ---------- Rueda, freno ----------
function rueda() {
  const g = new THREE.Group(), R = RY, A = 0.1025;
  const banda = lienzo(256, 128, (x) => { // v=0 cara interior (gastada), v=1 cara exterior
    x.fillStyle = '#2b2c2f'; x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#0a0a0b';
    for (const y of [18, 44, 70]) x.fillRect(0, y, 256, 7);
    for (let i = 0; i < 8; i++) { x.save(); x.translate(i * 32, 0); x.transform(1, 0, 0.35, 1, 0, 0); x.fillRect(0, 0, 5, 16); x.fillRect(10, 27, 4, 15); x.fillRect(4, 53, 4, 15); x.restore(); }
    const d = x.createLinearGradient(0, 80, 0, 128); d.addColorStop(0, '#3a3b3e'); d.addColorStop(0.35, '#5c5d60'); d.addColorStop(1, '#6b6c6f');
    x.fillStyle = d; x.fillRect(0, 82, 256, 46); // zona gastada, casi lisa
    x.fillStyle = '#4c4d50'; x.fillRect(0, 98, 256, 3); for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 6, 84, 2, 40);
  });
  banda.wrapS = THREE.RepeatWrapping; banda.repeat.x = 9;
  const pisada = new THREE.Mesh(cilZ(R, A * 1.8, 48, R, true), lambert('#ffffff', { map: banda }));
  const perfil = [[0.205, -A], [0.25, -A], [R - 0.02, -A + 0.002], [R, -A * 0.9]].map(([r, y]) => new THREE.Vector2(r, y));
  const flanco = new THREE.LatheGeometry(perfil, 40).rotateX(Math.PI / 2);
  const m = new Mezcla();
  m.add(flanco, '#1d1e20', 0, 0, 0, Math.PI).add(flanco, '#1d1e20');
  m.add(cilZ(0.207, A * 1.95, 32, 0.207, true), '#878c92').add(new THREE.TorusGeometry(0.2, 0.01, 6, 32), '#d5d8db', 0, 0, 0.09);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; m.add(caja(0.16, 0.042, 0.022), '#c6cacf', Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.076, 0, 0, a); }
  m.add(cilZ(0.078, 0.03, 20), '#b4b9be', 0, 0, 0.072).add(cilZ(0.026, 0.012, 16), C.negro, 0, 0, 0.092);
  const resto = m.malla({ side: THREE.DoubleSide });
  g.add(pisada, resto);
  // Tres puntos de medida en el borde delantero (-x), de fuera a dentro
  const puntos = [['exterior', 0.068], ['centro', 0], ['interior', -0.068]].map(([id, z]) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0025, 6, 20).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.interfaz }));
    o.position.set(-R - 0.002, 0, z); o.userData = { id }; g.add(o); return o;
  });
  const tuercas = [], mat = lambert('#6f757b');
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.93, t = new THREE.Mesh(cilZ(0.011, 0.03, 6), mat); t.position.set(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.094); g.add(t); tuercas.push(t); }
  return { grupo: g, pisada, resto, puntos, tuercas };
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
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0018, 6, 20).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.interfaz })); anillo.position.copy(punto.position).x += 0.004;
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

export function guante(derecha) {
  const m = new Mezcla(), s = derecha ? 1 : -1;
  m.add(caja(0.075, 0.03, 0.09), C.negro, 0, -0.01, 0.045).add(caja(0.07, 0.034, 0.03), C.amarillo, 0, -0.01, 0.1).add(cilZ(0.034, 0.05, 12), '#2f3236', 0, -0.01, 0.135);
  for (let i = 0; i < 4; i++) m.add(new THREE.CapsuleGeometry(0.0095, 0.035, 2, 8), C.negro, (-0.029 + i * 0.0193) * s, -0.02, -0.008, 1.1).add(new THREE.CapsuleGeometry(0.009, 0.022, 2, 8), C.negro, (-0.029 + i * 0.0193) * s, -0.045, 0.008, -0.5);
  m.add(new THREE.CapsuleGeometry(0.011, 0.04, 2, 8), C.negro, -0.045 * s, -0.012, 0.02, 1.2, 0, 0.4 * s);
  return m.malla();
}

// ---------- Montaje ----------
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
  const sc = sombra(4.8, 2.6); sc.position.set(1.25, 0.004, -0.95); g.add(sc);

  // Dentro de la zona: carro a la derecha y soporte atrás a la izquierda, siempre al alcance
  const car = new THREE.Group(); car.position.set(THREE.MathUtils.clamp(w / 2 - 0.3, 0.44, 0.95), 0, 0.42); car.rotation.y = -0.25; car.add(carro(), sombra(0.9, 0.7)); g.add(car);
  const so = new THREE.Group(); so.position.set(-THREE.MathUtils.clamp(w / 2 - 0.32, 0.42, 0.9), 0, THREE.MathUtils.clamp(d - 0.32, 0.85, 1.4)); so.rotation.y = Math.PI - 0.5; so.add(soporte(), sombra(0.9, 0.7)); g.add(so);
  const hueco = new THREE.Object3D(); hueco.position.set(0, 0.36 + RY + 0.02, 0); so.add(hueco);

  const cosas = {}, casas = { medidor: [-0.17, 0.905, -0.06, 0.3], pistola: [0.0, 0.98, -0.02, 0.2], galga: [0.16, 0.9, -0.06, -0.3] };
  for (const h of herramientas()) cosas[h.id] = h;
  ['verde', 'ambar', 'rojo'].forEach((id, i) => { cosas[id] = etiqueta(id); casas[id] = [-0.12 + i * 0.12, 0.905, 0.135, 0]; });
  for (const [id, [x, y, z, ry]] of Object.entries(casas)) {
    const o = cosas[id]; o.casa = new THREE.Object3D(); o.casa.position.set(x, y, z);
    o.casa.rotation.set(o.tipo ? -0.6 : id === 'pistola' ? 0 : 0, ry, 0);
    car.add(o.casa); o.casa.add(o.grupo);
  }

  const m = marta(); m.position.set(3.7, 0, 1.55); m.rotation.y = -Math.PI / 2 - 0.25; g.add(m);

  return { grupo: g, sala, coche: c, columnas: xc, buje, rueda: r, freno: f, carro: car, soporte: so, hueco, cosas, marta: m, ELEVADO };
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
