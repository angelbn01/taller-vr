// Escena 0: marcar la zona. Tres caminos, según lo que permitan las gafas:
//  - límite de seguridad de las gafas (se dibuja viendo la habitación) + elegir el lado del coche
//  - viendo la habitación: marcar suelo y tres puntos
//  - sin verla: la zona se coloca delante del jugador, que solo la confirma
//  - marcar suelo y tres puntos a mano (con B)
import * as THREE from 'three';
import { COLORES } from './config.js';

const V = THREE.Vector3;
const linea = new THREE.MeshBasicMaterial({ color: COLORES.amarillo });
const PASOS_MANO = [
  'Primero, el suelo\nAgáchate, apoya el mando en el suelo con los botones hacia arriba y aprieta el gatillo (dedo índice).\n\nNo toques el botón liso de debajo de la palanca: abre el menú de las gafas.',
  'Punto 1 de 3\nApunta al suelo, a una esquina del lado donde quieres el coche, y aprieta el gatillo (dedo índice).',
  'Punto 2 de 3\nMarca la otra esquina de ese mismo lado.',
  'Punto 3 de 3\nMarca detrás de ti, hasta donde puedas moverte sin chocar.',
];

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
const f = (x) => x.toFixed(2).replace('.', ',');

export function dentroDe(poli, p) {
  let d = false;
  poli.forEach((a, i) => {
    const b = poli[(i + 1) % poli.length];
    if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) d = !d;
  });
  return d;
}

// Mayor rectángulo que cabe en el límite, probando giros cada 10°. Devuelve sus cuatro esquinas.
export function mayorRectangulo(poli) {
  const C = 0.1;
  let mejor = null;
  for (let g = 0; g < 90; g += 10) {
    const r = (g * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const q = poli.map((p) => ({ x: p.x * c + p.z * s, z: -p.x * s + p.z * c }));
    const x0 = Math.min(...q.map((p) => p.x)), z0 = Math.min(...q.map((p) => p.z));
    const nx = Math.min(80, Math.floor((Math.max(...q.map((p) => p.x)) - x0) / C + 1e-6)), nz = Math.min(80, Math.floor((Math.max(...q.map((p) => p.z)) - z0) / C + 1e-6));
    const alto = new Array(nx).fill(0);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) alto[i] = dentroDe(q, { x: x0 + (i + 0.5) * C, z: z0 + (j + 0.5) * C }) ? alto[i] + 1 : 0;
      for (let i = 0; i < nx; i++) {
        let h = Infinity;
        for (let k = i; k < nx && alto[k]; k++) {
          h = Math.min(h, alto[k]);
          const an = (k - i + 1) * C, fo = h * C, nota = Math.min(an, fo) * 3 + an * fo;
          if (!mejor || nota > mejor.nota) {
            const X = x0 + i * C, Z = z0 + (j - h + 1) * C;
            mejor = { nota, e: [[X, Z], [X + an, Z], [X + an, Z + fo], [X, Z + fo]].map(([x, z]) => new V(x * c - z * s, 0, x * s + z * c)) };
          }
        }
      }
    }
  }
  return mejor?.e || null;
}

export class Zona {
  constructor(escena, decir, alConfirmar) {
    Object.assign(this, { decir, alConfirmar, grupo: new THREE.Group(), activa: false, suelo: 0, viendo: false });
    this.trazo = new THREE.Group(); this.marcas = new THREE.Group();
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.05, 24).rotateX(-Math.PI / 2), linea);
    this.limite = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#8a8f96' }));
    const cubo = new THREE.BoxGeometry(1, 1, 1);
    this.lados = [0, 1, 2, 3].map(() => { const l = { cinta: new THREE.Mesh(cubo, linea), pared: new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paredes.resto) }; this.trazo.add(l.cinta, l.pared); return l; });
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); this.piso = new THREE.Mesh(gp, suelto); this.piso.frustumCulled = false; this.trazo.add(this.piso);
    this.bolas = [0, 1, 2].map(() => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), linea); b.visible = false; this.marcas.add(b); return b; });
    this.grupo.add(this.trazo, this.marcas, this.cursor, this.limite);
    escena.add(this.grupo);
  }

  empezar(aviso = '') {
    this.activa = true; this.grupo.visible = true; this.poli = null; this.esquinas = null; this.suelo = 0; this.limite.visible = false;
    if (this.viendo) this.aMano(aviso); else this.colocar(aviso);
  }
  // Sin ver la habitación: el cuadrado sigue a la cabeza y el gatillo lo fija.
  colocar(aviso = '') {
    this.fase = 'colocar'; this.puntos = []; this.r = null; this.limpiar(); this.borrarBolas(); this.aviso = aviso;
    this.lado = Number(localStorage.getItem('rodi.lado')) || 1.8; this.rotularLado();
  }
  rotularLado() {
    this.decir((this.aviso ? this.aviso + '\n\n' : '') + `Ponte en el centro de tu espacio libre y mira hacia donde quieres el coche.\n\nGatillo: colocar aquí el taller\nPalanca: tamaño (${f(this.lado)} m)\nB: marcar a mano`);
  }
  tamano(d) {
    if (this.fase !== 'colocar') return;
    this.fino = Math.min(3, Math.max(1.2, (this.fino ?? this.lado) + d)); const n = Math.round(this.fino * 10) / 10;
    if (n !== this.lado) { this.lado = n; this.r = null; this.rotularLado(); }
  }

  mover(punto, dir, dy = 0) {
    this.suelo += dy; this.alto = 0; // las gafas han cambiado su origen: lo marcado sigue donde estaba
    for (const p of this.puntos || []) punto(p); this.bolas.forEach((b, i) => { if (this.puntos?.[i]) b.position.copy(this.puntos[i]); });
    if (this.r && !this.puntos?.includes(this.r.a)) punto(this.r.a); if (this.r) { dir(this.r.u); dir(this.r.n); }
    for (const l of [this.esquinas, this.poli]) for (const p of l || []) punto(p);
    if (this.fase === 'confirmar') this.pintar(this.esquinasDe(this.r), 0);
  }
  aMano(aviso = '') {
    this.fase = 0; this.puntos = []; this.limpiar(); this.borrarBolas();
    this.alto = 0;
    this.decir((aviso ? aviso + '\n\n' : '') + PASOS_MANO[this.fase]);
  }
  borrarBolas() { for (const b of this.bolas) b.visible = false; }
  limpiar() { for (const l of this.lados) l.cinta.visible = l.pared.visible = false; this.piso.visible = false; }
  // Llega cuando las gafas comparten su límite, ya en coordenadas de la escena.
  conLimite(poli) {
    this.poli = poli;
    this.limite.geometry.dispose(); this.limite.geometry = new THREE.BufferGeometry().setFromPoints(poli.map((p) => new V(p.x, this.suelo + 0.008, p.z))); this.limite.visible = true;
    const e = mayorRectangulo(poli);
    if (!e || Math.min(e[0].distanceTo(e[1]), e[1].distanceTo(e[2])) < 1) return false;
    this.esquinas = e; this.elegirLado();
    return true;
  }
  elegirLado() {
    this.fase = 'lado'; this.lado = -1; this.limpiar(); this.pintar(this.esquinas); this.borrarBolas();
    this.decir('Esta es tu zona.\n\nApunta al suelo, al lado donde quieres el coche, y pulsa el gatillo.\n\nB: ' + 'marcarla a mano');
  }

  rect(p3) {
    const [a, b] = this.puntos, u = b.clone().sub(a), ancho = u.length(); u.normalize();
    const n = new V(-u.z, 0, u.x);
    let fondo = p3.clone().sub(a).dot(n);
    if (fondo < 0) { n.negate(); fondo = -fondo; }
    return { a, u, n, ancho, fondo };
  }
  // Todo se dibuja con cuatro paredes y un suelo ya creados: mover la zona no gasta memoria.
  pintar(e, destacado = -1) {
    this.limpiar();
    if (e.length === 4) { const p = this.piso.geometry.attributes.position; [0, 1, 2, 0, 2, 3].forEach((k, i) => p.setXYZ(i, e[k].x, this.suelo + 0.004, e[k].z)); p.needsUpdate = true; this.piso.visible = true; }
    e.forEach((p, i) => {
      const s = e[(i + 1) % e.length], l = p.distanceTo(s), { cinta, pared } = this.lados[i];
      if (l < 0.01 || (e.length === 2 && i)) return;
      cinta.scale.set(i === destacado ? 0.12 : 0.03, 0.006, l); cinta.position.set((p.x + s.x) / 2, this.suelo + 0.006, (p.z + s.z) / 2); cinta.lookAt(s.x, this.suelo + 0.006, s.z);
      pared.scale.set(l, 2, 1); pared.position.set((p.x + s.x) / 2, this.suelo + 1, (p.z + s.z) / 2); pared.rotation.y = -Math.atan2(s.z - p.z, s.x - p.x);
      pared.material = i === destacado ? paredes.coche : paredes.resto;
      const uv = pared.geometry.attributes.uv; [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], k) => uv.setXY(k, u * l * 4, v * 8)); uv.needsUpdate = true;
      cinta.visible = pared.visible = true;
    });
  }
  esquinasDe(r) {
    const b = r.a.clone().addScaledVector(r.u, r.ancho);
    return [r.a.clone(), b, b.clone().addScaledVector(r.n, r.fondo), r.a.clone().addScaledVector(r.n, r.fondo)];
  }
  enSuelo(mano) {
    const p = mano.posicion, d = mano.direccion;
    if (p.y - this.suelo < 0.15) return new V(p.x, this.suelo, p.z);
    if (d.y > -0.05) return null;
    const t = (this.suelo - p.y) / d.y;
    return t > 8 ? null : p.clone().addScaledVector(d, t).setY(this.suelo);
  }

  cada(mano, cabeza) {
    if (cabeza) this.alto = Math.max(this.alto || 0, cabeza.p.y); // altura de pie, antes de agacharse
    if (this.fase === 'colocar') {
      this.cursor.visible = false; if (!cabeza) return;
      const n = cabeza.d.clone().setY(0); if (n.lengthSq() < 0.05) return; // mirando recto al suelo: se queda como estaba
      n.normalize().negate();
      if (this.r && this.r.n.angleTo(n) < 0.02 && this.centro.distanceTo(cabeza.p) < 0.02) return;
      const L = this.lado, u = new V(n.z, 0, -n.x); this.centro = cabeza.p.clone();
      this.r = { a: cabeza.p.clone().setY(0).addScaledVector(n, -L / 2).addScaledVector(u, -L / 2), u, n, ancho: L, fondo: L, tipo: L < 1.5 ? 'estático' : L <= 2 ? 'compacta' : 'normal' };
      return this.pintar(this.esquinasDe(this.r), 0);
    }
    const p = mano && this.fase !== 0 && this.fase !== 'confirmar' ? this.enSuelo(mano) : null;
    this.cursor.visible = !!p;
    if (!p) return;
    this.cursor.position.copy(p).y += 0.012;
    if (this.fase === 'lado') {
      const e = this.esquinas;
      const d = e.map((a, i) => new THREE.Line3(a, e[(i + 1) % 4]).closestPointToPoint(p, true, new V()).distanceTo(p));
      const i = d.indexOf(Math.min(...d));
      if (i !== this.lado) { this.lado = i; this.pintar(e, i); }
    } else if (this.fase === 2) this.pintar([this.puntos[0], p], 0);
    else if (this.fase === 3) this.pintar(this.esquinasDe(this.rect(p)), 0);
  }

  gatillo(mano) {
    if (this.fase === 'colocar') { if (!this.r) return; localStorage.setItem('rodi.lado', this.lado); this.activa = false; this.grupo.visible = false; return this.alConfirmar(this.r, this.suelo); }
    if (this.fase === 'lado') {
      if (this.lado < 0) return;
      const e = this.esquinas, i = this.lado, a = e[i].clone(), b = e[(i + 1) % 4], c = e[(i + 2) % 4];
      this.r = { a, u: b.clone().sub(a).normalize(), n: c.clone().sub(b).normalize(), ancho: a.distanceTo(b), fondo: b.distanceTo(c) };
      return this.comprobar();
    }
    if (this.fase === 'confirmar') { this.activa = false; this.grupo.visible = false; return this.alConfirmar(this.r, this.suelo); }
    if (this.fase === 0 && this.alto && this.alto - mano.posicion.y < 1) return this.decir('El mando está demasiado alto.\n\n' + PASOS_MANO[0]); // gatillo apretado sin querer
    if (this.fase === 0) { this.suelo = mano.posicion.y - 0.03; this.fase = 1; return this.decir(PASOS_MANO[1]); }
    const p = this.enSuelo(mano); if (!p) return;
    if (this.fase === 2 && p.distanceTo(this.puntos[0]) < 0.8) return this.decir('Deja al menos 80 cm entre las dos esquinas.\n\n' + PASOS_MANO[2]);
    if (this.fase === 3) {
      const r = this.rect(p);
      if (r.fondo < 0.8) return this.decir('Hacen falta al menos 80 cm de fondo.\n\n' + PASOS_MANO[3]);
      this.r = r; this.comprobar(); if (this.viendo) { this.activa = false; this.grupo.visible = false; this.alConfirmar(r, this.suelo); } return;
    }
    this.puntos.push(p);
    const b = this.bolas[this.puntos.length - 1]; b.position.copy(p); b.visible = true;
    this.decir(PASOS_MANO[++this.fase]);
  }
  comprobar() {
    const { r } = this, corto = Math.min(r.ancho, r.fondo) + 0.001;
    this.fase = 'confirmar'; this.pintar(this.esquinasDe(r), 0);
    r.tipo = corto < 1.5 ? 'estático' : corto <= 2.001 ? 'compacta' : 'normal';
    const fuera = this.fuera = !!this.poli && !this.esquinasDe(r).every((e) => dentroDe(this.poli, e.clone().lerp(r.a.clone().addScaledVector(r.u, r.ancho / 2).addScaledVector(r.n, r.fondo / 2), 0.08)));
    this.decir((fuera ? 'CUIDADO: se sale del límite de seguridad de tus gafas.\n\n' : '')
      + `Zona de ${f(r.ancho)} × ${f(r.fondo)} m.\n` + (r.tipo === 'estático' ? 'Es pequeña: usaremos el modo estático, con todo al alcance de la mano.' : `Distribución ${r.tipo}.`)
      + '\n\nGatillo: Confirmar\nB: Repetir');
  }
  repetir() {
    if (this.fase === 'confirmar' && this.esquinas && !this.puntos.length) return this.elegirLado();
    this.aMano();
  }
}
