// El mando de las Quest 2, dibujado en su sitio real mientras se marca la zona: así se reconoce lo que se tiene en la mano. En el taller lo sustituyen los guantes.
// Medidas en metros, con el origen donde se agarra: el mango va hacia +z y la cabeza, con el aro, hacia -z.
import * as THREE from 'three';
import { COLORES as C } from './config.js';

const CUERPO = '#e4e6e9', ARO = '#d3d6da', PLACA = '#c3c7cc', OSCURO = '#3a3e44';
function unir(piezas) { // una sola malla con el color en cada punto: un dibujo por mando
  const g = piezas.map(([geo, color]) => { const n = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), k = n.attributes.position.count, a = new Float32Array(k * 3); for (let i = 0; i < k; i++) a.set([c.r, c.g, c.b], i * 3); return { n, a, k }; });
  const total = g.reduce((s, x) => s + x.k, 0), pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3); let i = 0;
  for (const { n, a, k } of g) { pos.set(n.attributes.position.array, i); nor.set(n.attributes.normal.array, i); col.set(a, i); i += k * 3; n.dispose(); }
  const r = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) r.setAttribute(k, new THREE.BufferAttribute(v, 3)); return r;
}
let comun = null;
function piezas() {
  const cabeza = new THREE.Matrix4().makeRotationX(0.5).setPosition(0, 0.012, -0.028), enCabeza = (g) => g.applyMatrix4(cabeza); // la placa de los botones mira hacia la persona
  const mango = new THREE.LatheGeometry([[0, 0], [0.009, 0.0008], [0.0145, 0.005], [0.0165, 0.013], [0.0168, 0.03], [0.0158, 0.055], [0.0165, 0.08], [0.0182, 0.094], [0.0178, 0.103], [0.013, 0.111], [0, 0.115]].map((p) => new THREE.Vector2(...p)), 28).rotateX(-Math.PI / 2).scale(0.96, 1.12, 1).translate(0, 0, 0.078);
  const disco = (r, h, x, y, z, n = 24) => enCabeza(new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z));
  return { cuerpo: unir([
    [mango, CUERPO], [enCabeza(new THREE.SphereGeometry(1, 28, 18).scale(0.0255, 0.0175, 0.029)), CUERPO], [enCabeza(new THREE.CylinderGeometry(0.021, 0.024, 0.005, 32).translate(0, 0.0145, 0)), PLACA],
    [enCabeza(new THREE.TorusGeometry(0.045, 0.0058, 12, 56).rotateX(Math.PI / 2).scale(1, 1.75, 1.04).translate(0, 0.021, -0.024)), ARO],
    [disco(0.0092, 0.003, -0.0075, 0.018, -0.004), OSCURO], [disco(0.0035, 0.008, -0.0075, 0.021, -0.004, 12), OSCURO], [disco(0.0078, 0.0035, -0.0075, 0.0265, -0.004), OSCURO],
    [disco(0.0046, 0.004, 0.0095, 0.0185, 0.0035, 18), OSCURO], [disco(0.0046, 0.004, 0.0105, 0.0185, -0.0085, 18), OSCURO], [disco(0.0028, 0.003, 0.001, 0.018, 0.0125, 14), OSCURO],
    [new THREE.CapsuleGeometry(0.0062, 0.016, 6, 14).rotateX(Math.PI / 2).translate(-0.0125, -0.007, 0.014), PLACA],
  ]), gatillo: new THREE.CapsuleGeometry(0.0092, 0.014, 8, 18).rotateX(0.35).translate(0, -0.006, -0.002) };
}
export function mando(derecha) {
  comun ??= { ...piezas(), mat: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: '#3c3c3c' }), amarillo: new THREE.MeshPhongMaterial({ color: C.amarillo, emissive: C.amarillo, emissiveIntensity: 0.25, shininess: 45, specular: '#3c3c3c' }) };
  const g = new THREE.Group(), gatillo = new THREE.Mesh(comun.gatillo, comun.amarillo); g.scale.x = derecha ? 1 : -1; gatillo.position.set(0, 0.003, -0.044); g.add(new THREE.Mesh(comun.cuerpo, comun.mat), gatillo);
  g.userData.apretar = (k) => { gatillo.position.z = -0.044 + 0.006 * k; gatillo.rotation.x = 0.25 * k; }; // el gatillo se hunde al apretarlo
  return g;
}
