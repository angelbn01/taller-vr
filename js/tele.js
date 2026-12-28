// La pantalla de la entrada: enseña los primeros pasos y, al final, sube como la persiana del taller y crece hasta rodear a la persona.
// Es curva, con la persona en el centro. Todo sale de un solo dibujo en la gráfica, para no gastar fluidez.
import * as THREE from 'three';
import { COLORES as C } from './config.js';
import { logoEnLinea, logoApilado } from './taller.js';

const R = 1.9, ANCHO = 0.76, ALTO = 0.4275, W = 1280, H = 720, MINI = { x: 60, y: 146, l: 480 }, LADO = 384; // radio y medias medidas, en metros; el resto, en puntos de la pantalla
const FONDO = '#16181b', PANEL = '#24272c', CLARO = '#e9ebee', suave = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b);

// ---------- Lo que se escribe ----------
function parrafo(d, t, x, y, max, alto) { // devuelve la altura a la que acaba
  let l = ''; for (const p of t.split(' ')) { if (l && d.measureText(l + p).width > max) { d.fillText(l, x, y); y += alto; l = ''; } l += p + ' '; } d.fillText(l, x, y); return y + alto;
}
export function pintarPantalla(d, { paso = 0, de = 0, titulo, texto = '', aviso = '' }, conDibujo = true) {
  d.fillStyle = FONDO; d.fillRect(0, 0, W, H); logoEnLinea(d, 60, 58, 30);
  for (let i = 0; i < de; i++) { d.fillStyle = i < paso ? C.amarillo : '#40444b'; d.beginPath(); d.roundRect(W - 60 - (de - i) * 64, 68, 52, 10, 5); d.fill(); }
  const x = conDibujo ? 596 : 60, max = W - 60 - x; let y = conDibujo ? 224 : 250;
  if (aviso) { d.font = '600 32px Inter'; const l = Math.min(max, d.measureText(aviso).width + 56), dos = d.measureText(aviso).width + 56 > max; d.fillStyle = C.amarillo; d.beginPath(); d.roundRect(x, 146, l, dos ? 104 : 62, 14); d.fill(); d.fillStyle = C.negro; parrafo(d, aviso, x + 28, 188, max - 50, 40); y = dos ? 332 : 288; }
  d.fillStyle = C.blanco; d.font = '800 64px Montserrat'; y = parrafo(d, titulo, x, y, max, 70);
  d.fillStyle = '#d3d6da'; d.font = '400 42px Inter'; for (const p of texto.split('\n')) y = parrafo(d, p, x, y + 6, max, 54) + 10;
}
function pintarPersiana(d) {
  d.fillStyle = '#c9a800'; d.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 48) { const g = d.createLinearGradient(0, y, 0, y + 48); g.addColorStop(0, '#ffe04a'); g.addColorStop(0.55, C.amarillo); g.addColorStop(0.9, '#d9b200'); g.addColorStop(1, '#8d7400'); d.fillStyle = g; d.fillRect(0, y, W, 48); }
  logoApilado(d, 330, 200, 88, C.negro, C.negro); d.fillStyle = C.negro; d.fillRect(0, H - 22, W, 22);
}

// ---------- Dibujos animados. t: segundos ----------
function mando(d, x, y, k, giro, pulsa) { // mando visto de lado, con el gatillo en amarillo
  d.save(); d.translate(x, y); d.scale(k, k); d.rotate(giro);
  d.lineWidth = 15; d.strokeStyle = '#b9bec5'; d.beginPath(); d.ellipse(6, -52, 66, 40, -0.25, 0, 7); d.stroke();
  d.fillStyle = C.amarillo; d.beginPath(); d.roundRect(-62 + pulsa * 13, -16, 40, 46, 14); d.fill();
  d.fillStyle = CLARO; d.beginPath(); d.roundRect(-32, -40, 74, 74, 32); d.fill(); d.beginPath(); d.roundRect(-22, -10, 54, 158, 27); d.fill();
  d.fillStyle = '#54595f'; d.beginPath(); d.arc(6, -44, 13, 0, 7); d.fill(); d.fillStyle = '#c6cad0'; d.beginPath(); d.roundRect(-14, 48, 12, 44, 6); d.fill(); d.restore();
}
function onda(d, x, y, t, plana = 1) { if (t < 0 || t > 1) return; d.save(); d.translate(x, y); d.scale(1, plana); d.globalAlpha = 1 - t; d.strokeStyle = C.amarillo; d.lineWidth = 7; d.beginPath(); d.arc(0, 0, 14 + t * 74, 0, 7); d.stroke(); d.restore(); }
const A = [84, 206], B = [300, 206], D3 = [350, 326], E3 = [34, 326]; // el suelo, en perspectiva: lado del coche y lado de la persona
function coche(d) {
  d.fillStyle = '#7e858d'; d.beginPath(); d.moveTo(78, 176); d.lineTo(78, 146); d.quadraticCurveTo(82, 132, 112, 128); d.lineTo(142, 98); d.quadraticCurveTo(148, 92, 160, 92); d.lineTo(226, 92); d.quadraticCurveTo(238, 92, 246, 100); d.lineTo(272, 128); d.quadraticCurveTo(306, 132, 308, 150); d.lineTo(308, 176); d.closePath(); d.fill();
  d.fillStyle = PANEL; d.beginPath(); d.moveTo(134, 128); d.lineTo(156, 104); d.lineTo(186, 104); d.lineTo(186, 128); d.closePath(); d.fill(); d.beginPath(); d.moveTo(196, 128); d.lineTo(196, 104); d.lineTo(228, 104); d.lineTo(252, 128); d.closePath(); d.fill();
  for (const x of [128, 260]) { d.fillStyle = '#0e0f11'; d.beginPath(); d.arc(x, 176, 23, 0, 7); d.fill(); d.fillStyle = '#b9bec5'; d.beginPath(); d.arc(x, 176, 10, 0, 7); d.fill(); }
}
function punto(n) {
  return (d, t) => {
    const c = t % 2.8, k = suave(c, 0.2, 1.1), clic = c > 1.25, m = [320, 356], F = [192, 326], meta = [A, B, F][n], de = [[190, 270], A, [192, 206]][n], q = [de[0] + (meta[0] - de[0]) * k, de[1] + (meta[1] - de[1]) * k];
    coche(d); d.fillStyle = 'rgba(255,255,255,.07)'; d.beginPath(); d.moveTo(...A); d.lineTo(...B); d.lineTo(...D3); d.lineTo(...E3); d.fill();
    d.lineCap = 'round'; d.strokeStyle = d.fillStyle = C.amarillo; d.lineWidth = 9;
    if (n === 1) { d.beginPath(); d.moveTo(...A); d.lineTo(...q); d.stroke(); }
    if (n === 2) { const f = (q[1] - A[1]) / (E3[1] - A[1]), i = [A[0] + (E3[0] - A[0]) * f, q[1]], e = [B[0] + (D3[0] - B[0]) * f, q[1]]; d.globalAlpha = 0.25; d.beginPath(); d.moveTo(...A); d.lineTo(...B); d.lineTo(...e); d.lineTo(...i); d.fill(); d.globalAlpha = 1; d.beginPath(); d.moveTo(...A); d.lineTo(...B); d.lineTo(...e); d.lineTo(...i); d.closePath(); d.stroke(); }
    for (const p of [A, B].slice(0, n)) { d.beginPath(); d.arc(...p, 12, 0, 7); d.fill(); }
    d.setLineDash([3, 14]); d.lineWidth = 5; d.strokeStyle = CLARO; d.beginPath(); d.moveTo(m[0] - 14, m[1] - 34); d.lineTo(...q); d.stroke(); d.setLineDash([]);
    d.fillStyle = clic ? C.amarillo : CLARO; d.beginPath(); d.ellipse(...q, 16, 10, 0, 0, 7); d.fill(); onda(d, ...q, (c - 1.25) / 0.8, 0.55); mando(d, ...m, 0.42, -0.35, clic && c < 1.7 ? 1 : 0);
  };
}
const DIBUJOS = {
  gatillo(d, t) { const c = t % 1.8, p = suave(c, 0.5, 0.7) - suave(c, 1.1, 1.3); onda(d, 132, 190, (c - 0.65) / 0.9); mando(d, 208, 176, 1.25, 0, p);
    d.fillStyle = C.amarillo; const x = 34 + p * 14; d.beginPath(); d.moveTo(x, 168); d.lineTo(x + 34, 191); d.lineTo(x, 214); d.fill(); },
  suelo(d, t) { const c = t % 2.8, k = suave(c, 0.3, 1.2), y = 96 + 92 * k; d.fillStyle = '#33373d'; d.beginPath(); d.ellipse(192, 318, 168, 34, 0, 0, 7); d.fill(); d.fillStyle = 'rgba(0,0,0,.4)'; d.beginPath(); d.ellipse(196, 318, 40 + 30 * k, 12, 0, 0, 7); d.fill();
    onda(d, 196, 318, (c - 1.35) / 0.9, 0.24); mando(d, 192, y, 0.86, 0, c > 1.35 && c < 1.9 ? 1 : 0); d.strokeStyle = C.amarillo; d.lineWidth = 11; d.lineCap = d.lineJoin = 'round'; for (const i of [0, 1]) { d.globalAlpha = c < 1.2 ? 0.35 + 0.65 * Math.abs(Math.sin(c * 5 - i)) : 0.2; d.beginPath(); d.moveTo(310, 128 + i * 40); d.lineTo(330, 148 + i * 40); d.lineTo(350, 128 + i * 40); d.stroke(); } d.globalAlpha = 1; },
  punto1: punto(0), punto2: punto(1), punto3: punto(2),
};
// Los mismos dibujos, para la página de inicio
export function dibujar(d, cual, t) {
  d.clearRect(0, 0, LADO, LADO); d.save();
  if (cual === 'puntos') DIBUJOS[`punto${1 + (Math.floor(t / 2.8) % 3)}`](d, t);
  else if (cual === 'centro') { const c = t % 2.4; d.fillStyle = '#33373d'; d.beginPath(); d.ellipse(192, 306, 158, 44, 0, 0, 7); d.fill(); d.strokeStyle = C.amarillo; d.lineWidth = 6; d.setLineDash([16, 14]); d.lineDashOffset = -t * 14; d.stroke(); d.setLineDash([]); onda(d, 192, 306, c / 1.3, 0.28);
    d.fillStyle = CLARO; d.beginPath(); d.arc(192, 92, 34, 0, 7); d.fill(); d.beginPath(); d.roundRect(152, 134, 80, 100, 30); d.fill(); d.beginPath(); d.roundRect(158, 200, 32, 112, 14); d.roundRect(194, 200, 32, 112, 14); d.fill(); d.fillStyle = C.negro; d.beginPath(); d.roundRect(160, 78, 64, 26, 11); d.fill(); }
  else DIBUJOS[cual](d, t);
  d.restore();
}

// ---------- La pantalla en la gráfica ----------
const VERT = `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#ifdef TAPA
  gl_Position.z=-.9999*gl_Position.w; // por delante de todo: el taller solo se ve por el hueco
#endif
}`;
const FRAG = `uniform sampler2D letra, mini; uniform vec4 sitio; uniform vec2 mide; uniform float alto, sube, halo, noche, conMini, barrido, brillo; uniform vec3 amarillo; varying vec3 vP;
void main(){
  vec2 s=vec2(atan(vP.x,-vP.z),vP.y/length(vP.xz))*${R.toFixed(2)}; s.y-=alto;
  float r=min(.05,min(mide.x,mide.y)); vec2 q=abs(s)-mide+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r, f=fwidth(d); vec3 c; float a=1.;
  if(d<0.){
    float borde=mix(-mide.y,mide.y,sube);
    #ifdef TAPA
      if(sube>0.&&s.y<borde) discard;
    #endif
    vec2 u=s/vec2(${(ANCHO * 2).toFixed(3)},${(ALTO * 2).toFixed(4)})+.5; u.y-=sube; c=texture2D(letra,u).rgb;
    vec2 m=(u-sitio.xy)/sitio.zw; if(conMini>.5&&m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.) c=texture2D(mini,m).rgb;
    c+=amarillo*(.5*exp(-abs(u.y-1.+barrido*1.3)*26.)*step(barrido,.99)+brillo); if(sube>0.) c+=amarillo*exp(-(s.y-borde)*45.);
    c=mix(c,amarillo,smoothstep(-.004-f,-.004,d));
  } else {
    float b=d-.03, m=1.-smoothstep(0.,f,b), h=halo*exp(-max(b,0.)*8.)*(1.-smoothstep(.1,.36,b)); c=mix(amarillo,vec3(.012,.013,.016),smoothstep(0.,.006+f,d)); c=mix(amarillo*h*.8,c,m); a=max(m,max(noche,h*.35));
    if(m<.001){ gl_FragColor=vec4(amarillo,1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*h*.6,a); return; }
  }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a);
}`;
const giroCorto = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Tele {
  constructor(escena) {
    const hoja = (w, h) => { const l = Object.assign(document.createElement('canvas'), { width: w, height: h }), t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; return [l.getContext('2d'), t]; };
    [this.d, this.letra] = hoja(W, H); this.letra.anisotropy = 4; [this.m, this.mini] = hoja(LADO, LADO); this.mini.generateMipmaps = false; this.mini.minFilter = THREE.LinearFilter;
    this.u = { letra: { value: this.letra }, mini: { value: this.mini }, sitio: { value: new THREE.Vector4(MINI.x / W, 1 - (MINI.y + MINI.l) / H, MINI.l / W, MINI.l / H) }, mide: { value: new THREE.Vector2(0.01, 0.01) }, amarillo: { value: new THREE.Color(C.amarillo) }, ...Object.fromEntries(['alto', 'sube', 'halo', 'noche', 'conMini', 'barrido', 'brillo'].map((k) => [k, { value: 0 }])) };
    const base = { uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false };
    const g = new THREE.PlaneGeometry(2 * ANCHO + 0.8, 2 * ALTO + 1.1, 28, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / R; p.setXYZ(i, Math.sin(x) * R, p.getY(i), -Math.cos(x) * R); }
    this.panel = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, transparent: true, depthWrite: false })); this.panel.renderOrder = 10;
    this.tapa = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), new THREE.ShaderMaterial({ ...base, defines: { TAPA: 1 }, side: THREE.BackSide })); this.tapa.renderOrder = -10; // después de las manos y antes que el taller
    this.panel.frustumCulled = this.tapa.frustumCulled = false; this.grupo = new THREE.Group(); this.grupo.add(this.panel, this.tapa); escena.add(this.grupo); this.ocultar();
  }
  ocultar() { this.grupo.visible = this.puesta = this.sigue = false; this.portal = null; this.mensaje = null; }
  encender() { this.t = this.luz = 0; this.puesta = false; this.portal = null; this.panel.visible = true; this.tapa.visible = false; const u = this.u; u.sube.value = u.noche.value = u.brillo.value = 0; u.barrido.value = 1; u.alto.value = -0.05; }
  poner(m) { this.mensaje = m; pintarPantalla(this.d, m); this.letra.needsUpdate = true; this.u.conMini.value = 1; this.u.barrido.value = 0; this.tDibujo = 0; this.cuadro = -1; this.dibujar(); }
  dibujar() { // 20 veces por segundo y en pequeño: casi no cuesta
    const n = Math.floor(this.tDibujo * 20); if (n === this.cuadro || !this.mensaje) return; this.cuadro = n; const d = this.m;
    d.fillStyle = FONDO; d.fillRect(0, 0, LADO, LADO); d.fillStyle = PANEL; d.beginPath(); d.roundRect(0, 0, LADO, LADO, 30); d.fill(); d.save(); DIBUJOS[this.mensaje.dibujo](d, this.tDibujo); d.restore(); this.mini.needsUpdate = true;
  }
  mover(punto, g) { punto(this.grupo.position); this.grupo.rotation.y += g; if (this.portal) this.portal.giro += g; } // las gafas han cambiado su origen
  // giro: hacia dónde queda el coche. Avisa al subir la persiana, al crecer y al acabar.
  abrir(giro, avisos) {
    if (!this.grupo.visible) this.encender(); this.mensaje = null; pintarPersiana(this.d); this.letra.needsUpdate = true; this.u.conMini.value = 0; this.u.barrido.value = 0;
    this.panel.visible = false; this.tapa.visible = true; this.portal = { giro, avisos, t: 0, paso: 0 }; this.grupo.visible = true;
  }
  cada(dt, cabeza, mira, agachado) {
    if (!cabeza || (!this.mensaje && !this.portal)) return; const u = this.u, g = this.grupo, P = this.portal;
    if (!this.puesta) { g.position.copy(cabeza); g.rotation.y = P ? P.giro : mira; this.puesta = g.visible = true; }
    this.luz += dt; u.barrido.value = Math.min(1, u.barrido.value + dt * 1.8); this.t += dt;
    // Se enciende como una tele: una línea que se abre
    if (!P || P.paso < 3) { u.mide.value.set(Math.max(0.01, ANCHO * suave(this.luz, 0.1, 0.45)), Math.max(0.006, ALTO * suave(this.luz, 0.4, 0.8))); u.brillo.value = 0.8 * (1 - suave(this.luz, 0.4, 1)); u.halo.value = suave(this.luz, 0.4, 1.2) * (0.4 + 0.08 * Math.sin(this.t * 1.7)); }
    const meta = P ? P.giro : mira, falta = giroCorto(meta - g.rotation.y), lejos = Math.hypot(cabeza.x - g.position.x, cabeza.z - g.position.z);
    if (P ? P.paso < 1 : !agachado) { // sigue a la persona con suavidad
      if (P || Math.abs(falta) > 0.55 || lejos > 0.5) this.sigue = true; if (Math.abs(falta) < 0.04 && lejos < 0.05) this.sigue = false;
      if (this.sigue) { const k = 1 - Math.exp(-dt * 4); g.rotation.y += falta * k; g.position.lerp(cabeza, k); }
      u.alto.value += ((P ? -0.05 : this.mensaje.alto || -0.05) - u.alto.value) * Math.min(1, dt * 3);
    }
    if (!P) { this.tDibujo += dt; return this.dibujar(); }
    P.t += dt; u.noche.value = Math.min(0.72, u.noche.value + dt * 0.6); const sigue = () => { P.paso++; P.t = 0; };
    if (P.paso === 0) { if (P.t > 1.6 && Math.abs(falta) < 0.06 && (Math.abs(giroCorto(P.giro - mira)) < 0.5 || P.t > 8)) { sigue(); P.avisos.sube?.(); } }
    else if (P.paso === 1) { u.sube.value = suave(P.t, 0, 1.7); if (P.t > 1.7) { u.sube.value = 1; sigue(); } }
    else if (P.paso === 2) { if (P.t > 1.3) { sigue(); P.avisos.crece?.(); } }
    else { const k = Math.min(1, P.t / 2.6), e = k * k * (3 - 2 * k), a0 = Math.atan(ALTO / R); u.mide.value.set(ANCHO + (Math.PI * R + 0.4 - ANCHO) * e, R * Math.tan(a0 + (Math.PI / 2 - 0.004 - a0) * e)); u.halo.value = 0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, k * 1.2)); if (k === 1) { const f = P.avisos.fin; this.ocultar(); f?.(); } }
  }
}
