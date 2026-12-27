// Escena 0: preparar el sitio, siempre dentro de la realidad virtual y con dos toques de gatillo:
//  1. el mando apoyado en el suelo da la altura
//  2. de pie en el centro del espacio libre, el cuadrado sigue a la cabeza y el gatillo lo fija
import * as THREE from 'three';
import { COLORES } from './config.js';

const V = THREE.Vector3;
const linea = new THREE.MeshBasicMaterial({ color: COLORES.amarillo });
const SUELO = 'Paso 1 de 2: el suelo\nAgáchate, apoya el mando en el suelo con los botones hacia arriba y aprieta el gatillo (dedo índice).';

// Pared de rejilla semitransparente, como la del guardián
let rejilla;
function materialPared(color) {
  if (!rejilla) {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), x = c.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(0, 0, 64, 3); x.fillRect(0, 0, 3, 64);
    rejilla = new THREE.CanvasTexture(c); rejilla.wrapS = rejilla.wrapT = THREE.RepeatWrapping; rejilla.anisotropy = 4;
  }
  return new THREE.MeshBasicMaterial({ map: rejilla, color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
}
const paredes = { coche: materialPared(COLORES.amarillo), resto: materialPared('#7fd4ff') };
const suelto = new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
const f = (x) => x.toFixed(1).replace('.', ',');

export class Zona {
  constructor(escena, decir, alConfirmar) {
    Object.assign(this, { decir, alConfirmar, grupo: new THREE.Group(), activa: false, suelo: 0 });
    const cubo = new THREE.BoxGeometry(1, 1, 1);
    this.lados = [0, 1, 2, 3].map(() => { const l = { cinta: new THREE.Mesh(cubo, linea), pared: new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paredes.resto) }; this.grupo.add(l.cinta, l.pared); return l; });
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); this.piso = new THREE.Mesh(gp, suelto); this.piso.frustumCulled = false; this.grupo.add(this.piso);
    escena.add(this.grupo);
  }

  empezar() { this.activa = this.grupo.visible = true; this.fase = 'suelo'; this.suelo = this.alto = this.ahora = 0; this.r = null; this.avisado = false; this.limpiar(); this.decir(SUELO); }
  rotular(aviso = '') {
    this.decir(aviso + `Paso 2 de 2: el sitio\nPonte de pie en el centro de tu espacio libre y mira hacia donde quieres el coche.\n\nGatillo: colocar aquí el taller\nPalanca: cambiar el tamaño (${f(this.lado)} m)`);
  }
  tamano(d) {
    if (this.fase !== 'colocar') return;
    this.fino = Math.min(3, Math.max(1.2, (this.fino ?? this.lado) + d)); const n = Math.round(this.fino * 10) / 10;
    if (n !== this.lado) { this.lado = n; this.r = null; this.rotular(); }
  }
  mover(dy) { this.suelo += dy; this.alto = 0; this.r = null; } // las gafas han cambiado su origen: el cuadrado se vuelve a poner solo

  limpiar() { for (const l of this.lados) l.cinta.visible = l.pared.visible = false; this.piso.visible = false; }
  // Todo se dibuja con cuatro paredes y un suelo ya creados: mover la zona no gasta memoria.
  pintar() {
    const { r } = this, b = r.a.clone().addScaledVector(r.u, r.ancho), e = [r.a, b, b.clone().addScaledVector(r.n, r.fondo), r.a.clone().addScaledVector(r.n, r.fondo)];
    const q = this.piso.geometry.attributes.position; [0, 1, 2, 0, 2, 3].forEach((k, i) => q.setXYZ(i, e[k].x, this.suelo + 0.004, e[k].z)); q.needsUpdate = true; this.piso.visible = true;
    e.forEach((p, i) => {
      const s = e[(i + 1) % 4], l = p.distanceTo(s), { cinta, pared } = this.lados[i];
      cinta.scale.set(i ? 0.03 : 0.12, 0.006, l); cinta.position.set((p.x + s.x) / 2, this.suelo + 0.006, (p.z + s.z) / 2); cinta.lookAt(s.x, this.suelo + 0.006, s.z);
      pared.scale.set(l, 2, 1); pared.position.set((p.x + s.x) / 2, this.suelo + 1, (p.z + s.z) / 2); pared.rotation.y = -Math.atan2(s.z - p.z, s.x - p.x);
      pared.material = i ? paredes.resto : paredes.coche;
      const uv = pared.geometry.attributes.uv; [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], k) => uv.setXY(k, u * l * 4, v * 8)); uv.needsUpdate = true;
      cinta.visible = pared.visible = true;
    });
  }

  cada(cabeza) {
    if (!cabeza) return;
    this.ahora = cabeza.p.y; this.alto = Math.max(this.alto, this.ahora); // altura de pie, antes de agacharse
    if (this.fase !== 'colocar') return;
    const n = cabeza.d.clone().setY(0); if (n.lengthSq() < 0.05) return; // mirando recto al suelo: se queda como estaba
    n.normalize().negate();
    if (this.r && this.r.n.angleTo(n) < 0.02 && this.centro.distanceTo(cabeza.p) < 0.02) return;
    const L = this.lado, u = new V(n.z, 0, -n.x); this.centro = cabeza.p.clone();
    this.r = { a: cabeza.p.clone().setY(0).addScaledVector(n, -L / 2).addScaledVector(u, -L / 2), u, n, ancho: L, fondo: L, tipo: L < 1.5 ? 'estático' : L <= 2 ? 'compacta' : 'normal' };
    this.pintar();
  }
  gatillo(mano) {
    if (this.fase === 'suelo') {
      if (this.alto && this.alto - mano.posicion.y < 1) return this.decir('El mando está demasiado alto.\n\n' + SUELO); // gatillo apretado sin querer
      this.suelo = mano.posicion.y - 0.03; this.fase = 'colocar'; this.fino = undefined; this.lado = Number(localStorage.getItem('rodi.lado')) || 1.8;
      return this.rotular('Suelo listo.\n\n');
    }
    if (!this.r) return;
    if (this.ahora - this.suelo < 1.1 && !this.avisado) { this.avisado = true; return this.rotular('Primero levántate.\n\n'); } // sigue agachado tras tocar el suelo; solo se avisa una vez, para no bloquear a nadie
    localStorage.setItem('rodi.lado', this.lado); this.activa = this.grupo.visible = false; this.alConfirmar(this.r, this.suelo);
  }
}
