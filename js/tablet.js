// La tablet: lista de pasos fija a la izquierda y, a la derecha, lo que toca. También es la cámara de fotos.
import * as THREE from 'three';
import { COLORES as C } from './config.js';
import { logoEnLinea } from './taller.js';
import { PASOS, ORDEN, TABLA_URGENCIA, TRABAJOS, INSTRUCCIONES, FOTO, IDEAS, PIEZA_NUEVA, LIMITE_LEGAL, DECISIONES, NOMBRE_CRITERIO, PRUEBAS } from './contenido.js';

const W = 1280, H = 880, ANCHO = 0.36, ALTO = (ANCHO * H) / W, IZQ = 430, DX = 460, DW = W - DX - 24;
const BF = { x: DX + DW / 2 - 165, y: 653, w: 330, h: 92 }; // botón de la foto
const AMBAR = '#e08a00', GRIS = '#6b7076';
const COLOR = { verde: C.verde, ambar: AMBAR, rojo: C.rojo };
const corto = (t, n) => (t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[.,;:]+$/, '') + '…' : t), g2 = (o, img, x, y) => img && o.x.drawImage(img, x, y);
const mm = (x) => x.toFixed(1).replace('.', ',') + ' mm';
const V = THREE.Vector3;
// La firma de Marta, a mano: cada línea son los puntos por los que pasa el bolígrafo
const FIRMA = [
  [[150, 180], [160, 120], [178, 58], [186, 52], [192, 90], [204, 150], [214, 150], [234, 80], [250, 50], [256, 60], [254, 120], [262, 172], [276, 172], [292, 140], [318, 122], [306, 116], [286, 136], [288, 168], [306, 172], [322, 132], [320, 166], [334, 172], [346, 140], [350, 124], [358, 134], [374, 126], [370, 160], [382, 174], [402, 130], [420, 60], [412, 120], [410, 166], [426, 172], [444, 140], [472, 122], [458, 116], [438, 138], [440, 168], [460, 172], [476, 130], [474, 164], [492, 172], [540, 150], [600, 128]],
  [[388, 104], [420, 98], [462, 94]],
  [[170, 206], [300, 192], [450, 190], [590, 178], [470, 204], [380, 214]],
];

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
    this.fotos = {}; this.firmas = {};
    const [vx, vy, vw, vh] = [DX, 236, DW, 514];
    this.visor = new THREE.Mesh(new THREE.PlaneGeometry((vw / W) * ANCHO, (vh / H) * ALTO), new THREE.MeshBasicMaterial({ map: this.vista.texture }));
    this.visor.position.set(((vx + vw / 2) / W - 0.5) * ANCHO, (0.5 - (vy + vh / 2) / H) * ALTO, 0.0015);
    this.visor.visible = false;
    // Comparación: dos mitades, tu pieza y una nueva. Al enviar el presupuesto, tus dos fotos
    this.mitades = [0, 1].map((i) => { const w = vw / 2 - 6, h = 440, g = new THREE.PlaneGeometry((w / W) * ANCHO, (h / H) * ALTO); this.recorte = (w / h) / (vw / vh); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.vista.texture })); m.position.set(((vx + w / 2 + i * (w + 12)) / W - 0.5) * ANCHO, (0.5 - (vy + h / 2) / H) * ALTO, 0.0015); m.visible = false; return m; });
    this.camara = new THREE.PerspectiveCamera(60, vw / vh, 0.03, 12); this.camara.position.set(0, ALTO / 2 - 0.02, -0.014); // mira hacia -z: el lado contrario a la pantalla
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000' })); lente.position.copy(this.camara.position);
    // Botón de la foto, encima del visor: se toca con el dedo. El gatillo hace lo mismo
    { const l = Object.assign(document.createElement('canvas'), { width: 660, height: 184 }), g = l.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, 660, 184, 92); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.roundRect(112, 60, 108, 76, 16); g.roundRect(142, 46, 48, 30, 10); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(166, 98, 25, 0, 7); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(166, 98, 15, 0, 7); g.fill(); g.font = '700 68px Montserrat'; g.textBaseline = 'middle'; g.fillText('Hacer foto', 250, 97, 370);
      const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.disparador = new THREE.Mesh(new THREE.PlaneGeometry((BF.w / W) * ANCHO, (BF.h / H) * ALTO), new THREE.MeshBasicMaterial({ map: t, color: C.interfaz, transparent: true })); this.disparador.position.set(0, ((vy + vh / 2 - BF.y - BF.h / 2) / H) * ALTO, 0.002); this.disparador.renderOrder = 7; this.visor.add(this.disparador); }
    this.grupo.add(marco, this.pantalla, this.visor, ...this.mitades, this.camara, lente);
    // Guía de la foto sobre el visor: marco del centro y punto que señala lo que hay que enfocar
    const hw = (vw / W) * ANCHO / 2, hh = (vh / H) * ALTO / 2; this.medio = [hw, hh];
    this.marca = new THREE.MeshBasicMaterial({ color: C.interfaz, depthTest: false, transparent: true });
    this.guia = new THREE.Group(); this.guia.position.copy(this.visor.position).z += 0.001; this.guia.visible = false;
    const lado = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.marca); m.position.set(x, y, 0); m.renderOrder = 5; this.guia.add(m); };
    const [cx, cy, g] = [hw * FOTO.centrado, hh * FOTO.centrado, 0.0022]; lado(cx * 2, g, 0, cy); lado(cx * 2, g, 0, -cy); lado(g, cy * 2, cx, 0); lado(g, cy * 2, -cx, 0);
    this.diana = new THREE.Mesh(new THREE.RingGeometry(0.007, 0.011, 24), this.marca); this.diana.renderOrder = 6; this.guia.add(this.diana);
    this.flecha = new THREE.Mesh(new THREE.CircleGeometry(0.013, 3), this.marca); this.flecha.renderOrder = 6; this.guia.add(this.flecha);
    this.grupo.add(this.guia);
    // Aro que gira mientras se guardan los resultados: es una pieza aparte para no repintar la pantalla
    this.giro = new THREE.Mesh(new THREE.RingGeometry(0.0225, 0.0275, 48, 1, 0, 4.6), new THREE.MeshBasicMaterial({ color: C.interfaz })); this.giro.position.set(((DX + DW / 2) / W - 0.5) * ANCHO, (0.5 - 250 / H) * ALTO, 0.0015); this.giro.visible = false; this.grupo.add(this.giro);
    // Papel de la firma: va aparte y es pequeño, para que escribir no obligue a repintar toda la tablet
    this.hoja = Object.assign(document.createElement('canvas'), { width: DW, height: 250 }); this.texHoja = new THREE.CanvasTexture(this.hoja); Object.assign(this.texHoja, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter });
    this.papel = new THREE.Mesh(new THREE.PlaneGeometry((DW / W) * ANCHO, (250 / H) * ALTO), new THREE.MeshBasicMaterial({ map: this.texHoja })); this.papel.visible = false; this.grupo.add(this.papel);
    this.e = { paso: 0, modo: 'orden' }; this.botones = []; this.sobre = null; this.sucia = true;
  }

  // Qué se abre en la conversación: neumatico o pastilla (tu foto junto a una pieza nueva), precio o nada. En la firma, el documento o las fotos que se envían
  mostrar(v) {
    const dos = v === 'neumatico' || v === 'pastilla' ? [v, v + '_nuevo'] : v === 'fotos' ? ['neumatico', 'pastilla'] : null; this.visor.visible = false; this.papel.visible = v === 'firma';
    this.mitades.forEach((m, i) => { m.visible = !!dos; if (!dos) return; m.material.map = this.fotos[dos[i]].texture; const [u, y, w, h] = this.fotos[dos[i].replace('_nuevo', '')].uv, a = m.geometry.attributes.uv; [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], k) => a.setXY(k, u + sx * w, y + sy * h)); a.needsUpdate = true; });
    this.poner({ ver: v, ...(this.e.aviso && this.e.aviso.tipo !== 'consejo' ? { aviso: null } : {}) });
  }
  // ---------- Firma ----------
  ponerPapel(y, quien) { this.papel.visible = true; this.papelY = y; this.papel.position.set(((DX + DW / 2) / W - 0.5) * ANCHO, (0.5 - (y + 125) / H) * ALTO, 0.0016); this.limpiarPapel(quien); }
  limpiarPapel(quien = this.firmante) {
    this.firmante = quien; this.largo = 0; this.trazo = null; const g = this.hoja.getContext('2d'); g.fillStyle = C.blanco; g.fillRect(0, 0, DW, 250); g.fillStyle = '#b4b9be'; g.fillRect(40, 196, DW - 80, 3); g.font = '400 25px Inter'; g.fillStyle = GRIS; g.fillText(quien, 40, 232); this.texHoja.needsUpdate = true;
  }
  trazar(si) { // une los puntos por donde pasa la punta, suavizados para que el pulso no se note
    const p = this.punto, y = p && p.y - this.papelY, x = p && p.x - DX; if (!si || !p || y < 0 || y > 250 || x < 0 || x > DW) { this.trazo = null; return; }
    const a = this.trazo; if (!a) { this.trazo = { x, y, mx: x, my: y, v: 0 }; return; }
    const nx = a.x + (x - a.x) * 0.45, ny = a.y + (y - a.y) * 0.45, d = Math.hypot(nx - a.x, ny - a.y); if (d < 1.2) return;
    a.v += (d - a.v) * 0.3; const mx = (a.x + nx) / 2, my = (a.y + ny) / 2, g = this.hoja.getContext('2d'); g.strokeStyle = '#1b2f7a'; g.lineCap = 'round'; g.lineWidth = Math.max(3.5, 8 - a.v * 0.16); g.beginPath(); g.moveTo(a.mx, a.my); g.quadraticCurveTo(a.x, a.y, mx, my); g.stroke();
    this.largo += d; Object.assign(a, { x: nx, y: ny, mx, my }); this.texHoja.needsUpdate = true;
  }
  firmaDeMarta(k) { // de 0 a 1: se va escribiendo su nombre
    const g = this.hoja.getContext('2d'), total = FIRMA.reduce((s, l) => s + l.length - 1, 0); let hasta = k * total; g.strokeStyle = '#1b2f7a'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 5;
    for (const l of FIRMA) { if (hasta <= 0) break; g.beginPath(); g.moveTo(...l[0]); for (let i = 1; i < l.length - 1 && i <= hasta; i++) g.quadraticCurveTo(...l[i], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); if (hasta >= l.length - 1) g.lineTo(...l.at(-1)); g.stroke(); hasta -= l.length - 1; }
    this.texHoja.needsUpdate = true;
  }
  guardarFirma(id) { const c = (this.firmas[id] ??= Object.assign(document.createElement('canvas'), { width: 318, height: 100 })); c.getContext('2d').drawImage(this.hoja, 0, 0, DW, 250, 0, 0, 318, 100); }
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
    if (e.examen) this.texto('Modo examen', W - 26, 51, { t: 28, c: C.blanco, a: 'right' });
    else { const s = this.sobre === 'consejos', x = W - 296; this.caja(x, 10, 280, 58, s ? '#4a4d52' : '#33363a', 29); this.texto('Consejos', x + 28, 49, { t: 28, c: C.blanco }); this.caja(x + 180, 20, 80, 38, e.consejos ? C.interfaz : '#7a7f85', 19); g.fillStyle = e.consejos ? C.negro : C.blanco; g.beginPath(); g.arc(e.consejos ? x + 241 : x + 199, 39, 14, 0, 7); g.fill(); this.botones.push({ id: 'consejos', x, y: 0, w: 280, h: 78 }); }
    PASOS.forEach((p, i) => {
      const y = 98 + i * 70, hecho = i < e.paso, actual = i === e.paso;
      this.caja(16, y, IZQ - 16, 62, actual ? C.interfaz : C.blanco, 8);
      g.beginPath(); g.arc(52, y + 31, 21, 0, 7); g.fillStyle = hecho ? C.verde : actual ? C.negro : '#c9cdd1'; g.fill();
      if (hecho) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(42, y + 32); g.lineTo(50, y + 40); g.lineTo(63, y + 23); g.stroke(); }
      else this.texto(String(i + 1), 52, y + 41, { t: 26, p: 700, c: actual ? C.interfaz : C.negro, a: 'center' });
      this.texto(p, 88, y + 41, { t: 29, p: actual ? 700 : 600, c: hecho || actual ? C.negro : GRIS });
    });
    this[`_${e.modo}`](); this.giro.visible = e.modo === 'fin' && e.guarda === 'guardando';
    if (e.aviso) {
      const color = { bien: C.verde, mal: C.rojo, consejo: C.interfaz }[e.aviso.tipo] || C.negro;
      this.caja(DX, 766, DW, 98, color); g.font = '600 29px Inter';
      const dos = g.measureText(e.aviso.t).width > DW - 48;
      this.texto(e.aviso.t, DX + 24, dos ? 806 : 825, { t: 29, c: e.aviso.tipo === 'consejo' ? C.negro : C.blanco, max: DW - 48, alto: 38 });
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
    if (!this.e.aviso) this.texto('Toca los botones con el dedo índice, o apunta y aprieta el gatillo.', DX, 750, { t: 30, max: DW, alto: 40 });
  }
  _medir() {
    this.titulo('Medir el neumático', INSTRUCCIONES.medir);
    ['exterior', 'centro', 'interior'].forEach((k, i) => {
      const y = 320 + i * 138, v = this.e.medidas?.[k], malo = v && v < 1.6;
      this.caja(DX, y, DW, 122, C.blanco); this.texto(k[0].toUpperCase() + k.slice(1), DX + 28, y + 76, { t: 36 });
      this.texto(v ? mm(v) : '—', DX + DW - 28, y + 80, { t: 52, p: 700, f: 'Montserrat', c: malo ? C.rojo : C.negro, a: 'right' });
    });
  }
  _foto() { this.titulo(this.e.titulo, this.e.instr); this.caja(DX, 236, DW, 514, C.negro, 0); this.botones.push({ id: 'foto', ...BF }); this.disparador.material.color.set(this.sobre === 'foto' ? '#ffe98a' : C.interfaz); }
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
    const dentro = this.e.dentro || [], g = this.x;
    TRABAJOS.forEach((t, i) => { // toda la fila se toca: pone o quita el check
      const si = dentro.includes(t.id), s = this.sobre === 'pon_' + t.id, y = 262 + i * 122; this.caja(DX, y, DW, 108, s ? '#fff3b8' : C.blanco, 12); if (si || s) { g.strokeStyle = si ? C.verde : C.interfaz; g.lineWidth = 5; g.beginPath(); g.roundRect(DX + 3, y + 3, DW - 6, 102, 10); g.stroke(); }
      this.caja(DX + 28, y + 26, 56, 56, si ? C.verde : '#b4b9be', 12); if (si) { g.strokeStyle = C.blanco; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(DX + 42, y + 55); g.lineTo(DX + 52, y + 66); g.lineTo(DX + 71, y + 42); g.stroke(); g.lineCap = 'butt'; g.lineJoin = 'miter'; } else this.caja(DX + 33, y + 31, 46, 46, C.blanco, 8);
      this.texto(t.nombre, DX + 112, y + 66, { t: 35 }); this.texto(`${t.precio} €`, DX + DW - 30, y + 68, { t: 40, p: 700, f: 'Montserrat', a: 'right' }); this.botones.push({ id: 'pon_' + t.id, x: DX, y, w: DW, h: 108 });
    });
    this.texto('Total', DX + 4, 706, { t: 34, c: GRIS }); this.texto(`${TRABAJOS.filter((t) => dentro.includes(t.id)).reduce((s, t) => s + t.precio, 0)} €`, DX + 106, 712, { t: 56, p: 800, f: 'Montserrat' });
    this.boton('listo', 'Listo', DX + DW - 330, 646, 330, 100);
  }
  _charla() {
    const e = this.e, g = this.x;
    if (e.estado === 'telon' || e.estado === 'fuera') return;
    if (e.estado === 'antes') {
      this.texto('Marta te espera', DX, 134, { t: 38, p: 700, f: 'Montserrat' });
      this.texto('Habla con ella como con cualquier clienta: con tu voz y con tus palabras. Mantén el gatillo mientras hablas y suéltalo al terminar.', DX, 186, { t: 30, p: 400, max: DW, alto: 40 });
      if (e.consejos && !e.examen) IDEAS.forEach((t, i) => { const y = 330 + i * 92; this.caja(DX, y, DW, 80, C.blanco); g.fillStyle = C.interfaz; g.beginPath(); g.arc(DX + 44, y + 40, 24, 0, 7); g.fill(); this.texto(String(i + 1), DX + 44, y + 51, { t: 30, p: 700, a: 'center' }); this.texto(t, DX + 88, y + 51, { t: 30 }); });
      if (e.clave) this.boton('saludar', 'Hablar con Marta', DX, 632, DW, 110);
      else { this.caja(DX, 632, DW, 110, C.blanco); this.texto('Falta conectar la voz de Marta: se hace en la página de inicio. Mientras, puedes ver tu revisión.', DX + 24, 678, { t: 28, max: DW - 48, alto: 38 }); this.boton('sin_charla', 'Ver mi revisión', DX, 762, DW, 100); }
      return;
    }
    const [t, color] = { oye: ['Mantén el gatillo y habla', C.verde], graba: ['Te escucho…', C.rojo], piensa: ['Marta lo piensa…', AMBAR], habla: ['Marta habla', GRIS], despide: ['Marta ha decidido', GRIS] }[e.estado] || ['', GRIS];
    g.fillStyle = color; g.beginPath(); g.arc(DX + 16, 122, 14, 0, 7); g.fill(); this.texto(t, DX + 46, 135, { t: 38, p: 700, f: 'Montserrat' });
    [['neumatico', 'Neumático'], ['pastilla', 'Pastillas'], ['precio', 'Presupuesto']].forEach(([id, n], i) => { const w = (DW - 20) / 3, x = DX + i * (w + 10), s = this.sobre === 'ver_' + id, a = e.ver === id; this.caja(x, 150, w, 78, a ? C.negro : s ? C.interfaz : C.blanco, 8); this.texto(n, x + w / 2, 200, { t: 32, p: 700, c: a ? C.interfaz : C.negro, a: 'center' }); this.botones.push({ id: 'ver_' + id, x, y: 150, w, h: 78 }); });
    const md = e.medidas || {}, peor = Math.min(md.exterior, md.centro, md.interior); let pie = '';
    if (!e.ver) { this.caja(DX, 236, DW, 514, C.blanco); this.texto('Abre algo para enseñárselo', DX + 32, 300, { t: 34, p: 700, f: 'Montserrat' }); let y = 356; for (const l of ['El neumático, las pastillas o el presupuesto.', 'Después estira el brazo hacia Marta: la tablet se gira sola y ella la mira.', 'Para hablar, aparta el rayo de los botones y mantén el gatillo.']) y = this.texto(l, DX + 32, y, { t: 30, p: 400, max: DW - 64, alto: 40 }) + 16; }
    if (e.ver === 'neumatico' || e.ver === 'pastilla') { const w = DW / 2 - 6, n = e.ver === 'neumatico'; [['La de su coche', mm(n ? peor : e.pastilla), C.rojo], ['Nueva', mm(PIEZA_NUEVA[e.ver]), C.verde]].forEach(([a, b, c], i) => { const x = DX + i * (w + 12); this.caja(x, 676, w, 74, c, 0); this.texto(n && !i ? 'El de su coche' : n ? 'Nuevo' : a, x + 20, 724, { t: 28, c: C.blanco }); this.texto(b, x + w - 20, 726, { t: 34, p: 700, f: 'Montserrat', c: C.blanco, a: 'right' }); }); pie = n ? `El mínimo legal es ${mm(LIMITE_LEGAL)}. Estira el brazo para enseñárselo.` : 'Estira el brazo hacia Marta para enseñársela.'; }
    if (e.ver === 'precio') { this.caja(DX, 236, DW, 514, C.blanco); let y = 320; const l = TRABAJOS.filter((k) => (e.dentro || []).includes(k.id)); for (const k of l) { this.texto(k.nombre, DX + 36, y, { t: 38 }); this.texto(`${k.precio} €`, DX + DW - 36, y, { t: 44, p: 700, f: 'Montserrat', a: 'right' }); g.fillStyle = '#dfe2e5'; g.fillRect(DX + 36, y + 34, DW - 72, 3); y += 104; } this.texto('Total', DX + 36, 700, { t: 42, p: 700, f: 'Montserrat' }); this.texto(`${l.reduce((s, k) => s + k.precio, 0)} €`, DX + DW - 36, 704, { t: 64, p: 800, f: 'Montserrat', a: 'right' }); }
    if (e.salir) return this.boton('sin_charla', 'Terminar sin hablar', DX, 640, DW, 100);
    if (!e.aviso) { if (e.mira) { this.caja(DX, 766, DW, 98, C.verde); this.texto('Marta está mirando la pantalla', DX + 24, 825, { t: 30, c: C.blanco }); } else if (pie) this.texto(pie, DX + 4, 812, { t: 29, p: 400, max: DW }); }
  }
  // Después de decidir: ajustar lo aceptado, pasarle la tablet y firmar; o enviarle el presupuesto; o despedirse
  _firma() {
    const { f, dentro = [], acepta = [], decision, motivo } = this.e, g = this.x, y0 = 214;
    const lista = (ids, y, tocar) => { for (const t of TRABAJOS.filter((k) => ids.includes(k.id))) { const s = this.sobre === 'quita_' + t.id; this.caja(DX, y, DW, 66, s ? C.interfaz : C.blanco, 8); this.texto(t.nombre, DX + 24, y + 44, { t: 31 }); this.texto(`${t.precio} €`, DX + DW - (tocar ? 170 : 24), y + 45, { t: 34, p: 700, f: 'Montserrat', a: 'right' }); if (tocar) { this.texto('Quitar', DX + DW - 26, y + 43, { t: 28, p: 700, c: s ? C.negro : C.rojo, a: 'right' }); this.botones.push({ id: 'quita_' + t.id, x: DX, y, w: DW, h: 66 }); } y += 74; } return y; };
    if (f === 'pasa' || f === 'marta') {
      const bien = dentro.length === acepta.length && dentro.every((k) => acepta.includes(k)); this.texto(DECISIONES[decision], DX, 134, { t: 33, p: 700, f: 'Montserrat' });
      this.texto(f === 'marta' ? 'Marta está firmando…' : bien ? 'Estira el brazo y pásale la tablet: va a firmar.' : 'Quita lo que no ha aceptado.', DX, 182, { t: 30, p: 400 });
      const y = lista(dentro, y0, !bien); this.texto(`Total: ${TRABAJOS.filter((k) => dentro.includes(k.id)).reduce((s, k) => s + k.precio, 0)} €`, DX + DW - 24, y + 38, { t: 40, p: 800, f: 'Montserrat', a: 'right' });
      if (decision === 'solo_neumaticos') this.texto('Queda anotado: frenos pendientes.', DX + 4, y + 36, { t: 26, p: 400, c: GRIS });
    } else if (f === 'tu') {
      this.texto('Firma tú, como taller', DX, 134, { t: 38, p: 700, f: 'Montserrat' }); this.texto('Apoya el bolígrafo en el recuadro y firma, o apunta con el gatillo.', DX, 182, { t: 30, p: 400 });
      this.caja(DX, 212, DW, 112, C.blanco); this.texto('Marta ya ha firmado', DX + 24, 276, { t: 28, p: 400 }); if (this.firmas.marta) g.drawImage(this.firmas.marta, DX + DW - 340, 218);
      this.boton('firma_borrar', 'Borrar', DX, 620, 240, 100); if (this.e.firmado) this.boton('firma_lista', 'Ya está', DX + 256, 620, DW - 256, 100);
    } else if (f === 'envia' || f === 'enviado') {
      this.texto(DECISIONES[decision], DX, 134, { t: 31, p: 700, f: 'Montserrat' }); this.texto(f === 'envia' ? 'Envíale el presupuesto con tus dos fotos.' : 'Enviado. Marta lo está recibiendo en su móvil.', DX, 182, { t: 30, p: 400 });
      const w = DW / 2 - 6; this.caja(DX, 676, w, 74, C.negro, 0); this.caja(DX + w + 12, 676, w, 74, C.negro, 0); this.texto('Neumático', DX + 20, 724, { t: 28, c: C.blanco }); this.texto('Pastillas', DX + w + 32, 724, { t: 28, c: C.blanco });
      if (f === 'envia') this.boton('enviar', 'Enviar a Marta', DX, 766, DW, 98);
    } else if (f === 'adios') {
      this.texto(DECISIONES[decision], DX, 134, { t: 38, p: 700, f: 'Montserrat' }); this.caja(DX, 170, DW, 260, C.blanco); this.caja(DX, 170, 10, 260, C.rojo, 3); this.texto('Su motivo', DX + 32, 220, { t: 27, p: 400, c: GRIS }); this.texto(`«${motivo}»`, DX + 32, 266, { t: 31, max: DW - 64, alto: 42 });
      this.boton('seguir', 'Continuar', DX, 640, DW, 110);
    }
  }
  _cuestionario() {
    const { q, total, notas = [], explica } = this.e, g = this.x, p = PRUEBAS.find((k) => k.id === q); if (!p) return;
    const n = notas.length + (explica ? 0 : 1); this.texto(`Prueba ${n} de ${total}`, DX, 130, { t: 28, c: GRIS }); this.texto(p.titulo, DX, 186, { t: 42, p: 700, f: 'Montserrat' });
    this.caja(DX, 220, DW, 330, C.blanco); this.caja(DX, 220, 10, 330, explica ? (notas.at(-1) > 0 ? C.verde : AMBAR) : C.interfaz, 3); this.texto(explica || p.instr + (this.e.cuantas ? ` ${this.e.cuantas}` : ''), DX + 40, 286, { t: 36, p: explica ? 600 : 400, max: DW - 80, alto: 50 });
    for (let i = 0; i < total; i++) { const x = DX + 40 + i * 92, v = notas[i]; g.beginPath(); g.arc(x, 630, 34, 0, 7); g.fillStyle = v === undefined ? (i === notas.length && !explica ? C.interfaz : '#c9cdd1') : v === 5 ? C.verde : v ? AMBAR : C.rojo; g.fill(); this.texto(v === undefined ? String(i + 1) : v === 5 ? '✓' : v ? '✓' : '✕', x, 642, { t: 34, p: 700, c: v === undefined ? C.negro : C.blanco, a: 'center' }); }
    this.texto('Puedes corregir una vez.', DX, 726, { t: 28, p: 400, c: GRIS });
  }
  // Ficha final: una hoja de resultado y, con «Ver más», los consejos, lo que se evalúa y la revisión
  _fin() {
    const c = this.e.charla, hojas = ['resultado', ...(c ? ['consejos', 'puntos'] : []), 'revision'], i = Math.max(0, hojas.indexOf(this.e.pagina)); this.siguiente = hojas[(i + 1) % hojas.length];
    const s = this.e.guarda; if (s === 'guardando' || s === 'recien') return this._guardando(s === 'recien', c); if (this.e.repaso) return this._repaso();
    if (s) this.texto({ si: '✓ Resultados guardados', no: 'Sin conexión: sigo intentando guardar', sigue: 'Guardando resultados…' }[s], 960, 50, { t: 24, c: s === 'si' ? '#7ddc9f' : C.interfaz, a: 'right' });
    this[`_hoja_${hojas[i]}`]();
    const n = c && this.e.clave !== false ? 3 : 2, w = (DW - 12 * (n - 1)) / n;
    [['pagina', i === hojas.length - 1 ? 'Volver' : 'Ver más'], ...(n === 3 ? [['otra_charla', 'Repetir charla']] : []), ['terminar', 'Terminar']].forEach(([id, t], k) => { const x = DX + k * (w + 12), s = this.sobre === id; this.caja(x, 776, w, 88, s ? C.negro : id === 'terminar' ? C.interfaz : C.blanco); this.texto(t, x + w / 2, 831, { t: 29, p: 700, f: 'Montserrat', c: s ? C.interfaz : C.negro, a: 'center' }); this.botones.push({ id, x, y: 776, w, h: 88 }); });
  }
  _guardando(ya, c) { // ocupa toda la hoja hasta que Google confirma
    const g = this.x, x = DX + DW / 2; if (ya) { g.fillStyle = C.verde; g.beginPath(); g.arc(x, 250, 100, 0, 7); g.fill(); g.strokeStyle = C.blanco; g.lineWidth = 20; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 46, 254); g.lineTo(x - 12, 288); g.lineTo(x + 48, 218); g.stroke(); g.lineCap = 'butt'; g.lineJoin = 'miter'; }
    this.texto(ya ? 'Resultados guardados' : 'Guardando resultados…', x, 428, { t: 46, p: 800, f: 'Montserrat', a: 'center' }); this.texto(ya ? 'Y ahora, mira lo que has conseguido.' : 'Espera un momento, no te quites las gafas.', x, 478, { t: 29, p: 400, c: GRIS, a: 'center' });
    [['Partida terminada', true], ...(c?.turnos ? [['El jefe de taller valora tu charla', !this.e.valorando]] : []), ['Guardado en Google', ya]].forEach(([t, si], i) => { const y = 530 + i * 88; this.caja(DX, y, DW, 76, C.blanco); g.fillStyle = si ? C.verde : '#c9cdd1'; g.beginPath(); g.arc(DX + 46, y + 38, 22, 0, 7); g.fill(); this.texto(si ? '✓' : '…', DX + 46, y + 48, { t: 28, p: 700, c: C.blanco, a: 'center' }); this.texto(t, DX + 90, y + 48, { t: 30, c: si ? C.negro : GRIS }); });
  }
  _repaso() { // el momento que más costó: lo que dijo Marta, lo que dijiste y lo que dices ahora
    const { repaso: r, estado } = this.e, g = this.x, hecho = r.cambio !== undefined, signo = (n) => (n > 0 ? `+${n}` : String(n).replace('-', '−')), tono = (n) => (n > 0 ? C.verde : n < 0 ? C.rojo : GRIS);
    this.texto('Vuelve a este momento', DX, 136, { t: 36, p: 700, f: 'Montserrat' }); { const s = this.sobre === 'repaso_fin', w = 170, x = DX + DW - w; this.caja(x, 98, w, 58, s ? C.negro : hecho ? C.interfaz : C.blanco); this.texto(hecho ? 'Seguir' : 'Saltar', x + w / 2, 137, { t: 28, p: 700, f: 'Montserrat', c: s ? C.interfaz : C.negro, a: 'center' }); this.botones.push({ id: 'repaso_fin', x, y: 98, w, h: 58 }); }
    const bloque = (y, h, color, titulo, frase, n) => { this.caja(DX, y, DW, h, C.blanco); this.caja(DX, y, 10, h, color, 3); this.texto(titulo, DX + 30, y + 40, { t: 25, p: 700, c: GRIS }); this.texto(frase, DX + 30, y + 80, { t: 28, max: DW - (n === undefined ? 56 : 200), alto: 36 }); if (n !== undefined) { this.caja(DX + DW - 146, y + h / 2 - 38, 122, 76, tono(n), 12); this.texto(signo(n), DX + DW - 85, y + h / 2 + 15, { t: 44, p: 800, f: 'Montserrat', c: C.blanco, a: 'center' }); } };
    bloque(176, 160, C.negro, 'Marta te dijo', `«${corto(r.ella, 125)}»`); bloque(350, 168, tono(r.cambioAntes), 'Tú le dijiste', `«${corto(r.antes, 100)}»`, r.cambioAntes);
    if (r.ahora) bloque(532, 168, hecho ? tono(r.cambio) : C.interfaz, 'Ahora le has dicho', `«${corto(r.ahora, hecho ? 100 : 125)}»`, r.cambio); else bloque(532, 168, C.interfaz, 'Una idea para decirlo mejor', corto(r.idea, 120));
    const [t, color] = { oye: ['Mantén el gatillo y habla', C.verde], graba: ['Te escucho…', C.rojo], piensa: ['Marta lo piensa…', AMBAR], habla: ['Marta habla', GRIS], despide: hecho ? ['Solo es práctica: no cambia tu nota', GRIS] : ['', GRIS] }[estado] || ['Escucha a Marta', GRIS];
    if (estado === 'oye' && !this.e.aviso) { this.caja(DX, 730, DW, 128, C.verde, 14); g.fillStyle = g.strokeStyle = C.blanco; g.beginPath(); g.roundRect(DX + 46, 752, 28, 46, 14); g.fill(); g.lineWidth = 6; g.beginPath(); g.arc(DX + 60, 782, 26, 0, Math.PI); g.moveTo(DX + 60, 808); g.lineTo(DX + 60, 826); g.moveTo(DX + 42, 826); g.lineTo(DX + 78, 826); g.stroke(); this.texto('Ahora te toca hablar a ti', DX + 112, 788, { t: 39, p: 800, f: 'Montserrat', c: C.blanco }); this.texto('Mantén el gatillo apretado mientras hablas', DX + 112, 830, { t: 28, c: C.blanco }); }
    else if (t && !this.e.aviso) { g.fillStyle = color; g.beginPath(); g.arc(DX + 16, 792, 14, 0, 7); g.fill(); this.texto(t, DX + 46, 805, { t: 36, p: 700, f: 'Montserrat' }); }
  }
  _hoja_resultado() {
    const { charla: c, valora: v, valorando, puntos: p } = this.e, g = this.x;
    this.texto(valorando ? '…' : String(p.total), DX, 204, { t: 108, p: 800, f: 'Montserrat' }); g.font = '800 108px Montserrat'; this.texto(`de ${p.sobre}`, DX + g.measureText(valorando ? '…' : String(p.total)).width + 14, 204, { t: 32, c: GRIS });
    [['Revisión', p.revision, 40], ...(c ? [['Charla', p.charla, 40]] : []), ['Cuestionario', p.cuestionario, 20]].forEach(([n, x, m], i) => { const y = 112 + i * 38, bx = DX + 540, bw = 168; this.texto(n, bx - 16, y + 20, { t: 26, a: 'right' }); this.caja(bx, y, bw, 24, '#d5d9dd', 12); const k = valorando && n === 'Charla' ? 0 : x / m; if (k > 0.02) this.caja(bx, y, bw * k, 24, k >= 0.75 ? C.verde : k >= 0.4 ? AMBAR : C.rojo, 12); this.texto(valorando && n === 'Charla' ? '…' : `${x}/${m}`, DX + DW, y + 21, { t: 24, p: 700, a: 'right' }); });
    if (!c) { this.caja(DX, 250, DW, 130, C.blanco); this.texto('Hoy no has hablado con Marta. Conecta su voz en la página de inicio para la partida completa.', DX + 28, 306, { t: 30, max: DW - 56, alto: 40 }); return; }
    const bien = c.decision === c.bueno; this.caja(DX, 238, DW, 158, C.blanco); this.caja(DX, 238, 10, 158, bien ? C.verde : c.decision === 'se_va' ? C.rojo : AMBAR, 3); this.texto(DECISIONES[c.decision], DX + 28, 276, { t: 28, p: 700 }); this.texto(`«${corto(c.motivo, 150)}»`, DX + 28, 312, { t: 25, p: 400, max: DW - 52, alto: 33 });
    Object.entries(NOMBRE_CRITERIO).forEach(([k, n], i) => { const w = (DW - 30) / 4, x = DX + i * (w + 10), s = c.criterios[k]; this.caja(x, 406, w, 52, s ? C.verde : '#c9cdd1', 8); this.texto(n, x + w / 2, 441, { t: 23, c: s ? C.blanco : C.negro, a: 'center' }); });
    this.texto(`Aceptado: ${p.aceptado} €`, DX, 502, { t: 28, p: 700 }); this.texto(`Lo necesario eran ${p.necesario} €`, DX + DW, 502, { t: 26, p: 400, a: 'right' });
    if (valorando) return void this.texto('El jefe de taller está pensando qué decirte…', DX, 570, { t: 29 });
    if (!v) return void this.texto('No ha llegado la valoración del jefe de taller.', DX, 570, { t: 29 });
    let y = 524; for (const [t, x, col] of [[v.funciono ? 'Te funcionó' : 'Lo que hiciste bien', v.funciono ? `«${corto(v.funciono, 110)}»` : v.bien, C.verde], v.dijiste && v.mejor ? ['Mejor dicho así', `En vez de «${corto(v.dijiste, 80)}», prueba: «${corto(v.mejor, 130)}»`, AMBAR] : ['A mejorar', v.mejorar, AMBAR]]) { const a = y; this.texto(t, DX + 26, y + 28, { t: 26, p: 700 }); y = this.texto(x, DX + 26, y + 62, { t: 26, p: 400, max: DW - 30, alto: 33 }) - 4; this.caja(DX, a + 6, 10, y - a - 26, col, 3); }
  }
  _hoja_consejos() { // cómo fue cambiando la confianza de Marta, y tres consejos
    const { charla: c, valora: v } = this.e, g = this.x, n = c.confianza.length; this.texto('La confianza de Marta', DX, 134, { t: 38, p: 700, f: 'Montserrat' });
    const x0 = DX + 24, y0 = 170, w = DW - 48, h = 210, X = (i) => x0 + (n > 1 ? (i / (n - 1)) * w : 0), Yy = (k) => y0 + h - (k / 100) * h; this.caja(DX, 156, DW, 238, C.blanco); g.strokeStyle = '#c9cdd1'; g.lineWidth = 2; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(x0, Yy(60)); g.lineTo(x0 + w, Yy(60)); g.stroke(); g.setLineDash([]); this.texto('Confía en ti', x0 + w, Yy(60) - 8, { t: 21, p: 400, c: GRIS, a: 'right' });
    g.strokeStyle = C.negro; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); c.confianza.forEach((k, i) => g[i ? 'lineTo' : 'moveTo'](X(i), Yy(k))); g.stroke(); c.confianza.forEach((k, i) => { const d = i ? k - c.confianza[i - 1] : 0; g.fillStyle = d > 0 ? C.verde : d < 0 ? C.rojo : C.negro; g.beginPath(); g.arc(X(i), Yy(k), 9, 0, 7); g.fill(); });
    let y = 440; const peor = c.lineas.reduce((a, l, i) => { const d = l.c === undefined ? 0 : l.c - (c.lineas.slice(0, i).findLast((k) => k.c !== undefined)?.c ?? l.c); return d < a.d ? { d, i } : a; }, { d: 0 }), dicho = peor.i && c.lineas.slice(0, peor.i).findLast((l) => l.quien === 'Mecánico' && l.t);
    y = this.texto(dicho ? `Donde más bajó: «${corto(dicho.t, 95)}»` : 'No bajó en ningún momento.', DX, y, { t: 26, p: 400, max: DW, alto: 34 }) + 16;
    this.texto('Para la próxima vez', DX, y + 14, { t: 30, p: 700, f: 'Montserrat' }); y += 34; (v?.consejos || IDEAS).slice(0, 3).forEach((t, i) => { const dice = this.e.diciendo === i; this.caja(DX, y, DW, 74, dice ? C.interfaz : C.blanco); g.fillStyle = dice ? C.blanco : C.interfaz; g.beginPath(); g.arc(DX + 40, y + 37, 22, 0, 7); g.fill(); this.texto(String(i + 1), DX + 40, y + 47, { t: 28, p: 700, a: 'center' }); g.font = '600 26px Inter'; const dos = g.measureText(t).width > DW - 100; this.texto(corto(t, 105), DX + 80, y + (dos ? 32 : 46), { t: dos ? 24 : 26, max: DW - 96, alto: 29 }); y += 82; });
  }
  _hoja_puntos() {
    const { charla: c, valorando } = this.e, g = this.x; this.texto('Lo que se evalúa', DX, 134, { t: 38, p: 700, f: 'Montserrat' }); let y = 160;
    if (!c.puntos?.length) return void this.texto(valorando ? 'Preparando la evaluación…' : 'No ha llegado la evaluación de esta charla.', DX, 200, { t: 29 });
    const alto = Math.min(72, 540 / c.puntos.length); for (const p of c.puntos.slice(0, 12)) { const na = p.resultado === 'no_aplica', si = p.resultado === 'si', m = y + alto / 2 - 4; this.caja(DX, y, DW, alto - 8, C.blanco); g.fillStyle = na ? '#c9cdd1' : si ? C.verde : C.rojo; g.beginPath(); g.arc(DX + 36, m, Math.min(20, alto / 2 - 8), 0, 7); g.fill(); this.texto(na ? '–' : si ? '✓' : '✕', DX + 36, m + 9, { t: 26, p: 700, c: C.blanco, a: 'center' }); g.font = '600 24px Inter'; const dos = alto > 58 && g.measureText(p.texto).width > DW - 86; this.texto(corto(p.texto, dos ? 125 : 62), DX + 72, dos ? m - 5 : m + 9, { t: 24, max: DW - 86, alto: 28 }); y += alto; }
    this.texto(`Hoy Marta era «${c.nombre}». Descubriste ${c.secretos.length} de ${c.totalSecretos} cosas que no contaba.${c.consejos ? ' Con consejos.' : ' Sin consejos.'}`, DX, 728, { t: 23, p: 400, max: DW, alto: 28 });
  }
  _hoja_revision() {
    this.texto('Tu revisión', DX, 134, { t: 38, p: 700, f: 'Montserrat' });
    { const s = this.sobre === 'frenada'; this.caja(DX + DW - 300, 98, 300, 58, s ? C.negro : C.interfaz); this.texto('Ver la frenada', DX + DW - 150, 137, { t: 28, p: 700, f: 'Montserrat', c: s ? C.interfaz : C.negro, a: 'center' }); this.botones.push({ id: 'frenada', x: DX + DW - 300, y: 98, w: 300, h: 58 }); }
    let y = 206; for (const l of this.e.resumen) { const c = l.ok === undefined ? C.negro : l.ok ? C.verde : C.rojo; this.caja(DX, y - 34, 10, 40, c, 3); y = this.texto(l.t, DX + 28, y, { t: 29, max: DW - 40, alto: 38 }) + 20; }
    if (this.firmas.marta && this.e.firmado) { this.caja(DX, 640, DW, 116, C.blanco); g2(this, this.firmas.marta, DX + 40, 648); g2(this, this.firmas.taller, DX + DW - 358, 648); }
  }

  // ---------- Puntero ----------
  tocar(rayo) { // devuelve el punto de impacto y actualiza lo señalado
    const h = rayo.intersectObject(this.pantalla)[0]; this.lejos = h?.distance;
    this._senala(h && { x: h.uv.x * W, y: (1 - h.uv.y) * H }); return h?.point || null;
  }
  // Con el dedo: p es la yema respecto a la pantalla (z, lo que falta para tocarla). Los botones admiten un poco de margen
  tocarDedo(p) { this.lejos = Math.max(0, p.z); this._senala({ x: (p.x / ANCHO + 0.5) * W, y: (0.5 - p.y / ALTO) * H }, 16); return this.pantalla.localToWorld(new V(THREE.MathUtils.clamp(p.x, -ANCHO / 2, ANCHO / 2), THREE.MathUtils.clamp(p.y, -ALTO / 2, ALTO / 2), 0.001)); }
  alcance(p, m = 0.02) { return Math.abs(p.x) < ANCHO / 2 + m && Math.abs(p.y) < ALTO / 2 + m; }
  _senala(p, m = 0) {
    const en = (k, m) => p.x > k.x - m && p.x < k.x + k.w + m && p.y > k.y - m && p.y < k.y + k.h + m, b = p && (this.botones.find((k) => en(k, 0)) || (m ? this.botones.find((k) => en(k, m)) : null)); this.punto = p || undefined;
    if ((b?.id || null) !== this.sobre) { this.sobre = b?.id || null; this.sucia = true; }
  }
  pulsar() { // true si la pulsación era para la tablet
    if (!this.punto) return false;
    const b = this.botones.find((k) => k.id === this.sobre);
    if (b) this.alPulsar?.(b.id);
    return true;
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
  verCamara(renderer, escena) { this._render(renderer, escena, this.vista); }
  // Recorte de la comparación: centrado en la pieza y más cerca cuanto más lejos se hizo la foto
  recortar(id, punto) {
    const cam = this.camara; cam.updateWorldMatrix(true, false); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const p = punto.clone().project(cam), d = cam.getWorldPosition(new V()).distanceTo(punto), lim = THREE.MathUtils.clamp;
    const h = lim((id === 'pastilla' ? 0.17 : 0.26) / d, 0.4, 1) / 2, w = h * this.recorte; this.fotos[id].uv = [lim(p.x / 2 + 0.5, w, 1 - w), lim(p.y / 2 + 0.5, h, 1 - h), w, h];
  }
  disparar(renderer, escena, id) { this.fotos[id] ??= new THREE.WebGLRenderTarget(1024, 660); this._render(renderer, escena, this.fotos[id]); }
  congelar(id) { this.disparador.visible = !id; this.visor.material.map = id ? this.fotos[id].texture : this.vista.texture; }
  _render(renderer, escena, destino) {
    const xr = renderer.xr.enabled, antes = renderer.getRenderTarget(); renderer.xr.enabled = false; this.grupo.visible = false;
    try { renderer.setRenderTarget(destino); renderer.clear(); renderer.render(escena, this.camara); } finally { renderer.setRenderTarget(antes); renderer.xr.enabled = xr; this.grupo.visible = true; }
  }
}
