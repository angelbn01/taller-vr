// Escena 0: preparar el sitio con el gatillo, viendo la habitación si las gafas lo permiten:
//  1. el mando apoyado en el suelo da la altura
//  2. dos esquinas del lado del coche y un punto detrás: la zona queda marcada
import * as THREE from 'three';
import { COLORES } from './config.js';

const V = THREE.Vector3;
const linea = new THREE.MeshBasicMaterial({ color: COLORES.amarillo });
const DE = 5, HOLA = { paso: 1, de: DE, titulo: 'Este es tu botón', texto: 'Es el gatillo. Está bajo tu dedo índice y sirve para todo.\nApriétalo para empezar.', dibujo: 'gatillo', voz: 'z_hola' };
const SUELO = { paso: 2, de: DE, titulo: 'Toca el suelo', texto: 'Agáchate, apoya el mando en el suelo y aprieta el gatillo.', dibujo: 'suelo', voz: 'z_suelo' };
const PUNTOS = [
  { paso: 3, de: DE, titulo: 'Marca una esquina', texto: 'Apunta al suelo, en el lado donde quieres el coche, y aprieta el gatillo.', dibujo: 'punto1', voz: 'z_p1', alto: -0.2 },
  { paso: 4, de: DE, titulo: 'Ahora la otra', texto: 'Marca la otra esquina de ese mismo lado.', dibujo: 'punto2', voz: 'z_p2', alto: -0.2 },
  { paso: 5, de: DE, titulo: 'Y detrás de ti', texto: 'Marca hasta dónde puedes moverte sin chocar con nada.', dibujo: 'punto3', voz: 'z_p3', alto: -0.2 },
];
const MIN = 1, MAX = 4; // metros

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

export class Zona {
  constructor(escena, decir, alConfirmar) {
    Object.assign(this, { decir, alConfirmar, grupo: new THREE.Group(), activa: false, suelo: 0, puntos: [], mira: null });
    const cubo = new THREE.BoxGeometry(1, 1, 1);
    this.lados = [0, 1, 2, 3].map(() => { const l = { cinta: new THREE.Mesh(cubo, linea), pared: new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paredes.resto) }; this.grupo.add(l.cinta, l.pared); return l; });
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); this.piso = new THREE.Mesh(gp, suelto); this.piso.frustumCulled = false; this.grupo.add(this.piso);
    this.bolas = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), linea); this.grupo.add(b); return b; });
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.06, 28).rotateX(-Math.PI / 2), linea); this.grupo.add(this.cursor);
    escena.add(this.grupo);
  }

  empezar(saludo) { this.activa = this.grupo.visible = true; this.fase = saludo ? 'hola' : 'suelo'; this.suelo = this.alto = 0; this.puntos = []; this.mira = null; this.limpiar(); for (const b of [...this.bolas, this.cursor]) b.visible = false; this.decir(saludo ? HOLA : SUELO); }
  pedir(aviso = '') { this.fase = `punto ${this.puntos.length + 1}`; this.decir({ ...PUNTOS[this.puntos.length], aviso }); }
  mover(dy, punto) { this.suelo += dy; this.alto = 0; this.puntos.forEach((p, i) => { punto(p); this.bolas[i].position.copy(p); }); } // las gafas han cambiado su origen: lo marcado sigue donde estaba

  limpiar() { for (const l of this.lados) l.cinta.visible = l.pared.visible = false; this.piso.visible = false; }
  // Todo se dibuja con cuatro paredes y un suelo ya creados: mover la zona no gasta memoria.
  pintar(e) { // dos puntos: solo el lado del coche; cuatro: la zona entera
    this.limpiar();
    if (e.length === 4) { const q = this.piso.geometry.attributes.position; [0, 1, 2, 0, 2, 3].forEach((k, i) => q.setXYZ(i, e[k].x, this.suelo + 0.004, e[k].z)); q.needsUpdate = true; this.piso.visible = true; }
    e.forEach((p, i) => {
      const s = e[(i + 1) % e.length], l = p.distanceTo(s), { cinta, pared } = this.lados[i]; if (l < 0.01 || (e.length === 2 && i)) return;
      cinta.scale.set(i ? 0.03 : 0.12, 0.006, l); cinta.position.set((p.x + s.x) / 2, this.suelo + 0.006, (p.z + s.z) / 2); cinta.lookAt(s.x, this.suelo + 0.006, s.z);
      pared.scale.set(l, 2, 1); pared.position.set((p.x + s.x) / 2, this.suelo + 1, (p.z + s.z) / 2); pared.rotation.y = -Math.atan2(s.z - p.z, s.x - p.x);
      pared.material = i ? paredes.resto : paredes.coche;
      const uv = pared.geometry.attributes.uv; [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], k) => uv.setXY(k, u * l * 4, v * 8)); uv.needsUpdate = true;
      cinta.visible = pared.visible = true;
    });
  }
  rect(p3) {
    const [a, b] = this.puntos, u = b.clone().sub(a), ancho = u.length(); u.normalize(); const n = new V(-u.z, 0, u.x);
    let fondo = p3.clone().sub(a).dot(n); if (fondo < 0) { n.negate(); fondo = -fondo; }
    return { a: a.clone(), u, n, ancho, fondo };
  }
  esquinas(r) { const b = r.a.clone().addScaledVector(r.u, r.ancho); return [r.a, b, b.clone().addScaledVector(r.n, r.fondo), r.a.clone().addScaledVector(r.n, r.fondo)]; }
  enSuelo(mano) { // lo que toca el mando o, si está en alto, donde apunta
    const p = mano.posicion, d = mano.direccion; if (p.y - this.suelo < 0.15) return new V(p.x, this.suelo, p.z);
    if (d.y > -0.05) return null; const t = (this.suelo - p.y) / d.y; return t > 7 ? null : p.clone().addScaledVector(d, t).setY(this.suelo);
  }

  cada(cabeza, mano) {
    if (cabeza) this.alto = Math.max(this.alto, cabeza.y); // altura de pie, antes de agacharse
    const p = this.mira = mano && this.fase.startsWith('punto') ? this.enSuelo(mano) : null; this.cursor.visible = !!p; if (!p) return;
    this.cursor.position.copy(p).y += 0.012;
    if (this.puntos.length === 1) this.pintar([this.puntos[0], p]); else if (this.puntos.length === 2) this.pintar(this.esquinas(this.rect(p)));
  }
  gatillo(mano) {
    if (this.fase === 'hola') { this.fase = 'suelo'; return this.decir(SUELO); } // ya sabe usar el gatillo
    if (this.fase === 'suelo') {
      if (this.alto && this.alto - mano.posicion.y < 1) return this.decir({ ...SUELO, aviso: 'El mando está demasiado alto.' }); // gatillo apretado sin querer
      this.suelo = mano.posicion.y - 0.03; return this.pedir('¡Bien! Ya puedes levantarte.');
    }
    const p = this.enSuelo(mano); if (!p) return this.pedir('Apunta al suelo.');
    if (this.puntos.length < 2) {
      if (this.puntos.length && p.distanceTo(this.puntos[0]) < MIN) return this.pedir('Muy cerca: deja al menos un metro.');
      const b = this.bolas[this.puntos.length]; b.position.copy(p); b.visible = true; this.puntos.push(p); return this.pedir();
    }
    const r = this.rect(p); if (r.fondo < MIN) return this.pedir('Muy cerca: hace falta al menos un metro.');
    if (r.ancho > MAX) { r.a.addScaledVector(r.u, (r.ancho - MAX) / 2); r.ancho = MAX; } r.fondo = Math.min(r.fondo, MAX); r.a.y = 0; // el taller mide lo que mide: la zona se queda en el centro de lo marcado
    const corto = Math.min(r.ancho, r.fondo); r.tipo = corto < 1.5 ? 'estático' : corto <= 2 ? 'compacta' : 'normal';
    this.activa = this.grupo.visible = false; this.alConfirmar(r, this.suelo);
  }
}
