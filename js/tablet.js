// La tablet: lista de pasos fija a la izquierda y, a la derecha, lo que toca. También es la cámara de fotos.
import * as THREE from 'three';
import { COLORES as C } from './config.js';
import { logoEnLinea } from './taller.js';
import { PASOS, ORDEN, TABLA_URGENCIA, TRABAJOS, INSTRUCCIONES, FOTO } from './contenido.js';

const W = 1280, H = 880, ANCHO = 0.36, ALTO = (ANCHO * H) / W, IZQ = 430, DX = 460, DW = W - DX - 24;
const AMBAR = '#e08a00', GRIS = '#6b7076';
const COLOR = { verde: C.verde, ambar: AMBAR, rojo: C.rojo };
const mm = (x) => x.toFixed(1).replace('.', ',') + ' mm';
const V = THREE.Vector3;

export class Tablet {
  constructor() {
    this.grupo = new THREE.Group();
    const marco = new THREE.Mesh(new THREE.BoxGeometry(ANCHO + 0.022, ALTO + 0.022, 0.011), new THREE.MeshLambertMaterial({ color: C.negro })); marco.position.z = -0.0065;
    this.lienzo = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.x = this.lienzo.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.lienzo); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.pantalla = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO, ALTO), new THREE.MeshBasicMaterial({ map: this.tex }));
    // Visor de la cámara, encima del hueco de la derecha
    this.vista = new THREE.WebGLRenderTarget(512, 330, { samples: 0 });
    this.fotos = {};
    const [vx, vy, vw, vh] = [DX, 236, DW, 514];
    this.visor = new THREE.Mesh(new THREE.PlaneGeometry((vw / W) * ANCHO, (vh / H) * ALTO), new THREE.MeshBasicMaterial({ map: this.vista.texture }));
    this.visor.position.set(((vx + vw / 2) / W - 0.5) * ANCHO, (0.5 - (vy + vh / 2) / H) * ALTO, 0.0015);
    this.visor.visible = false;
    this.camara = new THREE.PerspectiveCamera(60, vw / vh, 0.03, 12); this.camara.position.set(0, ALTO / 2 - 0.02, -0.014); // mira hacia -z: el lado contrario a la pantalla
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000' })); lente.position.copy(this.camara.position);
    this.grupo.add(marco, this.pantalla, this.visor, this.camara, lente);
    // Guía de la foto sobre el visor: marco del centro y punto que señala lo que hay que enfocar
    const hw = (vw / W) * ANCHO / 2, hh = (vh / H) * ALTO / 2; this.medio = [hw, hh];
    this.marca = new THREE.MeshBasicMaterial({ color: C.interfaz, depthTest: false, transparent: true });
    this.guia = new THREE.Group(); this.guia.position.copy(this.visor.position).z += 0.001; this.guia.visible = false;
    const lado = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.marca); m.position.set(x, y, 0); m.renderOrder = 5; this.guia.add(m); };
    const [cx, cy, g] = [hw * FOTO.centrado, hh * FOTO.centrado, 0.0022]; lado(cx * 2, g, 0, cy); lado(cx * 2, g, 0, -cy); lado(g, cy * 2, cx, 0); lado(g, cy * 2, -cx, 0);
    this.diana = new THREE.Mesh(new THREE.RingGeometry(0.007, 0.011, 24), this.marca); this.diana.renderOrder = 6; this.guia.add(this.diana);
    this.flecha = new THREE.Mesh(new THREE.CircleGeometry(0.013, 3), this.marca); this.flecha.renderOrder = 6; this.guia.add(this.flecha);
    this.grupo.add(this.guia);
    this.e = { paso: 0, modo: 'orden' }; this.botones = []; this.sobre = null; this.arrastre = null; this.sucia = true;
  }

  poner(cambios) { Object.assign(this.e, cambios); this.sucia = true; }

  // ---------- Dibujo ----------
  texto(t, x, y, { t: tam = 30, p = 600, c = C.negro, f = 'Inter', max = 0, alto = tam * 1.32, a = 'left' } = {}) {
    const g = this.x; g.font = `${p} ${tam}px ${f}`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'alphabetic';
    if (!max) { g.fillText(t, x, y); return y + alto; }
    let l = '';
    for (const pal of t.split(' ')) { if (l && g.measureText(l + pal).width > max) { g.fillText(l.trimEnd(), x, y); y += alto; l = ''; } l += pal + ' '; }
    g.fillText(l.trimEnd(), x, y); return y + alto;
  }
  caja(x, y, w, h, color, r = 10) { const g = this.x; g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  boton(id, t, x, y, w, h = 92) {
    const s = this.sobre === id;
    this.caja(x, y, w, h, s ? C.negro : C.interfaz); this.texto(t, x + w / 2, y + h / 2 + 12, { t: 34, p: 700, c: s ? C.interfaz : C.negro, f: 'Montserrat', a: 'center' });
    this.botones.push({ id, x, y, w, h });
  }

  dibujar() {
    const g = this.x, e = this.e; this.botones = []; this.sucia = false;
    g.fillStyle = C.grisClaro; g.fillRect(0, 0, W, H); g.fillStyle = C.negro; g.fillRect(0, 0, W, 78); g.fillStyle = C.amarillo; g.fillRect(0, 78, W, 6);
    logoEnLinea(g, 26, 24, 31);
    this.texto(e.examen ? 'Modo examen' : 'Revisión', W - 26, 51, { t: 28, c: C.blanco, a: 'right' });
    PASOS.forEach((p, i) => {
      const y = 98 + i * 70, hecho = i < e.paso, actual = i === e.paso;
      this.caja(16, y, IZQ - 16, 62, actual ? C.interfaz : C.blanco, 8);
      g.beginPath(); g.arc(52, y + 31, 21, 0, 7); g.fillStyle = hecho ? C.verde : actual ? C.negro : '#c9cdd1'; g.fill();
      if (hecho) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(42, y + 32); g.lineTo(50, y + 40); g.lineTo(63, y + 23); g.stroke(); }
      else this.texto(String(i + 1), 52, y + 41, { t: 26, p: 700, c: actual ? C.interfaz : C.negro, a: 'center' });
      this.texto(p, 88, y + 41, { t: 29, p: actual ? 700 : 600, c: hecho || actual ? C.negro : GRIS });
    });
    this[`_${e.modo}`]();
    if (e.aviso) {
      const color = { bien: C.verde, mal: C.rojo }[e.aviso.tipo] || C.negro;
      this.caja(DX, 766, DW, 98, color); g.font = '600 29px Inter';
      const dos = g.measureText(e.aviso.t).width > DW - 48;
      this.texto(e.aviso.t, DX + 24, dos ? 806 : 825, { t: 29, c: C.blanco, max: DW - 48, alto: 38 });
    }
    this.tex.needsUpdate = true;
  }
  titulo(t, instr) { this.texto(t, DX, 134, { t: 38, p: 700, f: 'Montserrat' }); return this.texto(instr, DX, 180, { t: 29, p: 400, max: DW, alto: 38 }); }

  _orden() {
    this.texto('Orden de trabajo', DX, 134, { t: 38, p: 700, f: 'Montserrat' });
    this.caja(DX, 160, DW, 420, C.blanco); let y = 216;
    for (const [a, b] of [['Clienta', ORDEN.clienta], ['Vehículo', ORDEN.vehiculo], ['Kilómetros', ORDEN.km], ['Trabajo', ORDEN.motivo]]) { this.texto(a, DX + 28, y, { t: 27, p: 400, c: GRIS }); y = this.texto(b, DX + 200, y, { t: 30, max: DW - 225 }) + 18; }
    this.texto(ORDEN.nota, DX + 28, y + 8, { t: 27, p: 400, max: DW - 56 });
    this.boton('empezar', 'Empezar revisión', DX, 590, DW - 300, 110); this.boton('zona', 'Cambiar zona', DX + DW - 286, 590, 286, 110);
    if (!this.e.aviso) this.texto('Solo necesitas un botón: el gatillo, bajo tu dedo índice. Apunta y apriétalo.', DX, 750, { t: 30, max: DW, alto: 40 });
  }
  _medir() {
    this.titulo('Medir el neumático', INSTRUCCIONES.medir);
    ['exterior', 'centro', 'interior'].forEach((k, i) => {
      const y = 320 + i * 138, v = this.e.medidas?.[k], malo = v && v < 1.6;
      this.caja(DX, y, DW, 122, C.blanco); this.texto(k[0].toUpperCase() + k.slice(1), DX + 28, y + 76, { t: 36 });
      this.texto(v ? mm(v) : '—', DX + DW - 28, y + 80, { t: 52, p: 700, f: 'Montserrat', c: malo ? C.rojo : C.negro, a: 'right' });
    });
  }
  _foto() { this.titulo(this.e.titulo, this.e.instr); this.caja(DX, 236, DW, 514, C.negro, 0); }
  _texto() { this.titulo(this.e.titulo, this.e.instr); if (this.e.grande) this.texto(this.e.grande, DX + DW / 2, 500, { t: 130, p: 800, f: 'Montserrat', a: 'center' }); }
  _urgencia() {
    this.titulo('Valorar la urgencia', INSTRUCCIONES.urgencia);
    const { medidas, pastilla, etiquetas = {} } = this.e, y0 = 330, cw = [226, 186, 186, 198];
    TABLA_URGENCIA.forEach((f, i) => { let x = DX; f.forEach((t, j) => { const tono = [null, C.verde, AMBAR, C.rojo][j]; this.caja(x, y0 + i * 72, cw[j] - 6, 66, i === 0 && tono ? tono : C.blanco, 6); this.texto(t, x + (j ? (cw[j] - 6) / 2 : 16), y0 + i * 72 + 43, { t: 28, c: i === 0 ? C.blanco : C.negro, a: j ? 'center' : 'left' }); x += cw[j]; }); });
    const fila = (n, v, k, y) => { this.caja(DX, y, DW, 82, C.blanco); this.texto(n, DX + 24, y + 52, { t: 30 }); this.texto(mm(v), DX + 470, y + 53, { t: 36, p: 700, f: 'Montserrat' }); if (etiquetas[k]) this.caja(DX + DW - 130, y + 18, 104, 46, COLOR[etiquetas[k]], 6); else this.texto('sin etiqueta', DX + DW - 24, y + 51, { t: 25, p: 400, c: GRIS, a: 'right' }); };
    fila('Neumático (peor punto)', Math.min(...Object.values(medidas)), 'neumatico', 566); fila('Pastilla', pastilla, 'pastilla', 660);
  }
  _presupuesto() {
    this.titulo('Presupuesto', INSTRUCCIONES.presupuesto);
    const dentro = this.e.dentro || [], w = DW / 2 - 12, x2 = DX + DW / 2 + 12;
    this.texto('Trabajos', DX, 290, { t: 28, c: GRIS }); this.texto('Presupuesto', x2, 290, { t: 28, c: GRIS });
    this.x.setLineDash([12, 10]); this.x.lineWidth = 4; this.x.strokeStyle = this.arrastre ? C.interfaz : '#b4b9be'; this.x.strokeRect(x2, 308, w, 330); this.x.setLineDash([]);
    const ficha = (t, x, y, suelta) => { this.caja(x, y, w - (suelta ? 0 : 20), 98, suelta || this.sobre === t.id ? C.interfaz : C.blanco, 8); this.texto(t.nombre, x + 18, y + 42, { t: 27 }); this.texto(`${t.precio} €`, x + 18, y + 80, { t: 29, p: 700, f: 'Montserrat' }); };
    let a = 0, b = 0;
    for (const t of TRABAJOS) {
      const en = dentro.includes(t.id), x = en ? x2 + 10 : DX, y = 318 + (en ? b++ : a++) * 106;
      if (this.arrastre?.id === t.id) continue;
      ficha(t, x, y); this.botones.push({ id: t.id, x, y, w: w - 20, h: 98, arrastra: true });
    }
    const total = TRABAJOS.filter((t) => dentro.includes(t.id)).reduce((s, t) => s + t.precio, 0);
    this.texto(`Total: ${total} €`, x2, 710, { t: 40, p: 800, f: 'Montserrat' });
    this.boton('listo', 'Listo', DX, 656, w - 20, 88);
    if (this.arrastre) ficha(TRABAJOS.find((t) => t.id === this.arrastre.id), this.arrastre.x - w / 2, this.arrastre.y - 49, true);
  }
  _fin() {
    this.texto('Revisión terminada', DX, 134, { t: 38, p: 700, f: 'Montserrat' });
    let y = 196; for (const l of this.e.resumen) { const c = l.ok === undefined ? C.negro : l.ok ? C.verde : C.rojo; this.caja(DX, y - 34, 10, 40, c, 3); y = this.texto(l.t, DX + 28, y, { t: 29, max: DW - 40, alto: 38 }) + 20; }
    this.boton('repetir', 'Repetir con otro caso', DX, 650, DW, 92);
  }

  // ---------- Puntero ----------
  tocar(rayo) { // devuelve el punto de impacto y actualiza lo señalado
    const h = rayo.intersectObject(this.pantalla)[0];
    const p = h && { x: h.uv.x * W, y: (1 - h.uv.y) * H };
    const b = p && this.botones.find((k) => p.x > k.x && p.x < k.x + k.w && p.y > k.y && p.y < k.y + k.h);
    this.punto = p; this.dibujado ??= 0;
    if ((b?.id || null) !== this.sobre) { this.sobre = b?.id || null; this.sucia = true; }
    if (this.arrastre && p) { Object.assign(this.arrastre, p); this.sucia = true; }
    return h?.point || null;
  }
  pulsar() { // true si la pulsación era para la tablet
    if (!this.punto) return false;
    const b = this.botones.find((k) => k.id === this.sobre);
    if (b?.arrastra) { this.arrastre = { id: b.id, ...this.punto, x0: this.punto.x }; this.sucia = true; } else if (b) this.alPulsar?.(b.id);
    return true;
  }
  soltar() {
    if (!this.arrastre) return;
    const { id, x, x0 } = this.arrastre, estaba = (this.e.dentro || []).includes(id), quiere = Math.abs(x - x0) < 80 ? !estaba : x > DX + DW / 2; // un toque lo pasa de lado
    this.arrastre = null; this.sucia = true;
    const dentro = (this.e.dentro || []).filter((k) => k !== id);
    if (quiere) dentro.push(id);
    this.poner({ dentro }); this.alMover?.(id, quiere);
  }

  // ---------- Cámara ----------
  encuadre(objetivo, normal, obstaculos) { // revisa la foto y devuelve el motivo si no vale
    const cam = this.camara; cam.updateWorldMatrix(true, false); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const ojo = cam.getWorldPosition(new V()), hacia = ojo.clone().sub(objetivo), d = hacia.length(); hacia.normalize();
    const p = objetivo.clone().project(cam), v = objetivo.clone().applyMatrix4(cam.matrixWorldInverse), detras = v.z > 0;
    // Hacia dónde queda la pieza respecto al centro del visor
    const dx = detras ? v.x : p.x, dy = detras ? v.y : p.y;
    this.hacia = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : dy > 0 ? 'arriba' : 'abajo';
    const dentro = !detras && Math.abs(p.x) < 0.92 && Math.abs(p.y) < 0.92, [mw, mh] = this.medio;
    this.diana.visible = dentro; this.flecha.visible = !dentro;
    if (dentro) this.diana.position.set(p.x * mw, p.y * mh, 0);
    else { const a = Math.atan2(dy, dx), k = 0.85 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); this.flecha.position.set(Math.cos(a) * k * mw, Math.sin(a) * k * mh, 0); this.flecha.rotation.z = a; }
    if (p.z > 1 || Math.abs(p.x) > 1.3 || Math.abs(p.y) > 1.3) return 'centra';
    if (d > FOTO.lejos) return 'acerca';
    if (d < FOTO.cerca) return 'aleja';
    if (Math.abs(p.x) > FOTO.centrado || Math.abs(p.y) > FOTO.centrado) return 'centra';
    if (THREE.MathUtils.radToDeg(hacia.angleTo(normal)) > FOTO.angulo) return 'frente';
    const r = new THREE.Raycaster(objetivo.clone().addScaledVector(hacia, 0.012), hacia, 0, d - 0.03);
    return r.intersectObjects(obstaculos, true).some((i) => i.object.visible) ? 'tapado' : null;
  }
  silueta() { // tablet transparente que marca desde dónde se hace la foto
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(ANCHO + 0.022, ALTO + 0.022, 0.012);
    g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: C.interfaz, transparent: true, opacity: 0.16, depthWrite: false })), new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: C.interfaz })));
    return g;
  }
  verCamara(renderer, escena) { this._render(renderer, escena, this.vista); }
  disparar(renderer, escena, id) { this.fotos[id] ??= new THREE.WebGLRenderTarget(512, 330); this._render(renderer, escena, this.fotos[id]); }
  congelar(id) { this.visor.material.map = id ? this.fotos[id].texture : this.vista.texture; }
  _render(renderer, escena, destino) {
    const xr = renderer.xr.enabled, antes = renderer.getRenderTarget(); renderer.xr.enabled = false; this.grupo.visible = false; const sil = this.fuera?.visible; if (this.fuera) this.fuera.visible = false;
    try { renderer.setRenderTarget(destino); renderer.clear(); renderer.render(escena, this.camara); } finally { renderer.setRenderTarget(antes); renderer.xr.enabled = xr; this.grupo.visible = true; if (this.fuera) this.fuera.visible = sil; }
  }
}
