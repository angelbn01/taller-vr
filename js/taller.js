// Todo lo que se ve del taller, a escala real. Ejes de "mundo": x a lo largo del coche (morro hacia -x),
// y arriba, z hacia el jugador. El origen es el centro del lado marcado; la zona ocupa z de 0 a "fondo".
import * as THREE from 'three';
import { Marta } from './marta.js';
import { COLORES } from './config.js';
import { PIEZA_NUEVA } from './contenido.js';
const SELLO = new URL(import.meta.url).search; // versión publicada: evita mezclar archivos viejos y nuevos

const V = THREE.Vector3, C = COLORES;
const caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cil = (r, h, n = 16, r2 = r, abierto = false) => new THREE.CylinderGeometry(r, r2, h, n, 1, abierto);
const cilZ = (r, h, n = 16, r2 = r, abierto = false) => cil(r, h, n, r2, abierto).rotateX(Math.PI / 2); // eje en z
export const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

// Junta muchas piezas en una sola malla con color por vértice: una llamada de dibujo.
export class Mezcla {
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
    return new THREE.Mesh(g, brillante(extra));
  }
}

function lienzo(w, h, dibujar) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  dibujar(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let texSombra;
export function sombra(w, d) { // sombra precalculada
  texSombra ??= lienzo(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); texSombra.userData.comun = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false }));
  m.position.y = 0.004; return m;
}

// ---------- Materiales ----------
// La luz del taller viene calculada de generar_taller.mjs: aquí no hay luces ni sombras que calcular, solo mostrarlas.
export const comunes = { env: { value: null }, conEnv: { value: 0 }, aSala: { value: new THREE.Matrix4() } }; // reflejo del taller y paso de la habitación al taller
const TONO = 'vec3 tono(vec3 x){return 1.-exp(-1.55*x);}\n';
const EN_SALA = 'uniform mat4 aSala; varying vec3 vP, vN, vO;', PONER_SALA = 'mat4 mS=aSala*modelMatrix; vP=(mS*vec4(position,1.)).xyz; vN=mat3(mS)*normal; vO=(aSala*vec4(cameraPosition,1.)).xyz;';
const LEER_ENV = 'uniform samplerCube env; uniform float conEnv; uniform mat4 aSala;\n';
let matSuelo, matMuros, matFijo, matLuz;
function materiales(luz, hormigon) {
  const crea = (brilla) => new THREE.ShaderMaterial({
    uniforms: { ...comunes, luz: { value: luz }, horm: { value: hormigon } }, vertexColors: true, defines: brilla ? { SUELO: 1 } : {},
    vertexShader: EN_SALA + 'varying vec3 vC; varying vec2 vL, vD; void main(){ vC=color.rgb; vL=uv; vD=abs(normal.y)>.5?position.xz:vec2(position.x+position.z,position.y); ' + PONER_SALA + ' gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D luz, horm; ${LEER_ENV} varying vec3 vC, vP, vN, vO; varying vec2 vL, vD; ${TONO}
      float junta(float x){ float d=abs(fract(x)-.5); return smoothstep(.5,.4965,d); }
      void main(){
        vec3 e=texture2D(luz,vL).rgb; e*=e*2.5; float d=texture2D(horm,vD/2.6).r/.8;
        #ifdef SUELO
          d=mix(1.,d*texture2D(horm,vD/7.3+.37).r/.8,.9); d*=.55+.45*junta(vP.x/2.75+.32)*junta(vP.z/2.3+.13);
          vec3 c=tono(vC*d*e), v=normalize(vP-vO), r=reflect(v,vec3(0.,1.,0.)); r.xz+=(d-1.)*.05;
          vec3 t=max((vec3(-5.,0.,-4.6)-vP)/r,(vec3(6.,4.05,4.6)-vP)/r); float k=min(min(t.x,t.y),t.z); // sitio de la sala que se refleja
          float f=.10+.62*pow(1.-clamp(-v.y,0.,1.),3.); vec3 g=textureCube(env,vP+r*k-vec3(.3,1.5,.6),2.2).rgb; c+=conEnv*f*g*clamp(d,.6,1.1)*(.35+.65*smoothstep(0.,.5,e.g));
        #else
          vec3 c=tono(vC*mix(1.,d,vC.r>.95&&vC.b<.1?.25:.8)*e);
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  matSuelo = crea(true); matMuros = crea(false); matFijo = new THREE.MeshBasicMaterial({ vertexColors: true }); matLuz = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const m of [matSuelo, matMuros, matFijo, matLuz]) m.userData.comun = true;
}
function materialCoche(map, brillo) { // pintura: color por la luz ya calculada, más el reflejo de la sala, mayor de refilón
  return new THREE.ShaderMaterial({
    uniforms: { ...comunes, map: { value: map }, brillo: { value: brillo } }, vertexColors: true,
    vertexShader: EN_SALA + 'varying vec3 vC; varying vec2 vU; void main(){ vC=color.rgb; vU=uv; ' + PONER_SALA + ' gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map, brillo; ${LEER_ENV} varying vec3 vC, vP, vN, vO; varying vec2 vU; ${TONO}
      void main(){
        vec3 e=vC*vC*2.5, n=normalize(vN), v=normalize(vP-vO); float b=texture2D(brillo,vU).r, f=pow(1.-clamp(dot(-v,n),0.,1.),4.);
        vec3 r=reflect(v,n), g=textureCube(env,r,b>.7?1.2:.3).rgb; float k=clamp(b*b*1.1+(.18+b)*f*.75,0.,.9), o=smoothstep(.02,.45,e.g);
        vec3 c=mix(tono(texture2D(map,vU).rgb*e),g,conEnv*k*o); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}
// Piezas que se mueven (rueda, freno, herramientas): luz sencilla y brillo solo en lo claro, que es lo metálico.
export function brillante(extra, cuero = false) {
  const m = lambert('#ffffff', { vertexColors: true, ...extra });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, comunes);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + EN_SALA).replace('#include <project_vertex>', '#include <project_vertex>\n' + PONER_SALA);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LEER_ENV + 'varying vec3 vP, vN, vO;').replace('#include <opaque_fragment>', `{ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.), v=normalize(vP-vO); float l=dot(vColor.rgb,vec3(.3,.6,.1)), f=pow(1.-clamp(dot(-v,n),0.,1.),4.), metal=smoothstep(.16,.5,l)*(1.-smoothstep(.12,.4,vColor.r-vColor.b));
      ${cuero ? 'outgoingLight+=conEnv*textureLod(env,reflect(v,n),5.).rgb*(.028+.12*f);' /* siempre difuso: si no, se ven los paneles del techo */ : 'outgoingLight=mix(outgoingLight, textureCube(env,reflect(v,n),1.6).rgb*(.35+.65*l), conEnv*(.45*metal+.16*f));'} }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (cuero ? 'cuero' : 'brillante'); return m;
}
// Se hace una vez, antes de entrar: una foto de la sala vacía en todas direcciones, para los reflejos.
export function capturarReflejos(renderer, T) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.05, 30, rt), padre = T.sala.parent, esc = new THREE.Scene();
  esc.add(T.sala, cam); T.sala.position.set(0, 0, 0); cam.position.set(0.3, 1.5, 0.6); comunes.conEnv.value = 0; comunes.env.value = null; comunes.aSala.value.identity();
  try { cam.update(renderer, esc); } finally { padre.add(T.sala); } comunes.env.value = rt.texture; comunes.conEnv.value = 1;
}

// ---------- Edificio ----------
function edificio() {
  const g = new THREE.Group(); for (const [id, geo] of Object.entries(modelo)) if (id.startsWith('sala_')) g.add(new THREE.Mesh(geo, matFijo));
  g.add(new THREE.Mesh(modelo.suelo, matSuelo), new THREE.Mesh(modelo.muros, matMuros), new THREE.Mesh(modelo.luces, matLuz)); return g;
}

// Marta: modelo suave hecho con generar_marta.py. Se carga una vez y se comparte entre partidas.
export let modelo = null; let logo = null;
let carga = null;
export const cargarRecursos = () => (carga ??= traer().catch((e) => { carga = null; throw e; }));
async function traer() {
  if (!logo) { const i = new Image(); i.src = 'img/logo.png'; await i.decode(); logo = i; }
  if (modelo) return;
  const nuevo = {}, imagen = async (u) => { const i = new Image(); i.src = u + SELLO; await i.decode(); return i; };
  const [foto, brillo, luz, hormigon] = await Promise.all([...['coche', 'coche_brillo', 'luz', 'hormigon'].map((n) => imagen(`modelos/${n}.jpg`)), ...['marta', 'coche', 'guante', 'taller', 'freno'].map((n) => leer(`modelos/${n}.bin`, nuevo))]);
  const tex = (i) => Object.assign(new THREE.Texture(i), { anisotropy: 4, needsUpdate: true }), map = tex(foto); map.colorSpace = THREE.SRGBColorSpace;
  const h = tex(hormigon); h.wrapS = h.wrapT = THREE.RepeatWrapping; h.anisotropy = 8; const l = tex(luz); l.anisotropy = 1; l.generateMipmaps = false; l.minFilter = THREE.LinearFilter; materiales(l, h);
  matCoche = materialCoche(map, tex(brillo)); matCoche.userData.comun = true; nuevo.coche.setAttribute('color', nuevo.cocheLuz);
  modelo = nuevo;
}
async function leer(url, destino) { // formato común de generar_marta.py y generar_coche.py
  const b = await (await fetch(url + SELLO)).arrayBuffer(), n = new DataView(b).getUint32(0, true), indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  for (const [id, { v, t, d, uv, uv2, crudo, huesos }] of Object.entries(indice)) {
    if (id[0] === '_') { destino[id] = indice[id]; continue; }
    let o = 4 + n + d; if (crudo) { destino[id] = new THREE.BufferAttribute(new Uint8Array(b.slice(o, o + v * 4)), 4, true); continue; } const g = new THREE.BufferGeometry(); g.userData.comun = true;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.slice(o, o += v * 12)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.slice(o, o += v * 4)), 4, true));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.slice(o, o += v * 8)), 2));
    else {
      const s = new Uint8Array(b.slice(o, o += v * 4)), c = new Float32Array(v * 3), k = new THREE.Color();
      for (let i = 0; i < v; i++) { k.setRGB(s[i * 4] / 255, s[i * 4 + 1] / 255, s[i * 4 + 2] / 255, THREE.SRGBColorSpace); c.set([k.r, k.g, k.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (/marta/.test(url)) g.setAttribute('gloss', new THREE.BufferAttribute(s.filter((_, i) => i % 4 === 3), 1, true));
    }
    if (huesos) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b.slice(o, o += v * 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b.slice(o, o += v * 4)), 4, true)); }
    if (uv2) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.slice(o, o += v * 8)), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(o, o + t * 6)), 1)); destino[id] = g;
  }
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

// ---------- Coche ----------
const RY = 0.36, ELEVADO = 0.79, ANCHO = 0.11; // radio de la rueda, altura del elevador y media anchura del neumático
let matCoche = null; export const texturasCoche = () => Object.assign(matCoche.uniforms.map.value, { ruido: matSuelo.uniforms.horm.value }); // para la frenada
function coche() {
  const g = new THREE.Group(), brazos = new THREE.Mesh(modelo.brazos, matFijo); g.add(new THREE.Mesh(modelo.coche, matCoche), new THREE.Mesh(modelo.ruedas, matFijo), brazos);
  // Volumen sencillo e invisible: basta para saber si la chapa tapa la foto
  const v = new Mezcla(); v.add(caja(0.33, 0.7, 1.86), C.negro, -0.63, 0.62, -0.97).add(caja(0.94, 0.26, 1.86), C.negro, 0, 0.96, -0.97).add(caja(3.3, 1.2, 1.86), C.negro, 2.14, 0.9, -0.97);
  const chasis = v.malla(); chasis.visible = false; g.add(chasis);
  return { grupo: g, chasis, brazos };
}

// ---------- Rueda, freno ----------
const PISADA = ANCHO * 1.7, FILAS = [44, 128, 212], SURCOS = FILAS.map((y) => (0.5 - y / 256) * PISADA); // surcos en el dibujo (de 256) y su sitio en la rueda: los círculos salen de aquí
function rueda() {
  const g = new THREE.Group(), R = RY;
  const bandas = [false, true].map((nueva) => { const t = lienzo(512, 256, (x) => { // arriba, cara exterior; abajo, interior (gastada)
    x.fillStyle = '#2b2c2f'; x.fillRect(0, 0, 512, 256);
    const d = x.createLinearGradient(0, 150, 0, 256); d.addColorStop(0, '#2f3033'); d.addColorStop(0.35, '#57585b'); d.addColorStop(1, '#6b6c6f'); if (!nueva) { x.fillStyle = d; x.fillRect(0, 150, 512, 106); }
    x.fillStyle = '#0a0a0b';
    for (let i = 0; i < 8; i++) { x.save(); x.translate(i * 64, 0); x.transform(1, 0, 0.35, 1, 0, 0); x.fillRect(0, 0, 9, 30); x.fillRect(20, 60, 7, 26); x.fillRect(48, 88, 6, 24); x.fillRect(10, 146, 6, 20); if (nueva) { x.fillRect(34, 170, 7, 28); x.fillRect(4, 226, 9, 30); } x.restore(); }
    FILAS.forEach((y, i) => { x.fillStyle = i === 2 && !nueva ? '#38393c' : '#070708'; x.fillRect(0, y - 8, 512, 16); x.fillStyle = i === 2 && !nueva ? '#7b7c80' : '#45474b'; x.fillRect(0, y - 10, 512, 2); x.fillRect(0, y + 8, 512, 2); });
  }); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 6; t.userData.comun = true; return t; });
  const pisada = new THREE.Mesh(cilZ(R, PISADA, 56, R, true), lambert('#ffffff', { map: bandas[0] }));
  const resto = new THREE.Mesh(modelo.rueda, brillante()); g.add(pisada, resto);
  // Tres puntos de medida en el borde delantero (-x), cada uno centrado en su surco
  const puntos = ['exterior', 'centro', 'interior'].map((id, i) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0026, 8, 28).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.interfaz }));
    o.position.set(-R - 0.002, 0, SURCOS[i]); o.userData = { id }; g.add(o); return o;
  });
  const tuercas = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.93, t = new THREE.Mesh(cilZ(0.011, 0.03, 6), brillante({ color: '#8f969d' })); t.position.set(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.096); g.add(t); tuercas.push(t); }
  return { grupo: g, pisada, bandas, resto, puntos, tuercas, R, SURCOS };
}

function freno(mm) {
  const g = new THREE.Group(), e = mm / 1000, D = 0.012, mat = brillante(); g.add(new THREE.Mesh(modelo.disco, mat));
  // Pinza: x radial hacia fuera, y tangente, z eje. Mira hacia delante y un poco arriba. Las pastillas van aparte porque su grosor cambia.
  const p = new THREE.Group(), k = new Mezcla(); p.rotation.z = Math.PI - 0.35; p.add(new THREE.Mesh(modelo.pinza, mat));
  for (const s of [1, -1]) k.add(caja(0.054, 0.104, 0.005), '#aeb4ba', 0.1215, 0, s * (D + e + 0.0025)).add(caja(0.016, 0.125, 0.005), '#aeb4ba', 0.1405, 0, s * (D + e + 0.0025));
  p.add(k.malla());
  const material = new THREE.Mesh(caja(0.05, 0.096, e), lambert('#3a2a22')); material.position.set(0.1225, 0, D + e / 2);
  const otro = material.clone(); otro.position.z *= -1; p.add(material, otro);
  const punto = new THREE.Object3D(); punto.position.set(0.148, 0, D + e / 2);
  const chapa = new THREE.Object3D(); chapa.position.set(0.148, 0.056, D + e + 0.0025);
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0018, 6, 20).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.interfaz })); anillo.position.copy(punto.position).x += 0.008; anillo.add(new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0032, 6, 24).rotateY(Math.PI / 2).translate(-0.0042, 0, 0), new THREE.MeshBasicMaterial({ color: C.negro }))); // por delante de la pinza, para que se vea entero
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
function herramienta(id, zPunta, y = 0, pantalla) {
  const g = new THREE.Group(), malla = new THREE.Mesh(modelo[id], brillante()), punta = new THREE.Object3D(); punta.position.set(0, y, zPunta); g.add(malla, punta);
  if (pantalla) g.add(pantalla.m);
  return { id, grupo: g, malla, punta, pantalla };
}
function herramientas() {
  return [
    herramienta('medidor', -0.112, 0, pantallita(0.038, 0.019, 0, 0.0125, 0.012)),
    herramienta('pistola', -0.187, 0.06),
    herramienta('galga', -0.126, 0, pantallita(0.026, 0.013, 0, 0.0085, 0.01)),
  ];
}
const COLOR_ETIQUETA = { verde: C.verde, ambar: '#e08a00', rojo: C.rojo };
export function etiqueta(id) {
  const g = new THREE.Group(), malla = new THREE.Mesh(caja(0.07, 0.05, 0.004), lambert(COLOR_ETIQUETA[id], { emissive: COLOR_ETIQUETA[id], emissiveIntensity: 0.25 })); g.add(malla);
  return { id, tipo: 'etiqueta', grupo: g, malla };
}
let matGuante = null; // las dos manos comparten material
export function guante(derecha, material) { // tres posturas: mano abierta, agarrando y señalando con el índice
  const g = new THREE.Group(); g.scale.x = derecha ? 1 : -1; let postura = 'mano', manos = null;
  g.userData.cerrar = (si, senala) => { postura = si ? 'puno' : senala ? 'indice' : 'mano'; if (manos) for (const k in manos) manos[k].visible = k === postura; };
  cargarRecursos().then(() => { const mat = material || (matGuante ??= brillante({}, true)); manos = Object.fromEntries(['mano', 'puno', 'indice'].map((k) => [k, new THREE.Mesh(modelo[k], mat)])); for (const k in manos) { g.add(manos[k]); manos[k].visible = k === postura; } }).catch(() => {});
  return g;
}

// ---------- Montaje ----------
const tuercasEnSitio = (r) => { for (const t of r.tuercas) t.userData.casa = t.position.clone(); };
// El taller es siempre el mismo; al cambiar la zona solo se mueven la columna, el carro y el soporte.
export function ajustarTaller(T, { ancho: w, fondo: d }) {
  T.ancho = w; T.fondo = d; const c = THREE.MathUtils.clamp, xc = (T.columnas = Math.max(1.35, w / 2 + 0.35)); T.columna.position.x = T.coche.brazos.position.x = xc; // la columna queda siempre fuera de la zona
  T.carro.position.set(c(w / 2 - 0.3, 0.44, 0.95), 0, 0.42); T.soporte.position.set(-c(w / 2 - 0.32, 0.42, 0.9), 0, c(d - 0.32, 0.85, 1.4));
}
export function situarTaller(T, zona) { T.grupo.position.copy(zona.a).addScaledVector(zona.u, zona.ancho / 2); T.grupo.rotation.set(0, Math.atan2(zona.n.x, zona.n.z), 0); }
export const orientarReflejos = (T) => { T.mundo.updateWorldMatrix(true, false); comunes.aSala.value.copy(T.mundo.matrixWorld).invert(); }; // si el taller se mueve, sus reflejos con él
export function frenoDe(T, mm) { // un freno por grosor de pastilla, ya fabricado
  if (!T.frenos[mm]) { T.frenos[mm] = freno(mm); T.frenos[mm].grupo.visible = false; T.buje.add(T.frenos[mm].grupo); }
  return T.frenos[mm];
}
// Para la comparación: enseña un momento la pieza nueva en el sitio de la gastada.
export function piezaNueva(T, que, si) {
  if (que === 'neumatico') T.rueda.pisada.material.map = T.rueda.bandas[si ? 1 : 0];
  else { const n = frenoDe(T, PIEZA_NUEVA.pastilla); n.anillo.visible = false; n.grupo.visible = si; T.freno.grupo.visible = !si; }
}
// Deja el taller como nuevo sin fabricar ni borrar nada: en las gafas, hacerlo en plena partida provoca parones.
export function renovarTaller(T, caso) {
  const suelto = (o, padre) => { padre.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); };
  suelto(T.rueda.grupo, T.buje); T.rueda.resto.material.emissive.set('#000'); T.aro.visible = false;
  T.rueda.tuercas.forEach((t) => { t.visible = true; t.position.copy(t.userData.casa); t.rotation.set(0, 0, 0); t.material.emissive.set('#000'); });
  T.rueda.puntos.forEach((p) => { p.material.color.set(C.interfaz); });
  for (const o of Object.values(T.cosas)) { suelto(o.grupo, o.casa); if (!o.tipo) o.malla.material.emissive.set('#000'); o.pantalla?.pon('-- mm'); }
  piezaNueva(T, 'neumatico', false); T.freno = frenoDe(T, caso.pastilla); for (const f of Object.values(T.frenos)) f.grupo.visible = f === T.freno;
}

export function crearTaller(zona, caso) {
  const grupo = new THREE.Group(), g = new THREE.Group(); grupo.add(g); // mundo (g) se mueve dentro del grupo para llevarte al mostrador
  const fijo = (id) => new THREE.Mesh(modelo[id], matFijo), sala = edificio(), columna = fijo('columna'); g.add(sala, columna);
  const c = coche(); c.grupo.position.z = 0.1; g.add(c.grupo); // la chapa queda justo en el lado marcado
  const buje = new THREE.Group(); buje.position.set(0, RY, -0.17); buje.rotation.y = THREE.MathUtils.degToRad(35); c.grupo.add(buje);
  const r = rueda(), f = freno(caso.pastilla); buje.add(r.grupo, f.grupo);

  // Dentro de la zona: carro a la derecha y soporte atrás a la izquierda, siempre al alcance
  const car = new THREE.Group(); car.rotation.y = -0.25; car.add(fijo('carro'), sombra(0.9, 0.7)); g.add(car);
  const so = new THREE.Group(); so.rotation.y = Math.PI - 0.5; so.add(fijo('soporte'), sombra(0.9, 0.7)); g.add(so);
  const hueco = new THREE.Object3D(); hueco.position.set(0, 0.36 + RY + 0.02, 0); so.add(hueco);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(RY + 0.03, 0.009, 8, 48), new THREE.MeshBasicMaterial({ color: C.interfaz })); aro.visible = false; hueco.add(aro); // dónde va la rueda

  const cosas = {}, casas = { medidor: [-0.17, 0.882, -0.06, 0.3], pistola: [0.0, 0.978, -0.02, 0.2], galga: [0.16, 0.879, -0.06, -0.3] };
  for (const h of herramientas()) cosas[h.id] = h;
  ['verde', 'ambar', 'rojo'].forEach((id, i) => { cosas[id] = etiqueta(id); casas[id] = [-0.12 + i * 0.12, 0.905, 0.135, 0]; });
  for (const [id, [x, y, z, ry]] of Object.entries(casas)) {
    const o = cosas[id]; o.casa = new THREE.Object3D(); o.casa.position.set(x, y, z);
    o.casa.rotation.set(o.tipo ? -0.6 : id === 'pistola' ? 0 : 0, ry, 0);
    car.add(o.casa); o.casa.add(o.grupo);
  }

  const m = new Marta(matSuelo.uniforms.horm.value); m.grupo.position.set(3.7, 0, 1.55); m.grupo.rotation.y = -Math.PI / 2 - 0.25; g.add(m.grupo);

  tuercasEnSitio(r);
  const T = { grupo, mundo: g, frenos: { [caso.pastilla]: f }, sala, coche: c, columna, buje, rueda: r, freno: f, carro: car, soporte: so, hueco, aro, cosas, marta: m, ELEVADO };
  ajustarTaller(T, zona); situarTaller(T, zona); return T;
}

// Rejilla amarilla que aparece al acercarse al borde de la zona.
export function crearRejilla(w, d) {
  const g = new THREE.Group(), lados = [];
  const lado = (largo, x, z, ry) => {
    const p = [];
    for (let i = 0; i <= 8; i++) { const a = -largo / 2 + (largo * i) / 8; p.push(a, 0, 0, a, 2, 0); }
    for (let i = 0; i <= 8; i++) p.push(-largo / 2, i / 4, 0, largo / 2, i / 4, 0);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: C.amarillo, transparent: true, opacity: 0 })); l.position.set(x, 0, z); l.rotation.y = ry; l.visible = false; l.renderOrder = 999; g.add(l); lados.push(l);
  };
  lado(w, 0, d, 0); lado(d, -w / 2, d / 2, Math.PI / 2); lado(d, w / 2, d / 2, Math.PI / 2); lado(w, 0, 0, 0);
  g.userData.cada = (p) => { // el lado del coche avisa más tarde: ahí hay que trabajar cerca
    [d - p.z, p.x + w / 2, w / 2 - p.x, p.z + 0.2].forEach((dist, i) => { const o = THREE.MathUtils.clamp((0.3 - dist) / 0.2, 0, 1); lados[i].visible = o > 0; lados[i].material.opacity = o; });
  };
  return g;
}
