// Escenas 10 y 11: la firma y el cuestionario con objetos. Todo se fabrica una vez, antes de entrar, y se enseña u oculta.
import * as THREE from 'three';
import { COLORES as C } from './config.js';
import { VOZ, TRABAJOS, PRUEBAS, PASTILLAS_MESA, BLOQUES, OBJETOS } from './contenido.js';
import { Mezcla, sombra, lambert } from './taller.js';
import { hablar, hablando, sonido } from './sonido.js';

const V = THREE.Vector3, ALTO = 0.92, UMBRAL = 3, DELANTE = 0.68; // altura de la mesa, mm mínimos de pastilla y distancia de la mesa a la persona
const caja = (x, y, z) => new THREE.BoxGeometry(x, y, z), cil = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n), bola = (r, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
function redonda(w, h, d, r) { // caja con cantos suaves
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const b = Math.min(r, d / 2) * 0.45; return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -d / 2 + b);
}
function letrero(texto, w, h, { fondo = C.blanco, tinta = C.negro, px = 512, tam = 0.5 } = {}) { // texto sobre una placa
  const c = Object.assign(document.createElement('canvas'), { width: px, height: Math.round((px * h) / w) }), g = c.getContext('2d'); g.fillStyle = fondo; g.fillRect(0, 0, c.width, c.height); g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
  let t = c.height * tam; do g.font = `700 ${t}px Montserrat`; while (g.measureText(texto).width > c.width * 0.9 && (t -= 2) > 8); g.fillText(texto, c.width / 2, c.height * 0.53);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

// ---------- Los objetos de la mesa ----------
const FABRICA = {
  maleta: () => { const k = new Mezcla().add(redonda(0.17, 0.125, 0.07, 0.02), '#a8482f', 0, 0.065).add(redonda(0.172, 0.127, 0.008, 0.02), '#5d2417', 0, 0.065); for (const x of [-0.05, 0.05]) k.add(redonda(0.012, 0.128, 0.074, 0.004), '#d9b27a', x, 0.065).add(caja(0.016, 0.012, 0.004), '#d8d8d2', x, 0.09, 0.038); return k.add(new THREE.TorusGeometry(0.022, 0.0045, 8, 20, Math.PI), '#5d2417', 0, 0.127); },
  factura: () => { const k = new Mezcla().add(redonda(0.1, 0.145, 0.0025, 0.003), '#e6d6a6', 0, 0.072, 0, -0.16); const l = (y, w, c = '#8a7a50', h = 0.004) => k.add(caja(w, h, 0.001), c, -0.04 + w / 2, 0.072 + y * 0.987, 0.0022 - y * 0.16, -0.16); l(0.055, 0.05, '#6b5c36', 0.009); for (const [i, w] of [0.075, 0.066, 0.079, 0.058].entries()) l(0.03 - i * 0.014, w); l(-0.04, 0.08, '#b23b2c', 0.012); return k.add(cil(0.045, 0.004), '#5b5e63', 0, 0.002, -0.004); },
  hucha: () => { const R = '#e58f9b', k = new Mezcla().add(bola(0.052, 24).scale(1.22, 1, 1), R, 0, 0.066).add(cil(0.021, 0.018), '#dd7f8d', 0.066, 0.064, 0, 0, 0, Math.PI / 2); for (const z of [-0.007, 0.007]) k.add(cil(0.0035, 0.002, 10), '#8f3d4a', 0.0755, 0.066, z, 0, 0, Math.PI / 2); for (const s of [1, -1]) k.add(bola(0.005, 10), '#1c1c1e', 0.052, 0.086, s * 0.024).add(new THREE.ConeGeometry(0.014, 0.024, 12), '#dd7f8d', 0.03, 0.115, s * 0.026, s * 0.35, 0, -0.25); for (const x of [-0.032, 0.032]) for (const z of [-0.024, 0.024]) k.add(cil(0.011, 0.028, 14), '#dd7f8d', x, 0.014, z); return k.add(caja(0.034, 0.002, 0.005), '#5c2630', 0, 0.1185).add(cil(0.012, 0.0028, 20), '#d9b03a', 0.004, 0.126, 0, Math.PI / 2, 0.3).add(new THREE.TorusGeometry(0.009, 0.0028, 6, 16, 5), '#dd7f8d', -0.07, 0.074); },
  reloj: () => { const k = new Mezcla().add(cil(0.05, 0.034, 36), '#c23127', 0, 0.066, 0, Math.PI / 2).add(cil(0.043, 0.002, 36), '#f7f5ee', 0, 0.066, 0.0172, Math.PI / 2).add(new THREE.TorusGeometry(0.046, 0.0045, 8, 40), '#d5d8db', 0, 0.066, 0.017); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; k.add(caja(i % 3 ? 0.002 : 0.004, 0.008, 0.001), '#1c1c1e', Math.sin(a) * 0.036, 0.066 + Math.cos(a) * 0.036, 0.0186, 0, 0, -a); } k.add(caja(0.0045, 0.022, 0.0012), '#1c1c1e', -0.007, 0.0745, 0.0195, 0, 0, 0.75).add(caja(0.003, 0.032, 0.0012), '#1c1c1e', 0.0045, 0.081, 0.0202, 0, 0, -0.28).add(cil(0.0035, 0.003, 12), '#c23127', 0, 0.066, 0.02, Math.PI / 2); for (const s of [1, -1]) k.add(bola(0.018, 16).scale(1, 0.7, 1), '#d5d8db', s * 0.031, 0.119, 0, 0, 0, -s * 0.5).add(cil(0.004, 0.024, 10), '#8d9297', s * 0.028, 0.012, 0, 0, 0, s * 0.35); return k.add(caja(0.004, 0.012, 0.004), '#8d9297', 0, 0.121).add(bola(0.0055, 10), '#8d9297', 0, 0.129); },
  presupuesto: () => { const k = new Mezcla().add(redonda(0.11, 0.155, 0.005, 0.006), '#2d5f8e', 0, 0.077, -0.003, -0.16).add(caja(0.096, 0.132, 0.0015), '#fbfbf8', 0, 0.072, 0.0015, -0.16).add(redonda(0.04, 0.014, 0.01, 0.004), '#c3c8cc', 0, 0.147, -0.0105, -0.16); const l = (y, x, w, c = '#9aa3ab', h = 0.0045) => k.add(caja(w, h, 0.001), c, x + w / 2, 0.072 + y * 0.987, 0.0026 - y * 0.16, -0.16); l(0.045, -0.04, 0.045, '#2d5f8e', 0.01); for (const y of [0.022, 0.006, -0.01]) { l(y, -0.04, 0.046); l(y, 0.022, 0.018, '#4a4f55'); } l(-0.04, -0.002, 0.042, '#2d5f8e', 0.016); return k.add(cil(0.045, 0.004), '#5b5e63', 0, 0.002, -0.006); },
  sonajero: () => new Mezcla().add(new THREE.TorusGeometry(0.024, 0.006, 12, 30), '#f2b632', 0, 0.03).add(cil(0.0075, 0.05, 16), '#f4f1e8', 0, 0.08).add(bola(0.029, 24), '#4fa3b8', 0, 0.128).add(new THREE.TorusGeometry(0.0292, 0.0036, 8, 36), '#f4f1e8', 0, 0.128, 0, Math.PI / 2).add(bola(0.0075, 12), '#f2b632', 0, 0.128, 0.027).add(bola(0.0075, 12), '#d8566a', 0.02, 0.137, 0.018).add(bola(0.0075, 12), '#d8566a', -0.02, 0.137, 0.018).add(cil(0.012, 0.006, 18), '#f2b632', 0, 0.1),
};
const mide = (mm) => `${String(mm).replace('.', ',')} mm`;
const pastilla = (mm) => new Mezcla().add(redonda(0.116, 0.052, 0.0055, 0.008), '#8f959b', 0, 0.027, -0.00275).add(redonda(0.1, 0.045, mm / 1000, 0.006), '#3a2a22', 0, 0.027, mm / 2000).add(caja(0.0025, 0.046, 0.0004), '#1b1310', 0, 0.027, mm / 1000);

export class Final {
  constructor({ escena, tablet, mostrador, avisar, vibrar, alTerminar }) { Object.assign(this, { tablet, mostrador, avisar, vibrar, alTerminar }); this.grupo = new THREE.Group(); this.grupo.visible = false; escena.add(this.grupo); this.n = 0; this.lapiz = null; }

  // ---------- Se fabrica una vez ----------
  fabricar(T) {
    if (!this.mesa) this.montar();
    // La rueda de la prueba 2 comparte piezas con la del coche
    this.gira?.removeFromParent(); this.gira = new THREE.Group(); this.banda = new THREE.Mesh(T.rueda.pisada.geometry, T.rueda.pisada.material); this.gira.add(this.banda, new THREE.Mesh(T.rueda.resto.geometry, T.rueda.resto.material));
    this.gira.children[0].position.copy(T.rueda.pisada.position); this.gira.children[0].quaternion.copy(T.rueda.pisada.quaternion); this.gira.children[1].position.copy(T.rueda.resto.position); this.eje.add(this.gira); this.surcos = T.rueda.SURCOS; this.R = T.rueda.R;
  }
  cosa(id, malla, padre, x, y, z, ry = 0, extra = {}) { const casa = new THREE.Object3D(), grupo = new THREE.Group(); casa.position.set(x, y, z); casa.rotation.y = ry; grupo.add(malla); casa.add(grupo); padre.add(casa); return { id, grupo, malla, casa, quiz: true, ...extra }; }
  montar() {
    const m = (this.mesa = new THREE.Group()); this.grupo.add(m);
    // Banco de trabajo
    const b = new Mezcla().add(redonda(1.36, 0.05, 0.56, 0.012), '#34373c', 0, ALTO - 0.025).add(caja(1.362, 0.018, 0.006), C.amarillo, 0, ALTO - 0.026, 0.281).add(caja(1.24, 0.17, 0.46), '#24262a', 0, ALTO - 0.135, -0.01).add(redonda(1.28, 0.47, 0.004, 0.02), '#b9bec3', 0, ALTO + 0.0005, -0.005, -Math.PI / 2);
    for (const x of [-0.6, 0.6]) { b.add(caja(0.06, ALTO - 0.05, 0.06), '#24262a', x, (ALTO - 0.05) / 2, 0.2).add(caja(0.06, ALTO - 0.05, 0.06), '#24262a', x, (ALTO - 0.05) / 2, -0.2); } b.add(caja(1.2, 0.03, 0.4), '#3b3f45', 0, 0.2);
    for (const x of [-0.31, 0.31]) b.add(redonda(0.58, 0.13, 0.012, 0.006), '#2f3236', x, ALTO - 0.135, 0.222).add(redonda(0.2, 0.014, 0.018, 0.005), '#aeb4ba', x, ALTO - 0.12, 0.234); m.add(b.malla(), sombra(1.8, 1));
    const P = (this.pruebas = {}), nueva = (id) => { const g = new THREE.Group(); g.visible = false; m.add(g); return (P[id] = { g, cosas: [], sitios: [] }); }, sitio = (p, id, x, y, z, radio, padre = p.g) => { const o = new THREE.Object3D(); o.position.set(x, y, z); padre.add(o); const s = { id, punto: o, radio }; p.sitios.push(s); return s; };
    const placa = (p, t, x, z, w = 0.13, op) => { const l = letrero(t, w, 0.034, { px: 256, tam: 0.62, ...op }); l.position.set(x, ALTO + 0.018, z); l.rotation.x = -0.5; p.g.add(l); return l; };
    // 1. Pastillas y contenedor
    { const p = nueva('q1'); PASTILLAS_MESA.forEach((mm, i) => { const x = -0.48 + i * 0.235, o = this.cosa('p' + i, pastilla(mm).malla(), p.g, x, ALTO, -0.02, -0.75, { mala: mm < UMBRAL, coge: [-0.02, -0.08] }); p.cosas.push(o); placa(p, `${String(mm).replace('.', ',')} mm`, x, 0.13); });
      const k = new Mezcla(), cub = new THREE.CylinderGeometry(0.13, 0.105, 0.2, 28, 1, true); k.add(cub, '#c9302a').add(new THREE.TorusGeometry(0.13, 0.007, 8, 36), '#e0e2e4', 0, 0.1, 0, Math.PI / 2).add(cil(0.105, 0.005, 28), '#2a2a2c', 0, -0.098); const c = k.malla({ side: THREE.DoubleSide }); c.position.set(0.49, ALTO + 0.1, 0); p.g.add(c); const l = letrero('A la basura', 0.17, 0.05, { px: 256, fondo: '#ffffff', tam: 0.6 }); l.position.set(0.49, ALTO + 0.1, 0.133); p.g.add(l); p.luz = c; sitio(p, 'cubo', 0.49, ALTO + 0.16, 0, 0.17); }
    // 2. Rueda que gira y chincheta
    { const p = nueva('q2'), k = new Mezcla(); for (const s of [1, -1]) k.add(caja(0.035, 0.44, 0.05), '#3b3f45', s * 0.2, ALTO + 0.22, -0.12).add(caja(0.05, 0.014, 0.24), '#3b3f45', s * 0.2, ALTO + 0.007, -0.12); k.add(cil(0.014, 0.44, 16), '#aeb4ba', 0, ALTO + 0.42, -0.12, 0, 0, Math.PI / 2); p.g.add(k.malla());
      this.eje = new THREE.Group(); this.eje.position.set(0, ALTO + 0.42, -0.12); this.eje.rotation.y = Math.PI / 2; p.g.add(this.eje);
      for (const [t, x] of [['Lado de dentro', -0.36], ['Lado de fuera', 0.36]]) { const l = letrero(t, 0.22, 0.05, { px: 384, fondo: C.negro, tinta: C.blanco, tam: 0.6 }); l.position.set(x, ALTO + 0.42, 0); p.g.add(l); }
      const ch = new Mezcla().add(cil(0.0022, 0.05, 8, 0.0004), '#d5d8db', 0, 0, -0.03, -Math.PI / 2).add(cil(0.009, 0.026, 18, 0.007), '#d8342b', 0, 0, 0.008, Math.PI / 2).add(cil(0.015, 0.006, 22), '#d8342b', 0, 0, -0.006, Math.PI / 2).add(cil(0.0155, 0.006, 22), '#e2453b', 0, 0, 0.023, Math.PI / 2); // mira hacia -z
      const o = this.cosa('chincheta', ch.malla(), p.g, 0.36, ALTO + 0.016, 0.17, 0.5, { coge: [0.01, -0.07], punta: false }); p.cosas.push(o); }
    // 3. Bloques y huecos
    { const p = nueva('q3'), k = new Mezcla().add(caja(1.24, 0.02, 0.1), '#3b3f45', 0, ALTO + 0.235, -0.17); for (const x of [-0.6, 0, 0.6]) k.add(caja(0.02, 0.23, 0.03), '#3b3f45', x, ALTO + 0.115, -0.19); p.g.add(k.malla());
      const orden = [2, 0, 3, 1]; BLOQUES.forEach((t, i) => { const hx = -0.45 + i * 0.3, hueco = new THREE.Mesh(caja(0.25, 0.112, 0.006), lambert('#eef0f2')); hueco.position.set(hx, ALTO + 0.303, -0.2); p.g.add(hueco); const n = letrero(String(i + 1), 0.05, 0.05, { px: 96, fondo: '#eef0f2', tinta: '#9aa0a6', tam: 0.8 }); n.position.set(hx, ALTO + 0.303, -0.196); p.g.add(n); sitio(p, i, hx, ALTO + 0.247, -0.165, 0.13).mira = 0.056;
        const j = orden.indexOf(i), g = new THREE.Mesh(redonda(0.24, 0.104, 0.05, 0.01), lambert(C.interfaz)); g.position.y = 0.053; const l = letrero(t, 0.216, 0.08, { fondo: C.interfaz, px: 512, tam: 0.42 }); l.position.z = 0.0256; g.add(l); p.cosas.push(this.cosa('b' + i, g, p.g, -0.45 + j * 0.3, ALTO, 0.12, 0, { orden: i, coge: [-0.05, -0.1] })); }); }
    // 4. Objetos y bandeja
    { const p = nueva('q4'); Object.entries(OBJETOS).forEach(([id, t], i) => { const x = -0.54 + i * 0.216; p.cosas.push(this.cosa(id, FABRICA[id]().malla(), p.g, x, ALTO, -0.14, id === 'maleta' ? 0.25 : id === 'hucha' ? -0.45 : 0, { coge: [-0.07, -0.1] })); placa(p, t, x, -0.035, 0.18); });
      const k = new Mezcla().add(redonda(0.62, 0.17, 0.012, 0.03), '#e9ecee', 0, 0, 0, -Math.PI / 2).add(caja(0.6, 0.022, 0.006), C.amarillo, 0, 0.012, 0.083).add(caja(0.6, 0.022, 0.006), C.amarillo, 0, 0.012, -0.083); const b2 = k.malla(); b2.position.set(0, ALTO + 0.007, 0.155); p.g.add(b2); p.luz = b2; for (const x of [-0.18, 0, 0.18]) sitio(p, 'bandeja', x, ALTO + 0.015, 0.155, 0.17); }
    // Bolígrafo para firmar: va en la mano
    this.lapiz = new Mezcla().add(cil(0.0045, 0.115, 14), '#1e1f22', 0, 0, -0.045, Math.PI / 2).add(cil(0.0047, 0.02, 14), C.amarillo, 0, 0, -0.085, Math.PI / 2).add(cil(0.0008, 0.018, 12, 0.0045), '#c8ccd0', 0, 0, -0.112, -Math.PI / 2).add(caja(0.003, 0.002, 0.04), '#c8ccd0', 0, 0.006, 0).malla(); this.lapiz.visible = false; this.punta = 0.121;
    this.todas = Object.values(P).flatMap((p) => p.cosas);
  }

  // ---------- La firma ----------
  firmar(partida) {
    this.n++; const d = partida.charla.decision; Object.assign(this, { partida, modo: 'firma', reloj: 0, k: 0, f: null }); this.tablet.firmas = {}; partida.firmado = false;
    const base = { decision: d, motivo: partida.charla.motivo, firmado: false };
    if (d === 'acepta_todo' || d === 'solo_neumaticos') { const acepta = d === 'acepta_todo' ? TRABAJOS.filter((t) => t.necesario && partida.trabajos.includes(t.id)).map((t) => t.id) : ['neumaticos']; this.acepta = acepta; this.dentro = [...partida.trabajos]; this.tablet.poner({ ...base, acepta }); this.revisar(); }
    else if (d === 'se_lo_piensa') { this.poner('envia'); this.tablet.poner(base); this.tablet.mostrar('fotos'); hablar('firma_envia'); }
    else { this.poner('adios'); this.tablet.poner(base); hablar('firma_adios'); this.mostrador.fundir(() => { this.mostrador.T.marta.grupo.visible = false; }, () => { this.mostrador.estado = 'despide'; }); }
  }
  poner(f) { this.f = f; this.reloj = 0; this.tablet.poner({ f }); }
  revisar() { // ¿el presupuesto dice justo lo que ella ha aceptado?
    const bien = this.dentro.length === this.acepta.length && this.dentro.every((k) => this.acepta.includes(k)); this.tablet.poner({ dentro: [...this.dentro] }); this.poner('pasa');
    if (bien) { this.tablet.mostrar('firma'); this.tablet.ponerPapel(480, 'Firma de la clienta'); this.mostrador.firmando = true; hablar('firma_pasa'); } else hablar('firma_quita');
  }
  pulsar(id) { // botones de la tablet
    if (id.startsWith('quita_') && this.f === 'pasa') { const k = id.slice(6); if (this.acepta.includes(k)) { sonido.mal(); this.avisar('Eso sí lo ha aceptado.', 'mal'); } else { this.dentro = this.dentro.filter((x) => x !== k); this.avisar(null); this.revisar(); } }
    else if (id === 'firma_borrar') { this.tablet.limpiarPapel(); this.tablet.poner({ firmado: false }); }
    else if (id === 'firma_lista') { this.tablet.guardarFirma('taller'); this.partida.firmado = true; sonido.bien(); this.vibrar(0.6, 90); this.acabarFirma(); }
    else if (id === 'enviar' && this.f === 'envia') this.enviar(); else if (id === 'seguir') this.alTerminar();
  }
  async enviar() { const n = this.n, M = this.mostrador; this.poner('enviado'); sonido.bien(); M.T.marta.hacer('escribe', 3); await new Promise((r) => setTimeout(r, 900)); if (n !== this.n) return; await M.fijaDe('enviado'); if (n === this.n) this.alTerminar(); }
  acabarFirma() { this.lapiz.visible = false; this.tablet.mostrar(null); this.f = null; this.alTerminar(); }

  // ---------- El cuestionario ----------
  preguntar(partida, zona) {
    this.n++; const ids = (partida.charla?.preocupa || []).filter((k) => OBJETOS[k]); this.lista = PRUEBAS.map((p) => p.id).filter((id) => id !== 'q4' || ids.length); Object.assign(this, { partida, zona, modo: 'quiz', buenos: ids, q: null }); partida.quiz = []; this.lapiz.visible = false;
    for (const o of this.todas) { o.casa.add(o.grupo); o.grupo.position.set(0, 0, 0); o.grupo.quaternion.identity(); o.puesto = false; o.luz = null; o.grupo.visible = true; o.malla.material.emissive.set('#000'); }
    this.tablet.poner({ q: null, total: this.lista.length, notas: [], explica: '', cuantas: '' }); this.mostrador.fundir(() => this.colocar(), () => { this.mostrador.estado = 'despide'; this.siguiente(); });
  }
  colocar() { this.mostrador.T.marta.grupo.visible = false; const c = this.mostrador.cabeza, p = c ? this.mostrador.T.grupo.worldToLocal(c.clone()) : new V(0, 0, this.zona.fondo / 2), lim = THREE.MathUtils.clamp, m = this.zona.ancho / 2; this.mesa.position.set(lim(p.x, -m, m) * 0.8, 0, lim(p.z, 0.1, this.zona.fondo) - DELANTE); this.seguir(); /* delante de donde esté de pie: nunca encima */ this.grupo.visible = true; for (const p of Object.values(this.pruebas)) p.g.visible = false; }
  seguir() { const g = this.mostrador.T.grupo; this.grupo.position.copy(g.position); this.grupo.quaternion.copy(g.quaternion); this.grupo.updateMatrixWorld(true); }
  siguiente() {
    const id = this.lista[this.partida.quiz.length]; if (!id) { this.q = null; return this.alTerminar(); }
    for (const [k, p] of Object.entries(this.pruebas)) p.g.visible = k === id; Object.assign(this, { q: id, P: this.pruebas[id], fallos: 0, mal: [], espera: 0, resuelta: false }); for (const s of this.P.sitios) s.lleno = null;
    this.tablet.poner({ q: id, explica: '', aviso: null, notas: this.partida.quiz.map((x) => x.puntos), cuantas: id === 'q4' ? (this.buenos.length > 1 ? `Hay ${this.buenos.length}.` : 'Solo hay una cosa.') : '' }); hablar(id);
  }
  get juega() { return this.modo === 'quiz' && this.q && !this.resuelta && !this.espera; }
  cosas() { return this.juega ? this.P.cosas.filter((o) => !o.puesto) : []; }
  // Dónde caería lo que llevas en la mano: el sitio que señalas o el que tocas
  destino(m, o, tocando) {
    if (!this.juega) return null; const p = o.grupo.getWorldPosition(new V());
    if (this.q === 'q2') {
      const ray = new THREE.Raycaster(m.posicion, m.direccion, 0, 2), h = ray.intersectObject(this.banda)[0]; if (h && (!tocando || h.distance < 0.13)) return { punto: h.point, local: this.gira.worldToLocal(h.point.clone()) }; return null;
    }
    let mejor = null, nota = Infinity; for (const s of this.P.sitios) { if (s.lleno) continue; const w = s.punto.localToWorld(new V(0, s.mira || 0, 0)), cerca = w.distanceTo(p) < (s.mira ? 0.09 : 0.12), a = w.clone().sub(m.posicion).angleTo(m.direccion), d = w.distanceTo(m.posicion); if (!cerca && (tocando || d > 2.5 || a > Math.atan(s.radio / d))) continue; const n = cerca ? w.distanceTo(p) - 10 : a; if (n < nota) { nota = n; mejor = { sitio: s, punto: w }; } } return mejor;
  }
  soltar(o, d, llevar, volver) { // llevar: anima hasta el sitio; volver: lo devuelve a la mesa
    const cero = () => new V(), recto = () => new THREE.Quaternion(); this.llevar = llevar;
    if (this.q === 'q1') { if (!o.mala) return this.falla(o, 'q1_mal', volver, mide(PASTILLAS_MESA[+o.id.slice(1)])); o.puesto = true; llevar(o.grupo, d.sitio.punto, new V(0, -0.13, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(1, 0.4, 0.5)), 0.4, () => sonido.posar()); this.acierta(o); if (this.P.cosas.every((x) => !x.mala || x.puesto)) this.completa('q1_bien'); return; }
    if (this.q === 'q2') { const z = d.local.z, i = this.surcos.reduce((a, s, k) => (Math.abs(s - z) < Math.abs(this.surcos[a] - z) ? k : a), 0); if (i !== 2) return this.falla(o, 'q2_mal', volver, ['Lado de fuera', 'Centro'][i]); this.clavar(o, d.local, llevar); this.acierta(o); return this.completa('q2_bien'); }
    if (this.q === 'q3') { d.sitio.lleno = o; o.puesto = true; llevar(o.grupo, d.sitio.punto, cero(), recto(), 0.25, () => sonido.posar()); this.vibrar(0.4, 40); if (this.P.sitios.every((s) => s.lleno)) { this.espera = 0.5; this.luego = () => this.corregirOrden(volver); } return; }
    const bien = this.buenos.includes(o.id); if (!bien) return this.falla(o, 'q4_mal', volver, OBJETOS[o.id]); d.sitio.lleno = o; o.puesto = true; llevar(o.grupo, d.sitio.punto, cero(), recto(), 0.3, () => sonido.posar()); this.acierta(o); const quedan = this.buenos.some((k) => !this.P.cosas.find((x) => x.id === k).puesto); if (quedan) { hablar('o_' + o.id); this.avisar(VOZ['o_' + o.id], 'bien'); } else this.completa('o_' + o.id);
  }
  clavar(o, local, llevar) { const n = new V(local.x, local.y, 0).normalize(); o.puesto = true; llevar(o.grupo, this.gira, new V(n.x * (this.R + 0.008), n.y * (this.R + 0.008), local.z), new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), n), 0.2); }
  acierta(o) { sonido.bien(); this.vibrar(0.7, 90); this.iluminar(o, C.verde); }
  iluminar(o, color, s = 1.6) { o.luz = { color, s }; }
  falla(o, voz, volver, que) { this.mal.push(que); volver(o); this.iluminar(o, C.rojo); sonido.mal(); this.vibrar(0.4, 160); this.fallos++; if (this.fallos > 1) return this.resolver(); hablar(voz); this.avisar(VOZ[voz], 'mal'); }
  corregirOrden(volver) { const mal = this.P.sitios.filter((s) => s.lleno.orden !== s.id); for (const s of this.P.sitios) this.iluminar(s.lleno, mal.includes(s) ? C.rojo : C.verde); if (!mal.length) { sonido.bien(); this.vibrar(0.7, 90); return this.completa('q3_bien'); }
    this.mal.push(this.P.sitios.map((s) => BLOQUES[s.lleno.orden]).join(' → ')); sonido.mal(); this.vibrar(0.4, 160); this.fallos++; if (this.fallos < 2) { hablar('q3_mal'); this.avisar(VOZ.q3_mal, 'mal'); } this.espera = 1.3; this.luego = () => { for (const s of mal) { const o = s.lleno; s.lleno = null; o.puesto = false; volver(o); } if (this.fallos > 1) this.resolver(); }; }
  resolver() { // dos fallos: la prueba se resuelve sola y se explica
    const L = this.llevar, P = this.P, cero = () => new V(), recto = () => new THREE.Quaternion(), libre = () => P.sitios.find((s) => !s.lleno); let voz = this.q + '_bien';
    if (this.q === 'q1') for (const o of P.cosas) if (o.mala && !o.puesto) { o.puesto = true; this.iluminar(o, C.verde); L(o.grupo, P.sitios[0].punto, new V(0, -0.13, 0), recto(), 0.7); }
    if (this.q === 'q2') { const a = -this.gira.rotation.z; this.clavar(P.cosas[0], new V(Math.cos(a + Math.PI) * this.R, Math.sin(a + Math.PI) * this.R, this.surcos[2]), L); }
    if (this.q === 'q3') for (const s of P.sitios) if (!s.lleno) { const o = P.cosas.find((x) => x.orden === s.id); s.lleno = o; o.puesto = true; this.iluminar(o, C.verde); L(o.grupo, s.punto, cero(), recto(), 0.7); }
    if (this.q === 'q4') for (const k of this.buenos) { const o = P.cosas.find((x) => x.id === k); voz = 'o_' + k; if (o.puesto) continue; const s = libre(); s.lleno = o; o.puesto = true; this.iluminar(o, C.verde); L(o.grupo, s.punto, cero(), recto(), 0.7); }
    hablar('q_solucion'); this.completa(voz, true);
  }
  completa(voz, tras = false) { const puntos = [5, 3, 0][Math.min(2, this.fallos)]; this.resuelta = true; this.partida.quiz.push({ id: this.q, puntos, fallos: this.fallos, mal: this.mal, buena: { q1: PASTILLAS_MESA.filter((x) => x < UMBRAL).map(mide).join(' y '), q2: 'Lado de dentro', q3: BLOQUES.join(' → '), q4: this.buenos.map((k) => OBJETOS[k]).join(' y ') }[this.q] }); hablar(voz, tras); this.tablet.poner({ explica: VOZ[voz], aviso: null, notas: this.partida.quiz.map((x) => x.puntos) }); this.espera = tras ? 6.5 : 4.2 + VOZ[voz].length * 0.02; this.luego = () => this.siguiente(); }

  parar() { this.n++; this.modo = this.q = this.f = null; this.espera = 0; this.luego = null; this.grupo.visible = false; if (this.lapiz) this.lapiz.visible = false; this.mostrador.firmando = false; this.tablet.papel.visible = false; }

  // ---------- Cada fotograma ----------
  cada(dt, mano, escribe) {
    if (this.modo === 'firma') {
      this.reloj += dt; const M = this.mostrador, t = this.tablet;
      if (this.f === 'pasa' && M.firmando && M.mostrando > 0.7) { this.poner('marta'); this.k = 0; M.T.marta.hacer('senala_tablet', 4); M.fijaDe('firma'); }
      else if (this.f === 'marta') { if (this.reloj > 0.8 && M.mostrando > 0.1) { this.k = Math.min(1, this.k + dt / 2.2); t.firmaDeMarta(this.k); } if (this.k === 1 && this.reloj > 3.6) { t.guardarFirma('marta'); M.firmando = false; sonido.bien(); this.vibrar(0.6, 90); t.mostrar(null); t.ponerPapel(340, 'Firma del taller'); this.poner('tu'); hablar('firma_tu'); } }
      this.lapiz.visible = this.f === 'tu'; if (this.f === 'tu') { if (mano && this.lapiz.parent !== mano.grupo) mano.grupo.add(this.lapiz); const toca = t.punto && t.lejos < this.punta + 0.012; t.trazar((escribe || toca) && !t.sobre); if (t.largo > 260 && !t.e.firmado) t.poner({ firmado: true }); }
      return;
    }
    if (this.modo !== 'quiz') return; this.seguir(); if (this.q === 'q2') this.gira.rotation.z += dt * 0.5 * (this.resuelta ? 0.4 : 1);
    for (const o of this.todas) if (o.luz) { o.luz.s -= dt; if (o.luz.s <= 0) { o.luz = null; o.malla.material.emissive.set('#000'); } else o.malla.material.emissive.set(o.luz.color).multiplyScalar(0.55 * Math.min(1, o.luz.s * 2)); }
    if (this.espera && (this.espera = Math.max(0.001, this.espera - dt)) <= 0.001 && !(this.resuelta && hablando())) { // la explicación se oye entera antes de seguir
      this.espera = 0; const f = this.luego; this.luego = null; f?.(); }
  }
}
