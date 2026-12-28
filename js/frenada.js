// La frenada: al terminar, el taller se convierte en una calle mojada de noche y dos coches iguales frenan delante de la persona, a tamaño real.
// Uno lleva los neumáticos en el límite legal y el otro nuevos. Los metros son los de FRENADA, en contenido.js: salen de un ensayo publicado.
// Ejes: la persona está en el origen y mira hacia -z; los coches llegan por la derecha (+x) y van hacia -x.
import * as THREE from 'three';
import { COLORES as C } from './config.js';
import { FRENADA } from './contenido.js';
import { modelo, texturasCoche, logoEnLinea, Mezcla } from './taller.js';
import { audio, hablar, hablando, callar, sonido } from './sonido.js';

const V = THREE.Vector3, SUELO = -0.1, MORRO = 0.83; // la calzada queda un poco por debajo de la acera
const PARA = 2.3, LINEA = PARA + FRENADA.nuevo, V0 = FRENADA.velocidad / 3.6; // dónde se detiene el morro del nuevo y dónde empiezan a frenar los dos
const CARRIL = { gastado: -2.75, nuevo: -6.25 };
export const velocidadAlPasar = Math.round((FRENADA.velocidad * Math.sqrt(1 - FRENADA.nuevo / FRENADA.gastado)) / 5) * 5; // a cuánto va el gastado donde el nuevo ya se ha parado
const FAROLAS = [[-10, 5.6, -1.2], [7, 5.6, -10.4], [25, 5.6, -1.2]], suave = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b), num = (x) => x.toFixed(1).replace('.', ',');
const hoja = (w, h, dibuja) => { const l = Object.assign(document.createElement('canvas'), { width: w, height: h }), d = l.getContext('2d'), t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; dibuja?.(d); return Object.assign(t, { d }); };
// Avance del morro: velocidad constante hasta la línea y después frenada uniforme hasta los metros del ensayo
function marcha(t, antes, metros) {
  const t1 = antes / V0, a = (V0 * V0) / (2 * metros), dur = V0 / a; if (t < t1) return { x: LINEA + antes - V0 * t, v: V0, frena: false, fin: false };
  const u = Math.min(dur, t - t1); return { x: LINEA - V0 * u + (a * u * u) / 2, v: V0 - a * u, frena: true, fin: u >= dur };
}

// ---------- Materiales de noche: luz de tres farolas calculada en el dibujo, sin sombras ----------
const NIEBLA = 'vec3(.012,.018,.034)';
const F = FAROLAS.map((f) => `vec3(${f.map((x) => x.toFixed(2)).join(',')})`), farola = (n) => F.map((f) => `{ vec3 d=${f}-vP; float q=dot(d,d); l+=vec3(1.,.72,.42)*max(dot(${n},d)/sqrt(q),0.)*26./(9.+q); }`).join('');
const comun = { aCalle: { value: new THREE.Matrix4() }, tiempo: { value: 0 } };
const VERT = `uniform mat4 aCalle; varying vec3 vP, vN, vO, vC; varying vec2 vU; void main(){ mat4 m=aCalle*modelMatrix; vP=(m*vec4(position,1.)).xyz; vN=normalize(mat3(m)*normal); vO=(aCalle*vec4(cameraPosition,1.)).xyz;
  if(ESPEJO>.5){ vP.y=${(2 * SUELO).toFixed(2)}-vP.y; vN.y=-vN.y; vO.y=${(2 * SUELO).toFixed(2)}-vO.y; }
  vC=color.rgb; vU=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`;
function matNoche(espejo, { map, freno, base = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...comun, map: { value: map || null }, freno: freno || { value: 0 } }, vertexColors: true, defines: { ESPEJO: espejo ? '1.' : '0.', ...(map ? { CHAPA: 1 } : {}) }, vertexShader: VERT,
    fragmentShader: `uniform sampler2D map; uniform float freno; varying vec3 vP, vN, vO, vC; varying vec2 vU;
      void main(){ vec3 n=normalize(vN), v=normalize(vP-vO), l=vec3(.13,.155,.225)*(.7+.3*n.y); ${farola('n')}
        #ifdef CHAPA
          vec3 b=texture2D(map,vU).rgb, e=vC*vC*2.5; float s=clamp(dot(e,vec3(.33))*1.3,0.,1.)*.4+.6;
        #else
          vec3 b=vC*${base.toFixed(2)}; float s=1.;
        #endif
        vec3 c=b*l*s, r=reflect(v,n); float f=pow(1.-clamp(dot(-v,n),0.,1.),3.);
        #ifdef CHAPA
          c+=(.05+.5*f)*mix(vec3(.02,.03,.055),vec3(.34,.24,.15),exp(-abs(r.y-.12)*7.))*s; // reflejo de la calle
          for(int i=0;i<3;i++){ vec3 p=i==0?${F[0]}:i==1?${F[1]}:${F[2]}; c+=vec3(1.,.75,.45)*.9*pow(max(dot(r,normalize(p-vP)),0.),220.); }
          float rojo=smoothstep(.12,.3,b.r-b.g*2.2); c=mix(c,vec3(1.,.05,.03)*(.35+1.5*freno),rojo);
        #endif
        c=mix(${NIEBLA},c,exp(-length(vP-vO)*.011)); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}
function matCalzada(ruido) {
  return new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...comun, ruido: { value: ruido }, morros: { value: new THREE.Vector2(200, 200) }, bandas: { value: 0 } },
    vertexShader: 'uniform mat4 aCalle; varying vec3 vP, vO; void main(){ vP=(aCalle*modelMatrix*vec4(position,1.)).xyz; vO=(aCalle*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D ruido; uniform vec2 morros; uniform float bandas; varying vec3 vP, vO;
      float raya(float x,float a,float b){ float f=fwidth(x)+.004; return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x)); }
      void main(){ vec3 n=vec3(0.,1.,0.), l=vec3(.05,.065,.11); ${farola('n')} vec2 p=vP.xz; float g=texture2D(ruido,p/1.7).r, h=texture2D(ruido,p/9.).r, agua=smoothstep(.42,.72,h);
        vec3 c=vec3(.085,.09,.1)*(.55+.9*g); float pinta=0.;
        pinta=max(pinta,raya(p.x,-1.8,1.8)*step(.5,fract(p.y/1.0))*raya(p.y,-8.75,-1.75)); // paso de peatones
        pinta=max(pinta,raya(p.y,-5.47,-5.33)*step(.45,fract(p.x/6.))*step(3.,abs(p.x))); pinta=max(pinta,raya(p.y,-1.78,-1.66)*step(2.2,abs(p.x))); pinta=max(pinta,raya(p.y,-8.94,-8.82)*step(2.2,abs(p.x)));
        c=mix(c,vec3(1.),pinta*(.7+.3*g)); c=mix(c,vec3(.95,.72,.02),raya(p.x,${(LINEA - 0.25).toFixed(2)},${(LINEA + 0.25).toFixed(2)})*raya(p.y,-8.8,-1.8)); c*=l;
        float cerca=raya(p.y,-4.95,-2.45)*raya(p.x,morros.x,${LINEA.toFixed(2)}), lejos=raya(p.y,-8.45,-5.95)*raya(p.x,morros.y,${LINEA.toFixed(2)}), demas=step(p.x,${PARA.toFixed(2)});
        c=mix(c,vec3(.75,.03,.02),cerca*bandas*mix(.3,.85,demas)); c=mix(c,vec3(.02,.42,.14),lejos*bandas*.4);
        vec3 v=normalize(vP-vO), r=reflect(v,n); vec2 rr=normalize(r.xz); float rh=r.y/length(r.xz);
        for(int i=0;i<3;i++){ vec3 d=(i==0?${F[0]}:i==1?${F[1]}:${F[2]})-vP; float q=length(d.xz), a=(rr.x*d.z-rr.y*d.x)/q, e=rh-d.y/q; c+=step(0.,dot(rr,d.xz))*vec3(1.,.66,.32)*.55*exp(-a*a*260.-e*e*2.2)*(.35+g*.9); }
        float f=pow(1.-clamp(-v.y,0.,1.),2.), a=clamp(1.-.3*agua-.42*f-.12*(g-.5)*(1.-f),.5,.97); a=mix(a,1.,pinta*.55); a=mix(a,1.,cerca*demas*bandas*.6);
        c=mix(${NIEBLA},c,exp(-length(vP-vO)*.011)); gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  });
}

// ---------- La escena ----------
export class Frenada {
  constructor(escena) {
    const tx = texturasCoche(), G = (this.grupo = new THREE.Group()); G.visible = false; escena.add(G); this.coches = {}; this.activa = false; this.turno = 0;
    // Cielo con la ciudad al fondo: por debajo del horizonte va del revés, y así se refleja en el agua
    const ciudad = hoja(2048, 256, (d) => {
      const c = d.createLinearGradient(0, 0, 0, 256); c.addColorStop(0, '#03060d'); c.addColorStop(0.6, '#0b1424'); c.addColorStop(1, '#33303a'); d.fillStyle = c; d.fillRect(0, 0, 2048, 256);
      let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let x = 0; x < 2048; ) { const w = 40 + az() * 80, h = 50 + az() * 120; d.fillStyle = `rgb(${8 + az() * 8},${11 + az() * 8},${19 + az() * 9})`; d.fillRect(x, 256 - h, w, h); for (let y = 262 - h; y < 250; y += 9) for (let k = x + 5; k < x + w - 6; k += 8) if (az() > 0.72) { d.fillStyle = az() > 0.3 ? '#8a6a3a' : '#56667c'; d.fillRect(k, y, 3, 4); } x += w + az() * 10; }
    }); ciudad.wrapS = THREE.RepeatWrapping; ciudad.repeat.x = 2;
    const cil = new THREE.CylinderGeometry(75, 75, 60, 32, 2, true), uv = cil.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, Math.abs(cil.attributes.position.getY(i)) / 30);
    const cielo = new THREE.Mesh(cil, new THREE.MeshBasicMaterial({ map: ciudad, side: THREE.BackSide })), tapa = new THREE.Mesh(new THREE.SphereGeometry(90, 16, 10), new THREE.MeshBasicMaterial({ color: '#03060d', side: THREE.BackSide })); G.add(tapa, cielo);
    // La acera de la persona y la de enfrente
    const acera = new Mezcla(); acera.add(new THREE.BoxGeometry(200, 0.3, 14), '#5a5d63', 20, -0.15, 5.5).add(new THREE.BoxGeometry(200, 0.02, 0.18), '#a5a8ad', 20, -0.002, -1.42).add(new THREE.BoxGeometry(200, 0.3, 4), '#55585e', 20, -0.15, -11.1); const suelo = acera.malla(); suelo.material = this.conUv(suelo.geometry, matNoche(false)); G.add(suelo);
    // Todo lo que se refleja se hace dos veces: la segunda, del revés y por debajo de la calzada
    const fachada = this.fachada(), postes = new Mezcla(); for (const [x, y, z] of FAROLAS) { const s = z > -5 ? -1 : 1; postes.add(new THREE.CylinderGeometry(0.05, 0.08, y, 8), '#4c5057', x, y / 2, z - s * 1.2 + (z > -5 ? 0 : -0.2)).add(new THREE.BoxGeometry(0.06, 0.06, 1.3), '#4c5057', x, y + 0.02, z - s * 0.6).add(new THREE.BoxGeometry(0.28, 0.07, 0.6), '#33363b', x, y + 0.03, z); }
    const poste = postes.malla().geometry, halo = hoja(64, 64, (d) => { const g = d.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); d.fillStyle = g; d.fillRect(0, 0, 64, 64); }); this.halo = halo;
    const rueda = new Mezcla(), mr = modelo.rueda.index, mp = modelo.rueda.attributes; // llanta y banda de rodadura, en una sola pieza
    { const g = new THREE.BufferGeometry(), n = mp.normal, k = mp.position.count, nn = new Float32Array(k * 3); for (let i = 0; i < k; i++) nn.set([n.getX(i), n.getY(i), n.getZ(i)], i * 3); g.setAttribute('position', mp.position); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(mr); rueda.add(g, '#fff'); const c = mp.color; for (let i = 0; i < mr.count; i++) { const v = mr.getX(i); rueda.c.splice(i * 3, 3, c.getX(v), c.getY(v), c.getZ(v)); } rueda.add(new THREE.CylinderGeometry(0.352, 0.352, 0.2, 28, 1, true).rotateX(Math.PI / 2), '#26272a'); }
    const geoRueda = rueda.malla().geometry;
    const ruedas = modelo.ruedas.clone(), p = ruedas.attributes.position, ix = [...ruedas.index.array], quedan = []; for (let i = 0; i < ix.length; i += 3) if (!(p.getX(ix[i]) > 2 && p.getZ(ix[i]) > -0.6)) quedan.push(ix[i], ix[i + 1], ix[i + 2]); ruedas.setIndex(quedan); // la trasera de este lado gira: va aparte
    for (const g of [ruedas, geoRueda, poste]) this.conUv(g);
    const frenos = { gastado: { value: 0 }, nuevo: { value: 0 } }; this.frenos = frenos;
    for (const esp of [false, true]) {
      const g = new THREE.Group(); if (esp) { g.scale.y = -1; g.position.y = 2 * SUELO; } G.add(g); const goma = matNoche(esp, { base: 0.9 }), brillo = (color, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: halo, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: esp ? 0.7 : 1 })); m.renderOrder = esp ? 1 : 3; return m; };
      const f = new THREE.Mesh(fachada.geometry, fachada.material); f.position.copy(fachada.position); g.add(f, new THREE.Mesh(poste, goma)); for (const [x, y, z] of FAROLAS) { const b = brillo('#ffb668', 1.9, 1.9); b.position.set(x, y - 0.03, z); g.add(b); (this.miran ??= []).push(b); }
      for (const id of ['gastado', 'nuevo']) {
        const c = new THREE.Group(), giran = []; c.position.set(0, SUELO, CARRIL[id]); c.add(new THREE.Mesh(modelo.coche, matNoche(esp, { map: tx, freno: frenos[id] })), new THREE.Mesh(ruedas, goma));
        for (const x of [0, 3.01]) { const r = new THREE.Group(); r.position.set(x, 0.36, -0.17); r.add(new THREE.Mesh(geoRueda, goma)); c.add(r); giran.push(r); }
        const faros = [-0.35, -1.6].map((z) => { const b = brillo('#dfeaff', 1.1, 0.8); b.position.set(-0.86, 0.73, z); b.rotation.y = -Math.PI / 2; c.add(b); this.miran.push(b); return b; }), pilotos = [-0.3, -1.65].map((z) => { const b = brillo('#ff2014', 1.3, 0.9); b.position.set(3.9, 0.88, z); c.add(b); this.miran.push(b); return b; });
        g.add(c); (this.coches[id] ??= []).push({ c, giran, faros, pilotos });
      }
    }
    // Haz de los faros sobre el asfalto
    const haz = hoja(128, 64, (d) => { const g = d.createLinearGradient(128, 0, 0, 0); g.addColorStop(0, 'rgba(210,225,255,.75)'); g.addColorStop(1, 'rgba(210,225,255,0)'); d.fillStyle = g; d.beginPath(); d.moveTo(128, 20); d.lineTo(0, 0); d.lineTo(0, 64); d.lineTo(128, 44); d.fill(); }); this.haces = {};
    for (const id of ['gastado', 'nuevo']) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haz, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 })); m.renderOrder = 3; m.position.set(0, SUELO + 0.012, CARRIL[id] - 1); G.add(m); this.haces[id] = m; }
    this.calzada = new THREE.Mesh(new THREE.PlaneGeometry(190, 7.65).rotateX(-Math.PI / 2).translate(25, SUELO, -5.325), matCalzada(tx.ruido)); this.calzada.renderOrder = 2; G.add(this.calzada);
    // Conos sobre el paso de peatones
    const cono = new Mezcla().add(new THREE.CylinderGeometry(0.02, 0.13, 0.5, 14), '#ff5a14', 0, 0.27, 0).add(new THREE.CylinderGeometry(0.066, 0.092, 0.12, 14), '#f4f4f4', 0, 0.3, 0).add(new THREE.BoxGeometry(0.34, 0.03, 0.34), '#d9480f', 0, 0.015, 0).malla().geometry; this.conUv(cono); const matCono = matNoche(false, { base: 1.6 });
    this.conos = [-3.1, -3.75, -4.4].map((z, i) => { const m = new THREE.Mesh(cono, matCono); G.add(m); return { m, z, x: [0.4, -0.5, 0.3][i], v: new V(), g: new V() }; });
    // Lluvia alrededor de la persona y agua que levantan las ruedas
    const n = 420, pos = new Float32Array(n * 6), cola = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 0.7 + Math.random() * 7, x = Math.cos(a) * r, z = Math.sin(a) * r, y = Math.random() * 5; pos.set([x, y, z, x, y, z], i * 6); cola[i * 2 + 1] = 0.16 + Math.random() * 0.1; }
    const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gl.setAttribute('cola', new THREE.BufferAttribute(cola, 1));
    this.lluvia = new THREE.LineSegments(gl, new THREE.ShaderMaterial({ uniforms: comun, transparent: true, depthWrite: false, vertexShader: 'attribute float cola; uniform float tiempo; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-tiempo*7.5,5.)-.1+cola; a=cola>0.?0.:1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.62,.7,.85,.05+.26*a); }' })); this.lluvia.frustumCulled = false; this.lluvia.renderOrder = 4; G.add(this.lluvia);
    const k = 130; this.gotas = { i: 0, vida: new Float32Array(k), v: new Float32Array(k * 3), p: new Float32Array(k * 3).fill(-50) }; const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(this.gotas.p, 3));
    this.agua = new THREE.Points(gp, new THREE.PointsMaterial({ map: halo, color: '#9fb0c8', size: 0.75, transparent: true, opacity: 0.2, depthWrite: false })); this.agua.frustumCulled = false; this.agua.renderOrder = 4; G.add(this.agua);
    // Rótulos: uno sobre cada coche y el resultado enfrente
    this.rotulos = {}; for (const id of ['gastado', 'nuevo']) { const t = hoja(512, 256), m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false })); m.renderOrder = 6; G.add(m); this.rotulos[id] = { m, t, dice: '' }; }
    const t = hoja(1280, 560); this.cartel = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 2.144), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false })); this.cartel.renderOrder = 5; this.cartel.position.set(-0.5, 2.55, -7.4); this.cartel.rotation.x = 0.08; this.cartel.visible = false; this.tCartel = t; G.add(this.cartel);
    this.negro = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10), new THREE.MeshBasicMaterial({ color: '#000', side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, opacity: 0 })); this.negro.renderOrder = 997; this.negro.frustumCulled = false; this.negro.visible = false; escena.add(this.negro);
    this.pintarCartel(); for (const id of ['gastado', 'nuevo']) this.rotular(id, FRENADA.velocidad, false); this.colocar(-1);
  }
  conUv(g, m) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return m; }
  fachada() { // los edificios de enfrente, con el taller encendido en el centro
    const t = hoja(2048, 256, (d) => {
      d.fillStyle = '#0c0f16'; d.fillRect(0, 0, 2048, 256); let s = 11; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let x = 0; x < 2048; x += 128) { if (x === 1024 || x === 896 || x === 1152) continue; d.fillStyle = `rgb(${15 + az() * 9},${17 + az() * 9},${24 + az() * 9})`; d.fillRect(x, 0, 126, 256); for (let y = 12; y < 150; y += 46) for (let k = 14; k < 110; k += 36) { d.fillStyle = az() > 0.62 ? ['#b98a48', '#d0a767', '#7f93ad'][Math.floor(az() * 3)] : '#07090d'; d.fillRect(x + k, y, 20, 30); } d.fillStyle = az() > 0.5 ? '#2b2f38' : '#5e4a2c'; d.fillRect(x + 10, 178, 106, 78); }
      d.fillStyle = '#15171b'; d.fillRect(896, 0, 384, 256); d.fillStyle = C.amarillo; d.fillRect(896, 92, 384, 9); logoEnLinea(d, 930, 46, 22); for (const x of [914, 1040, 1166]) { const g = d.createLinearGradient(0, 118, 0, 256); g.addColorStop(0, '#fff4d8'); g.addColorStop(1, '#8a8069'); d.fillStyle = g; d.fillRect(x, 118, 102, 138); d.fillStyle = 'rgba(20,22,26,.55)'; for (let y = 142; y < 256; y += 24) d.fillRect(x, y, 102, 2); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(76, 9.5), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); m.position.set(-2.3, 4.75, -13); return m;
  }
  rotular(id, v, fin) {
    const r = this.rotulos[id], dice = fin ? 'fin' : String(Math.round(v / 2) * 2); if (r.dice === dice) return; r.dice = dice; const d = r.t.d, malo = id === 'gastado', color = malo ? C.rojo : C.verde; d.clearRect(0, 0, 512, 256); d.fillStyle = 'rgba(18,20,24,.92)'; d.beginPath(); d.roundRect(4, 4, 504, 248, 34); d.fill(); d.fillStyle = color; d.beginPath(); d.roundRect(4, 4, 504, 78, [34, 34, 0, 0]); d.fill();
    d.textAlign = 'center'; d.fillStyle = '#fff'; d.font = '700 38px Montserrat'; d.fillText(malo ? `Gastado · ${num(FRENADA.mmGastado)} mm` : `Nuevo · ${FRENADA.mmNuevo} mm`, 256, 57); d.font = '800 112px Montserrat'; const n = fin ? num(FRENADA[id]) : dice, w = d.measureText(n).width; d.font = '700 40px Inter'; const u = fin ? ' metros' : ' km/h', wu = d.measureText(u).width; d.textAlign = 'left'; d.fillStyle = '#c9cdd3'; d.fillText(u, 256 - (w + wu) / 2 + w, 206); d.fillStyle = fin ? (malo ? '#ff8a80' : '#7ddc9f') : '#fff'; d.font = '800 112px Montserrat'; d.fillText(n, 256 - (w + wu) / 2, 206); r.t.needsUpdate = true;
  }
  pintarCartel() {
    const d = this.tCartel.d, mas = Math.round(FRENADA.gastado - FRENADA.nuevo); d.fillStyle = 'rgba(18,20,24,.94)'; d.beginPath(); d.roundRect(4, 4, 1272, 552, 44); d.fill(); d.fillStyle = C.amarillo; d.beginPath(); d.roundRect(60, 60, 14, 214, 7); d.fill();
    d.textAlign = 'left'; d.fillStyle = C.amarillo; d.font = '800 210px Montserrat'; d.fillText(`+${mas} m`, 104, 246); d.fillStyle = '#fff'; d.font = '700 50px Montserrat'; d.fillText('más para', 760, 150); d.fillText('poder pararse', 760, 214);
    d.font = '600 47px Inter'; d.fillText('Donde el nuevo ya está parado,', 62, 366); d.fillText(`el gastado todavía va a unos ${velocidadAlPasar} km/h.`, 62, 426); d.fillStyle = '#a9aeb6'; d.font = '400 32px Inter'; d.fillText(FRENADA.fuente, 62, 508); this.tCartel.needsUpdate = true;
  }

  // ---------- Movimiento ----------
  colocar(t, antes = 60) {
    this.fin = true; for (const id of ['gastado', 'nuevo']) {
      const s = marcha(Math.max(0, t), antes, FRENADA[id]), cabeceo = s.fin ? 0 : s.frena ? 0.022 : 0; this[id] = s; if (!s.fin) this.fin = false; this.frenos[id].value = s.frena ? 1 : 0;
      for (const { c, giran, faros, pilotos } of this.coches[id]) { c.position.x = s.x + MORRO; c.rotation.z += (cabeceo - c.rotation.z) * 0.15; for (const r of giran) r.rotation.z = -s.x / 0.36; for (const b of pilotos) b.material.opacity = s.frena ? 0.95 : 0.28; for (const b of faros) b.material.opacity = 0.9; }
      this.haces[id].position.x = s.x - 4.4;
    }
    const u = this.calzada.material.uniforms; u.morros.value.set(this.gastado.frena ? this.gastado.x : 200, this.nuevo.frena ? this.nuevo.x : 200); u.bandas.value = this.gastado.frena ? 1 : 0;
  }
  reponer() { for (const c of this.conos) { c.m.position.set(c.x, SUELO, c.z); c.m.rotation.set(0, c.z, 0); c.suelto = false; } this.gotas.p.fill(-50); this.gotas.vida.fill(0); }
  piezas(dt) { // conos que saltan y agua de las ruedas; dt ya va a la velocidad de la escena
    for (const c of this.conos) {
      const p = c.m.position; if (!c.suelto && this.gastado.x < c.x + 0.15 && this.gastado.v > 0) { c.suelto = true; const v = this.gastado.v; c.v.set(-v * (1 + Math.random() * 0.35), 2.6 + Math.random() * 2, -0.4 - Math.random() * 1.6); c.g.set(Math.random() * 9, 4, 8 + Math.random() * 8); this.golpe?.(); }
      if (c.suelto) { p.addScaledVector(c.v, dt); c.v.y -= 9.8 * dt; c.m.rotation.x += c.g.x * dt; c.m.rotation.z += c.g.z * dt; if (p.y < SUELO + 0.1) { p.y = SUELO + 0.1; c.v.y = Math.abs(c.v.y) * 0.35; const k = Math.exp(-dt * 5); c.v.x *= k; c.v.z *= k; c.g.multiplyScalar(k); } }
    }
    const G = this.gotas; for (const id of ['gastado', 'nuevo']) { const s = this[id]; this.debe = (this.debe || 0) + dt * s.v * 2.4; while (this.debe > 1) { this.debe--; const i = (G.i = (G.i + 1) % G.vida.length), tras = Math.random() > 0.5; G.p.set([s.x + MORRO + (tras ? 3.3 : 0.3), SUELO + 0.12, CARRIL[id] - (Math.random() > 0.4 ? 0.1 : 1.8)], i * 3); G.v.set([-s.v * (0.35 + Math.random() * 0.3), 0.8 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6], i * 3); G.vida[i] = 0.7; } }
    for (let i = 0; i < G.vida.length; i++) { if (G.vida[i] <= 0) continue; G.vida[i] -= dt; if (G.vida[i] <= 0) { G.p[i * 3 + 1] = -50; continue; } for (let k = 0; k < 3; k++) G.p[i * 3 + k] += G.v[i * 3 + k] * dt; G.v[i * 3 + 1] -= 4.5 * dt; } this.agua.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- Sonido: motor y agua de cada coche, por el lado por el que viene ----------
  sonar() {
    const x = audio(), t = x.currentTime, sale = (this.sale = x.createGain()); sale.gain.setValueAtTime(0, t); sale.gain.linearRampToValueAtTime(1, t + 1.2); sale.connect(x.destination); const b = (this.ruido ??= (() => { const b = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })()), fuentes = (this.fuentes = []);
    const suena = (tipo, f, q) => { const s = x.createBufferSource(), k = x.createBiquadFilter(), g = x.createGain(); s.buffer = b; s.loop = true; k.type = tipo; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g); s.start(0, Math.random()); fuentes.push(s); return { k, g }; };
    const ll = suena('highpass', 2600, 0.3); ll.g.gain.value = 0.022; ll.g.connect(sale);
    this.voces = {}; for (const id of ['gastado', 'nuevo']) { const pan = x.createStereoPanner(), rueda = suena('bandpass', 700, 0.5), o = x.createOscillator(), go = x.createGain(), chilla = suena('bandpass', 1450, 9); o.type = 'sawtooth'; o.frequency.value = 60; const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; go.gain.value = 0; o.connect(f).connect(go).connect(pan); o.start(); fuentes.push(o); rueda.g.connect(pan); chilla.g.connect(pan); pan.connect(sale); this.voces[id] = { pan, rueda, o, go, chilla }; }
    this.golpe = () => sonido.golpe();
  }
  mezclar(ojo, derecha, ritmo) {
    if (!this.sale) return; const t = audio().currentTime; for (const id of ['gastado', 'nuevo']) { const s = this[id], v = this.voces[id], d = this.d.set(s.x + 2.3, 0.5, CARRIL[id] - 0.9).sub(ojo), l = d.length(), k = s.v / V0, cerca = 1 / (1 + (l / 5) ** 1.5), va = ritmo ? 1 : 0.25;
      v.pan.pan.setTargetAtTime(THREE.MathUtils.clamp(d.dot(derecha) / l, -0.9, 0.9), t, 0.04); v.rueda.g.gain.setTargetAtTime(0.75 * k * cerca * va, t, 0.05); v.rueda.k.frequency.setTargetAtTime((350 + 900 * k) * (ritmo < 1 ? 0.45 : 1), t, 0.05); v.go.gain.setTargetAtTime((0.05 + 0.16 * k) * cerca, t, 0.06); v.o.frequency.setTargetAtTime((38 + 75 * (s.frena ? k * 0.7 : ritmo ? k : 0)) * (ritmo && ritmo < 1 ? 0.6 : 1), t, 0.06); v.chilla.g.gain.setTargetAtTime(s.frena && s.v > 0.4 ? (id === 'gastado' ? 1.5 : 0.7) * cerca * (0.55 + 0.45 * Math.sin(t * 60)) : 0, t, 0.015); v.chilla.k.frequency.setTargetAtTime((900 + 750 * k) * (ritmo < 1 ? 0.5 : 1), t, 0.05); }
  }
  silencio() { if (!this.sale) return; const x = audio(), f = this.fuentes, s = this.sale; this.sale = null; s.gain.setTargetAtTime(0, x.currentTime, 0.15); setTimeout(() => { for (const k of f) try { k.stop(); } catch { /* ya parado */ } s.disconnect(); }, 900); }

  // ---------- La función completa ----------
  // cambia(si): esconde o enseña el taller mientras está todo negro. Devuelve una promesa que se cumple al volver.
  ver(cambia) { this.parar(); this.activa = true; this.cambia = cambia; this.paso = 'apaga'; this.t = 0; this.visto = false; this.negro.visible = true; this.negro.material.opacity = 0; sonido.entrar(); return new Promise((ok) => { this.acaba = ok; }); }
  saltar() { if (this.visto && this.paso !== 'vuelve' && this.paso !== 'enciende') { callar(); this.a('vuelve'); } } // la primera vez se ve entera; la repetición se puede cortar
  parar() { if (!this.activa) return; this.silencio(); if (this.grupo.visible) this.cambia?.(false); this.grupo.visible = this.negro.visible = this.activa = false; const f = this.acaba; this.acaba = null; f?.(); }
  mover(punto, g) { punto(this.grupo.position); this.grupo.rotation.y += g; }
  a(paso) { this.paso = paso; this.t = 0; this.hablo = false; }
  di(k) { if (!this.hablo) { this.hablo = true; hablar(k); } return !hablando(); }
  cada(dt, cabeza, mira, suelo) { // mira: hacia dónde mira la persona (giro)
    if (!this.activa || !cabeza) return; this.t += dt; const G = this.grupo, t = this.t, op = this.negro.material; this.negro.position.copy(cabeza); let ritmo = 0;
    switch (this.paso) {
      case 'apaga': op.opacity = suave(t, 0, 0.7); if (t > 0.75) { this.cambia?.(true); G.position.set(cabeza.x, suelo, cabeza.z); G.rotation.y = mira; G.visible = true; this.s = 0; this.antes = 60; this.reponer(); this.colocar(0); this.cartel.visible = false; this.sonar(); this.a('intro'); } break;
      case 'intro': op.opacity = 1 - suave(t, 0, 1.3); if (this.di('f_intro') && t > 2) this.a('corre'); break;
      case 'corre': case 'lenta': ritmo = this.paso === 'lenta' ? 0.3 : 1; if (this.paso === 'lenta') this.di('f_lenta'); if (this.fin) ritmo = 0; if (!this.fin) this.t = 0; else if (t > 0.9) { if (this.paso === 'corre') this.a('cuenta'); else this.a('cierra'); } break;
      case 'cuenta': this.visto = true; this.sube(t); if (this.di('f_diez') && t > 6) { this.s = 0; this.antes = 14; this.reponer(); this.colocar(0, 14); this.cartel.visible = false; this.a('lenta'); } break;
      case 'cierra': this.sube(t); if (this.di('f_fin') && t > 5) this.a('vuelve'); break;
      case 'vuelve': op.opacity = suave(t, 0, 0.6); if (t < 0.1) this.silencio(); if (t > 0.65) { G.visible = false; this.cambia?.(false); this.a('enciende'); } break;
      case 'enciende': op.opacity = 1 - suave(t, 0, 0.7); if (t > 0.7) this.parar(); break;
    }
    this.negro.visible = this.activa && op.opacity > 0.002; if (!G.visible) return;
    G.updateMatrixWorld(true); comun.aCalle.value.copy(G.matrixWorld).invert(); comun.tiempo.value = (comun.tiempo.value + dt * (ritmo && ritmo < 1 ? 0.3 : 1)) % 1000;
    if (ritmo) { this.s += dt * ritmo; this.colocar(this.s, this.antes); } if (ritmo || this.paso !== 'intro') this.piezas(dt * (ritmo || (this.paso === 'lenta' ? 0.3 : 1)));
    this.d ??= new V(); const ojo = (this.ojo ??= new V()).copy(cabeza).applyMatrix4(comun.aCalle.value), a = mira - G.rotation.y; this.mezclar(ojo, (this.der ??= new V()).set(Math.cos(a), 0, -Math.sin(a)), ritmo);
    for (const b of this.miran) { const w = b.getWorldPosition(this.d); b.rotation.set(0, Math.atan2(cabeza.x - w.x, cabeza.z - w.z) - G.rotation.y, 0); }
    // Los faros solo deslumbran por delante y los pilotos por detrás
    for (const id of ['gastado', 'nuevo']) { const s = this[id], c = this.coches[id]; for (const { faros, pilotos } of c) { const f = THREE.MathUtils.clamp((s.x - ojo.x) / 3 + 0.3, 0, 1), p = THREE.MathUtils.clamp((ojo.x - s.x - 4.7) / 3 + 0.3, 0, 1); for (const b of faros) b.material.opacity *= f; for (const b of pilotos) b.material.opacity = (s.frena ? 0.95 : 0.28) * p; if (!ritmo) for (const b of faros) b.material.opacity = 0.9 * f; for (const b of [...faros, ...pilotos]) b.visible = b.material.opacity > 0.03; }
      const r = this.rotulos[id], lejos = Math.hypot(s.x + 2.4 - ojo.x, CARRIL[id]), k = Math.max(1, Math.min(6, lejos / 6)); r.m.visible = this.paso !== 'vuelve'; r.m.position.set(s.x + 2.4, 2.1 + 0.45 * k + (id === 'nuevo' ? 0.9 * k * suave(lejos, 6.5, 11) : 0), CARRIL[id] - 0.95); r.m.scale.setScalar(k * (id === 'nuevo' ? 1.15 : 0.95)); r.m.rotation.y = Math.atan2(ojo.x - r.m.position.x, ojo.z - r.m.position.z); this.rotular(id, s.v * 3.6, s.fin); }
  }
  sube(t) { this.cartel.visible = true; const k = suave(t, 0, 0.5); this.cartel.scale.setScalar(0.6 + 0.4 * k); this.cartel.material.opacity = k; }
}
