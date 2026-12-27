// Escena 0: marcar la zona. Tres caminos, según lo que permitan las gafas:
//  - límite de seguridad de las gafas (se dibuja viendo la habitación) + elegir el lado del coche
//  - viendo la habitación: dibujar el contorno en el suelo, como el guardián de las gafas
//  - sin verla: la zona se coloca delante del jugador, que solo la confirma
//  - marcar suelo y tres puntos a mano (con B)
import * as THREE from 'three';
import { COLORES } from './config.js';

const V = THREE.Vector3;
const linea = new THREE.MeshBasicMaterial({ color: COLORES.amarillo });
const PASOS_MANO = [
  'Apoya el mando en el suelo y pulsa el gatillo.',
  'Marca la primera esquina del lado donde quieres el coche.',
  'Marca la segunda esquina del lado del coche.',
  'Marca hasta dónde puedes moverte.',
];
const DIBUJAR = 'Mantén el gatillo y dibuja en el suelo el contorno de tu espacio libre. Suelta al cerrarlo.';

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
function pared(puntos, y, alto, material) { // una sola malla que sigue los puntos
  const pos = [], uv = []; let l = 0;
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1], b = puntos[i], m = l + a.distanceTo(b), h = y + alto;
    pos.push(a.x, y, a.z, b.x, y, b.z, b.x, h, b.z, a.x, y, a.z, b.x, h, b.z, a.x, h, a.z);
    uv.push(l * 4, 0, m * 4, 0, m * 4, alto * 4, l * 4, 0, m * 4, alto * 4, l * 4, alto * 4); l = m;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(g, material);
}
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
    Object.assign(this, { decir, alConfirmar, grupo: new THREE.Group(), activa: false, suelo: 0, dibujo: false, sueloHecho: false });
    this.trazo = new THREE.Group(); this.marcas = new THREE.Group();
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.05, 24).rotateX(-Math.PI / 2), linea);
    this.limite = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#8a8f96' }));
    this.grupo.add(this.trazo, this.marcas, this.cursor, this.limite);
    escena.add(this.grupo);
  }

  empezar(aviso = '') {
    this.activa = true; this.grupo.visible = true; this.poli = null; this.esquinas = null; this.suelo = 0; this.sueloHecho = false; this.limite.visible = false;
    if (this.dibujo) this.aMano(aviso); else this.colocar(aviso);
  }
  // Sin ver la habitación: el cuadrado sigue a la cabeza y el gatillo lo fija.
  colocar(aviso = '') {
    this.fase = 'colocar'; this.puntos = []; this.linea = null; this.r = null; this.limpiar(); this.marcas.clear(); this.aviso = aviso;
    this.lado = Number(localStorage.getItem('rodi.lado')) || 1.8; this.rotularLado();
  }
  rotularLado() {
    this.decir((this.aviso ? this.aviso + '\n\n' : '') + `Ponte en el centro de tu espacio libre y mira hacia donde quieres el coche.\n\nGatillo: colocar aquí el taller\nPalanca: tamaño (${f(this.lado)} m)\nB: marcar a mano`);
  }
  tamano(d) {
    if (this.fase !== 'colocar') return;
    this.fino = Math.min(3, Math.max(1.2, (this.fino ?? this.lado) + d)); const n = Math.round(this.fino * 10) / 10;
    if (n !== this.lado) { this.lado = n; localStorage.setItem('rodi.lado', n); this.r = null; this.rotularLado(); }
  }

  aMano(aviso = '') {
    this.fase = 0; this.puntos = []; this.linea = null; this.limpiar(); this.marcas.clear();
    if (this.dibujo) { this.poli = this.esquinas = null; this.limite.visible = false; if (this.sueloHecho) { this.fase = 'dibujar'; return this.decir((aviso ? aviso + '\n\n' : '') + DIBUJAR); } }
    this.decir((aviso ? aviso + '\n\n' : '') + PASOS_MANO[0]);
  }
  limpiar() { for (const m of this.trazo.children) m.geometry.dispose(); this.trazo.clear(); }
  soltar() { // fin del contorno dibujado
    if (this.fase !== 'dibujar' || !this.linea) return;
    const l = this.linea; this.linea = null;
    if (l.length < 6 || !this.conLimite(l)) this.aMano('Ese contorno es muy pequeño: hace falta al menos 1 × 1 metro libre.');
  }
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
    this.fase = 'lado'; this.lado = -1; this.limpiar(); this.pintar(this.esquinas); this.marcas.clear();
    this.decir('Esta es tu zona.\n\nApunta al suelo, al lado donde quieres el coche, y pulsa el gatillo.\n\nB: ' + (this.dibujo ? 'dibujarla otra vez' : 'marcarla a mano'));
  }

  rect(p3) {
    const [a, b] = this.puntos, u = b.clone().sub(a), ancho = u.length(); u.normalize();
    const n = new V(-u.z, 0, u.x);
    let fondo = p3.clone().sub(a).dot(n);
    if (fondo < 0) { n.negate(); fondo = -fondo; }
    return { a, u, n, ancho, fondo };
  }
  pintar(e, destacado = -1) {
    this.limpiar();
    if (e.length === 4) {
      const g = new THREE.BufferGeometry().setFromPoints([0, 1, 2, 0, 2, 3].map((i) => e[i].clone().setY(this.suelo + 0.004)));
      this.trazo.add(new THREE.Mesh(g, suelto));
    }
    e.forEach((p, i) => {
      const s = e[(i + 1) % e.length], l = p.distanceTo(s);
      if (l < 0.01) return;
      const g = i === destacado ? 0.12 : 0.03, m = new THREE.Mesh(new THREE.BoxGeometry(g, 0.006, l), linea);
      m.position.copy(p).lerp(s, 0.5); m.position.y = this.suelo + 0.006; m.lookAt(s.x, this.suelo + 0.006, s.z);
      this.trazo.add(m, pared([p, s], this.suelo, 2, i === destacado ? paredes.coche : paredes.resto));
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
    } else if (this.fase === 'dibujar') {
      const l = this.linea; if (!l || (l.length && l[l.length - 1].distanceTo(p) < 0.05)) return;
      l.push(p); this.limpiar(); if (l.length > 1) this.trazo.add(pared(l, this.suelo, 0.6, paredes.resto));
    } else if (this.fase === 2) this.pintar([this.puntos[0], p].concat(p.clone()));
    else if (this.fase === 3) this.pintar(this.esquinasDe(this.rect(p)), 0);
  }

  gatillo(mano) {
    if (this.fase === 'colocar') { if (!this.r) return; this.activa = false; this.grupo.visible = false; return this.alConfirmar(this.r, this.suelo); }
    if (this.fase === 'lado') {
      if (this.lado < 0) return;
      const e = this.esquinas, i = this.lado, a = e[i].clone(), b = e[(i + 1) % 4], c = e[(i + 2) % 4];
      this.r = { a, u: b.clone().sub(a).normalize(), n: c.clone().sub(b).normalize(), ancho: a.distanceTo(b), fondo: b.distanceTo(c) };
      return this.comprobar();
    }
    if (this.fase === 'confirmar') { this.activa = false; this.grupo.visible = false; return this.alConfirmar(this.r, this.suelo); }
    if (this.fase === 0) { this.suelo = mano.posicion.y - 0.03; this.sueloHecho = true; if (this.dibujo) return this.aMano(); this.fase = 1; return this.decir(PASOS_MANO[1]); }
    if (this.fase === 'dibujar') { this.linea = []; return; }
    const p = this.enSuelo(mano); if (!p) return;
    if (this.fase === 2 && p.distanceTo(this.puntos[0]) < 0.8) return this.decir('Deja al menos 80 cm entre las dos esquinas.\n\n' + PASOS_MANO[2]);
    if (this.fase === 3) {
      const r = this.rect(p);
      if (r.fondo < 0.8) return this.decir('Hacen falta al menos 80 cm de fondo.\n\n' + PASOS_MANO[3]);
      this.r = r; return this.comprobar();
    }
    this.puntos.push(p);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03), linea); b.position.copy(p); this.marcas.add(b);
    this.decir(PASOS_MANO[++this.fase]);
  }
  comprobar() {
    const { r } = this, corto = Math.min(r.ancho, r.fondo) + 0.001;
    this.fase = 'confirmar'; this.pintar(this.esquinasDe(r), 0);
    r.tipo = corto < 1.5 ? 'estático' : corto <= 2.001 ? 'compacta' : 'normal';
    const fuera = this.poli && !this.esquinasDe(r).every((e) => dentroDe(this.poli, e.clone().lerp(r.a.clone().addScaledVector(r.u, r.ancho / 2).addScaledVector(r.n, r.fondo / 2), 0.08)));
    this.decir((fuera ? 'CUIDADO: se sale del límite de seguridad de tus gafas.\n\n' : '')
      + `Zona de ${f(r.ancho)} × ${f(r.fondo)} m.\n` + (r.tipo === 'estático' ? 'Es pequeña: usaremos el modo estático, con todo al alcance de la mano.' : `Distribución ${r.tipo}.`)
      + '\n\nGatillo: Confirmar\nB: Repetir');
  }
  repetir() {
    if (this.fase === 'confirmar' && this.esquinas && !this.puntos.length) return this.elegirLado();
    this.aMano();
  }
}
